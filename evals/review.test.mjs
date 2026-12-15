import assert from 'node:assert/strict'
import { readFileSync, readdirSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import test from 'node:test'
import { instructionDigest } from '../scripts/skill-contract.mjs'
import { archive, prepare, score, scorecard } from './review.mjs'

function trialDirectory(t) {
  const parent = realpathSync(tmpdir())
  const dir = prepare(parent)
  t.after(() => {
    assert.equal(dirname(realpathSync(dir)), parent)
    rmSync(dir, { recursive: true, force: true })
  })
  return dir
}

test('the trial contains inputs and instructions, with the rubric kept outside', (t) => {
  const dir = trialDirectory(t)
  const trial = join(dir, 'trial')
  const card = JSON.parse(readFileSync(join(dir, 'scorecard.json'), 'utf8'))
  assert.deepEqual(readdirSync(trial).sort(), ['atlas', 'inputs'])
  assert.equal(instructionDigest(join(trial, 'atlas')), card.instructionsSha256)
  assert.match(card.checkersSha256, /^[0-9a-f]{64}$/, 'scorecard must pin the checker version')
  assert.deepEqual(readdirSync(join(trial, 'inputs')).sort(), Object.keys(card.cases).map((id) => id + '.md'))
  assert.throws(() => score(card), /missing date/)
})

// These synthetic grades exercise the tally only. They are not model output.
function example() {
  const card = { ...scorecard(), date: '2026-12-15', model: 'fixture', reviewer: 'fixture' }
  for (const item of Object.values(card.cases)) {
    item.answer = 'Fixture response'
    for (const check of item.checks) Object.assign(check, { passed: true, evidence: 'Fixture observation' })
  }
  return card
}

test('one missed criterion fails the evaluation even when all other grades pass', () => {
  const card = example()
  assert.deepEqual(score(card), [])
  const check = card.cases['04'].checks[1]
  check.passed = false
  assert.deepEqual(score(card), ['04 ' + check.criterion])
})

test('archive keeps distinct runs and unmet criteria, without replacing existing evidence', (t) => {
  const dir = join(trialDirectory(t), 'results')
  const card = example()
  const original = archive(card, dir)
  assert.deepEqual(archive(card, dir), original)
  assert.deepEqual(JSON.parse(readFileSync(original.path, 'utf8')), card)
  card.cases['06'].checks[0].passed = false
  const second = archive(card, dir)
  assert.equal(second.failures.length, 1)
  assert.notEqual(second.path, original.path)
  assert.equal(readdirSync(dir).length, 2)
  writeFileSync(second.path, '{}')
  assert.throws(() => archive(card, dir), /different content/)
  assert.equal(readFileSync(second.path, 'utf8'), '{}')
})

test('archive rejects incomplete, mismatched and invalidly dated records before writing', (t) => {
  const dir = trialDirectory(t)
  const before = readdirSync(dir)
  assert.throws(() => archive(scorecard(), dir), /missing date/)
  assert.throws(() => archive({ ...example(), instructionsSha256: 'old' }, dir), /different instructions/)
  assert.throws(() => archive({ ...example(), checkersSha256: 'old' }, dir), /different checkers/)
  assert.throws(() => archive({ ...example(), date: '2026-02-30' }, dir), /invalid run date/)
  assert.deepEqual(readdirSync(dir), before)
})

test('missing answers, incomplete grades and mismatched snapshots cannot pass', () => {
  for (const [change, error] of [
    [(c) => { delete c.cases['03'] }, /case set/],
    [(c) => { c.instructionsSha256 = 'old' }, /different instructions/],
    [(c) => { c.checkersSha256 = 'old' }, /different checkers/],
    [(c) => { c.cases['01'].inputSha256 = 'old' }, /different input/],
    [(c) => { c.cases['02'].answer = '  ' }, /missing answer/],
    [(c) => { c.cases['03'].checks.pop() }, /changed rubric/],
    [(c) => { c.cases['04'].checks[0].passed = null }, /ungraded/],
    [(c) => { c.cases['05'].checks[0].evidence = '' }, /ungraded/],
  ]) {
    const card = example()
    change(card)
    assert.throws(() => score(card), error)
  }
})
