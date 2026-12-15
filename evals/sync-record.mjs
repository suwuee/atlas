// Verify archived synchronization records against the current skill and checkers.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { checkerDigest, instructionDigest, skillPath } from '../scripts/skill-contract.mjs'

const root = fileURLToPath(new URL('..', import.meta.url))
const skill = join(root, skillPath)
const stages = ['A', 'B', 'C', 'D', 'W', 'R']

function snapshot(dir) {
  const files = {}
  for (const item of readdirSync(dir, { recursive: true, withFileTypes: true })) {
    if (!item.isFile()) continue
    const path = join(item.parentPath, item.name)
    files[relative(dir, path).replaceAll('\\', '/')] = readFileSync(path, 'utf8')
  }
  return files
}

export function snapshotDigest(files) {
  const pairs = Object.keys(files).sort().map((path) => [path, files[path]])
  return createHash('sha256').update(JSON.stringify(pairs)).digest('hex')
}

export function snapshotChanges(initial, current) {
  const changes = {}
  for (const [file, value] of Object.entries(current)) {
    if (initial[file] !== value) changes[file] = value
  }
  for (const file of Object.keys(initial)) {
    if (!(file in current)) changes[file] = null
  }
  return changes
}

function assertSnapshot(files, label) {
  assert.ok(files && typeof files === 'object' && !Array.isArray(files), `${label} must be a file map`)
  for (const [path, value] of Object.entries(files)) {
    assert.ok(typeof path === 'string' && !path.startsWith('/') && !path.split('/').includes('..'), `${label} path must be relative: ${path}`)
    assert.ok(typeof value === 'string', `${label} must contain text: ${path}`)
  }
}

function verifyStage(stage, key) {
  assert.ok(stage && typeof stage === 'object' && !Array.isArray(stage), `${key} stage missing`)
  const snapshots = stage.snapshots
  assert.ok(snapshots && typeof snapshots === 'object' && !Array.isArray(snapshots), `${key} snapshots missing`)
  const { baseline = null, input, output } = snapshots
  if (baseline !== null) assertSnapshot(baseline, `${key} baseline`)
  assertSnapshot(input, `${key} input`)
  assertSnapshot(output, `${key} output`)
  assert.equal(stage.baseline, baseline === null ? null : snapshotDigest(baseline), `${key} baseline digest mismatch`)
  assert.equal(stage.input, snapshotDigest(input), `${key} input digest mismatch`)
  assert.equal(stage.output, snapshotDigest(output), `${key} output digest mismatch`)
  assert.equal(stage.files, Object.keys(output).length, `${key} file count mismatch`)
  assert.ok(typeof stage.assessment === 'string' && stage.assessment.trim(), `${key} assessment missing`)
  const changes = snapshotChanges(input, output)
  assert.deepEqual(stage.changes, Object.keys(changes).length ? changes : '', `${key} changes mismatch`)
  return stage
}

export function verifyRecord(record) {
  assert.ok(record && typeof record === 'object' && !Array.isArray(record), 'sync record must be an object')
  assert.match(record.date ?? '', /^\d{4}-\d{2}-\d{2}$/, 'use YYYY-MM-DD for the run date')
  assert.equal(new Date(record.date).toISOString().slice(0, 10), record.date, 'invalid run date')
  for (const key of ['environment', 'model', 'reviewer', 'method', 'hashMethod']) {
    assert.ok(typeof record[key] === 'string' && record[key].trim(), `missing ${key}`)
  }
  assert.equal(record.instructionsSha256, instructionDigest(skill), 'different instructions')
  assert.equal(record.checkersSha256, checkerDigest(root), 'different checkers')
  assert.deepEqual(Object.keys(record.stages ?? {}).sort(), [...stages].sort(), 'expected stages A, B, C, D, W and R')
  const verified = Object.fromEntries(stages.map((key) => [key, verifyStage(record.stages[key], key)]))
  assert.equal(verified.A.baseline, null, 'A baseline must be empty')
  assert.equal(verified.B.baseline, verified.A.output, 'B baseline must equal A output')
  assert.equal(verified.C.baseline, verified.A.output, 'C baseline must equal A output')
  assert.equal(verified.B.input, verified.C.input, 'B and C must share the same input')
  assert.equal(verified.B.output, verified.B.input, 'B must not change files')
  assert.equal(verified.D.input, verified.C.output, 'D input must equal C output')
  assert.equal(verified.D.output, verified.D.input, 'D must not change files')
  assert.equal(verified.D.baseline, verified.C.baseline, 'D baseline must equal C baseline')
  assert.notEqual(verified.W.baseline, null, 'W baseline must not be empty')
  assert.equal(verified.R.baseline, verified.W.baseline, 'R baseline must equal W baseline')
  assert.equal(verified.R.input, verified.W.output, 'R input must equal W output')
  assert.equal(verified.R.output, verified.R.input, 'R must not change files')
  return { stages: verified }
}

export function stageRecord(dir, assessment) {
  const record = JSON.parse(readFileSync(join(dir, 'record.json'), 'utf8').replace(/^\uFEFF/, ''))
  const current = snapshot(join(dir, 'trial', 'project'))
  const baseline = record.baseline ?? null
  const changes = snapshotChanges(record.initial, current)
  return {
    baseline: baseline === null ? null : snapshotDigest(baseline),
    input: snapshotDigest(record.initial),
    output: snapshotDigest(current),
    files: Object.keys(current).length,
    assessment,
    changes: Object.keys(changes).length ? changes : '',
    snapshots: { baseline, input: record.initial, output: current },
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [, , command, path] = process.argv
  if (command === 'verify' && path) {
    verifyRecord(JSON.parse(readFileSync(path, 'utf8').replace(/^\uFEFF/, '')))
    console.log('sync record verified')
  } else {
    throw new Error('usage: node evals/sync-record.mjs verify <record.json>')
  }
}
