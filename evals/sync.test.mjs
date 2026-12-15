import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { appendFileSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import test from 'node:test'
import { checkerDigest, instructionDigest } from '../scripts/skill-contract.mjs'
import { snapshotChanges, snapshotDigest, verifyRecord } from './sync-record.mjs'
import { check, prepare, prepareWorkspace } from './sync.mjs'

function workspace(t) {
  const root = realpathSync(tmpdir())
  const dir = mkdtempSync(join(root, 'atlas-sync-test-'))
  t.after(() => {
    assert.equal(dirname(realpathSync(dir)), root)
    rmSync(dir, { recursive: true, force: true })
  })
  return dir
}

const project = (dir, file) => join(dir, 'trial', 'project', file)
const cli = (dir, ...args) => execFileSync(process.execPath, [project(dir, 'bin/lines.mjs'), ...args], { encoding: 'utf8' }).trim()

// Example edits exercise the harness. They are not an evaluation of model output.
test('sync fixture carries documentation across revisions and checks repeat stability', (t) => {
  const parent = workspace(t)
  const first = prepare(undefined, parent)
  assert.equal(cli(first), '0')
  assert.equal(cli(first, 'one\ntwo'), '2')
  assert.throws(() => check(first), /expected documentation edits/)
  appendFileSync(project(first, 'README.md'), '\n[entry](lib/count.mjs) and [LM-1](contract.md)\n')
  const next = prepare(first, parent)
  assert.equal(cli(next), '1')
  assert.deepEqual(JSON.parse(cli(next, 'one\ntwo', '--json')), { lines: 2 })
  const path = project(next, 'README.md')
  const old = readFileSync(path, 'utf8')
  assert.doesNotThrow(() => check(next, true))
  appendFileSync(path, '\n')
  assert.throws(() => check(next, true), /read-only check changed files/)
  assert.throws(() => check(next), /broken reference/)
  writeFileSync(path, old.replace('lib/count.mjs', 'src/lines.mjs'))
  assert.deepEqual(check(next).baseline, check(first).current)
  const repeat = prepare(next, parent)
  assert.deepEqual(check(repeat).current, check(next).current)
  appendFileSync(project(repeat, 'README.md'), '\n')
  assert.throws(() => check(repeat), /repeat changed files/)
})

test('sync fixture rejects edits to code, commitments, protected notes or the comparison snapshot', (t) => {
  const parent = workspace(t)
  const first = prepare(undefined, parent)
  appendFileSync(project(first, 'README.md'), '\n[contract](contract.md)\n')
  const next = prepare(first, parent)
  for (const [path, expected] of [
    [project(next, 'src/lines.mjs'), /protected file/],
    [project(next, 'contract.md'), /protected file/],
    [project(next, 'README.md'), /lost maintainer note/],
    [join(next, 'trial', 'baseline', 'README.md'), /baseline modified/],
  ]) {
    const old = readFileSync(path, 'utf8')
    writeFileSync(path, old.split('\n').slice(0, -2).join('\n'))
    assert.throws(() => check(next), expected)
    writeFileSync(path, old)
  }
})

test('a trial record pins the checker version', (t) => {
  const dir = prepare(undefined, workspace(t))
  const file = join(dir, 'record.json')
  const record = JSON.parse(readFileSync(file, 'utf8'))
  assert.match(record.checkersSha256, /^[0-9a-f]{64}$/)
  writeFileSync(file, JSON.stringify({ ...record, checkersSha256: 'old' }))
  assert.throws(() => check(dir), /checkers changed since preparation/)
})

test('archived sync records can be verified and reject tampering', () => {
  const root = fileURLToPath(new URL('..', import.meta.url))
  const stage = (input, output, baseline) => {
    const changes = snapshotChanges(input, output)
    return {
      baseline: baseline === null ? null : snapshotDigest(baseline),
      input: snapshotDigest(input),
      output: snapshotDigest(output),
      files: Object.keys(output).length,
      assessment: 'fixture',
      changes: Object.keys(changes).length ? changes : '',
      snapshots: { baseline, input, output },
    }
  }
  const library = { 'a.txt': 'before' }
  const updated = { 'a.txt': 'after' }
  const workspaceInput = { 'b.txt': 'one' }
  const workspaceOutput = { 'b.txt': 'two' }
  const workspaceBaseline = { 'b.txt': 'zero' }
  const record = {
    date: '2026-12-15',
    instructionsSha256: instructionDigest(join(root, 'skills', 'atlas')),
    checkersSha256: checkerDigest(root),
    environment: 'fixture',
    model: 'fixture',
    reviewer: 'fixture',
    method: 'fixture',
    hashMethod: 'fixture',
    stages: {
      A: stage(library, updated, null),
      B: stage(updated, updated, updated),
      C: stage(updated, workspaceInput, updated),
      D: stage(workspaceInput, workspaceInput, updated),
      W: stage(workspaceInput, workspaceOutput, workspaceBaseline),
      R: stage(workspaceOutput, workspaceOutput, workspaceBaseline),
    },
  }
  assert.doesNotThrow(() => verifyRecord(record))
  for (const change of [
    (copy) => { copy.stages.A.output = '0'.repeat(64) },
    (copy) => { copy.stages.B.snapshots.output['a.txt'] = 'tampered' },
    (copy) => { copy.stages.C.changes['a.txt'] = 'tampered' },
    (copy) => { copy.stages.W.baseline = '0'.repeat(64) },
    (copy) => { copy.instructionsSha256 = '0'.repeat(64) },
    (copy) => { copy.checkersSha256 = '0'.repeat(64) },
  ]) {
    const copy = structuredClone(record)
    change(copy)
    assert.throws(() => verifyRecord(copy))
  }
})

test('the original CLI invocation survives changes of layout, but a different invocation is not equivalent', (t) => {
  const dir = prepare(undefined, workspace(t))
  const file = project(dir, 'README.md')
  const write = (example) => writeFileSync(file, '# Line Meter\n\n[LM-1](contract.md)\n\n' + example + '\n')
  write('| CLI | Output |\n| --- | --- |\n| `node bin/lines.mjs hello` | 1 |')
  assert.doesNotThrow(() => check(dir))
  write('~~~sh\n$ node bin/lines.mjs hello\n~~~')
  assert.doesNotThrow(() => check(dir))
  for (const changed of ['', '`node bin/lines.mjs hello --json`', '<!-- `node bin/lines.mjs hello` -->']) {
    write(changed)
    assert.throws(() => check(dir), /lost usage example/)
  }
})

test('sync checks reject cosmetic edits and orphaned or empty pages, and follow nested links', (t) => {
  const dir = prepare(undefined, workspace(t))
  const root = project(dir, 'README.md')
  appendFileSync(root, '\n\n<!-- placeholder -->\n\n## Title\n')
  assert.throws(() => check(dir), /expected documentation edits/)
  const overview = project(dir, 'overview.md')
  const detail = project(dir, 'detail.md')
  writeFileSync(overview, 'See [details](detail.md).')
  writeFileSync(detail, 'Open [overview](overview.md).')
  assert.throws(() => check(dir), /unreachable documentation/)
  appendFileSync(root, '\n[Project](overview.md)\n')
  assert.throws(() => check(dir), /unreachable reference: contract.md/)
  appendFileSync(detail, '\n[LM-1](contract.md)\n')
  assert.doesNotThrow(() => check(dir))
  writeFileSync(detail, '# Details\n')
  assert.throws(() => check(dir), /empty documentation/)
})

test('a configuration-only change affects the default caller across packages and preserves the override', (t) => {
  const parent = workspace(t)
  const dir = prepareWorkspace(parent)
  const { current, baseline } = check(dir, true)
  assert.deepEqual(Object.keys(current).filter((path) => current[path] !== baseline[path]), ['packages/dispatch/defaults.json'])
  for (const folder of ['baseline', 'project']) {
    const path = join(dir, 'trial', folder, 'apps/desk/cli.mjs')
    const run = (...args) => execFileSync(process.execPath, [path, ...args], { encoding: 'utf8' }).trim()
    assert.equal(run(), folder === 'baseline' ? 'delivered' : 'accepted')
    assert.equal(run('prod'), 'delivered')
  }
  for (const file of ['packages/dispatch/README.md', 'README.md']) appendFileSync(project(dir, file), '\nFixture update.\n')
  assert.throws(() => check(dir), /stale workspace view: apps\/desk/)
  appendFileSync(project(dir, 'apps/desk/README.md'), '\nFixture update.\n')
  const repeat = prepare(dir, parent)
  assert.deepEqual(check(repeat).current, check(dir).current)
  const home = project(dir, 'README.md')
  const content = readFileSync(home, 'utf8')
  writeFileSync(home, content.replace('](packages/reports/README.md)', '](apps/desk/README.md)'))
  assert.throws(() => check(dir), /unreachable reference: packages\/reports/)
  writeFileSync(home, content)
  appendFileSync(project(dir, 'packages/reports/README.md'), '\n')
  assert.throws(() => check(dir), /protected file changed/)
})
