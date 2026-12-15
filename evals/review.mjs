// Prepare blind inputs and tally an independent reviewer's judgments. No model calls.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { cpSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { checkerDigest, instructionDigest, skillPath } from '../scripts/skill-contract.mjs'

const root = fileURLToPath(new URL('..', import.meta.url))
const skill = join(root, skillPath)
const inputs = join(root, 'evals', 'inputs')
const rubric = JSON.parse(readFileSync(new URL('rubric.json', import.meta.url), 'utf8'))
const ids = Object.keys(rubric).sort()
const nonempty = (value) => typeof value === 'string' && value.trim().length > 0

export function scorecard() {
  assert.ok(ids.length, 'no review cases')
  assert.deepEqual(readdirSync(inputs).sort(), ids.map((id) => id + '.md'), 'inputs and rubric differ')
  const cases = {}
  for (const id of ids) {
    const input = readFileSync(join(inputs, id + '.md'))
    assert.ok(nonempty(input.toString()), `empty input: ${id}`)
    const criteria = rubric[id]
    assert.ok(Array.isArray(criteria) && criteria.length && criteria.every(nonempty), `invalid rubric: ${id}`)
    cases[id] = {
      inputSha256: createHash('sha256').update(input).digest('hex'),
      answer: '',
      checks: criteria.map((criterion) => ({ criterion, passed: null, evidence: '' })),
    }
  }
  return {
    instructionsSha256: instructionDigest(skill),
    checkersSha256: checkerDigest(root),
    date: '',
    model: '',
    reviewer: '',
    cases,
  }
}

export function prepare(parent = tmpdir()) {
  const card = scorecard()
  const dir = mkdtempSync(join(parent, 'atlas-review-'))
  cpSync(skill, join(dir, 'trial', 'atlas'), { recursive: true })
  cpSync(inputs, join(dir, 'trial', 'inputs'), { recursive: true })
  writeFileSync(join(dir, 'scorecard.json'), JSON.stringify(card, null, 2) + '\n')
  return dir
}

export function score(card) {
  const expected = scorecard()
  assert.equal(card.instructionsSha256, expected.instructionsSha256, 'different instructions')
  assert.equal(card.checkersSha256, expected.checkersSha256, 'different checkers')
  assert.deepEqual(Object.keys(card.cases).sort(), ids, 'case set changed')
  for (const key of ['date', 'model', 'reviewer']) assert.ok(nonempty(card[key]), `missing ${key}`)
  const failures = []
  for (const id of ids) {
    const { inputSha256, answer, checks } = card.cases[id]
    const original = expected.cases[id]
    assert.equal(inputSha256, original.inputSha256, `different input: ${id}`)
    assert.ok(nonempty(answer), `missing answer: ${id}`)
    assert.deepEqual(checks.map((c) => c.criterion), rubric[id], `changed rubric: ${id}`)
    for (const { criterion, passed, evidence } of checks) {
      assert.ok(typeof passed === 'boolean' && nonempty(evidence), `ungraded: ${id} ${criterion}`)
      if (!passed) failures.push(`${id} ${criterion}`)
    }
  }
  return failures
}

function readCard(path) {
  return JSON.parse(readFileSync(path, 'utf8').replace(/^\uFEFF/, ''))
}

// Keep independent runs for the same instructions and date. Never overwrite an older record.
export function archive(card, dir = join(root, 'evals', 'results')) {
  const failures = score(card)
  assert.match(card.date, /^\d{4}-\d{2}-\d{2}$/, 'use YYYY-MM-DD for the run date')
  assert.equal(new Date(card.date).toISOString().slice(0, 10), card.date, 'invalid run date')
  const run = createHash('sha256').update(JSON.stringify(card)).digest('hex').slice(0, 12)
  const path = join(dir, `${card.date}-${card.instructionsSha256.slice(0, 12)}-${run}.json`)
  mkdirSync(dir, { recursive: true })
  try {
    writeFileSync(path, JSON.stringify(card, null, 2) + '\n', { flag: 'wx' })
  } catch (error) {
    if (error.code !== 'EEXIST') throw error
    assert.deepEqual(readCard(path), card, 'archive entry already exists with different content')
  }
  return { path, failures }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [, , command, path] = process.argv
  if (command === 'prepare' && !path) {
    console.log(prepare())
  } else if (['score', 'archive'].includes(command) && path) {
    const card = readCard(path)
    const result = command === 'archive' ? archive(card) : { failures: score(card) }
    if (result.path) console.log(result.path)
    const { failures } = result
    console.log(`${ids.length} cases reviewed, ${failures.length} unmet criteria`)
    for (const message of failures) console.error(message)
    if (failures.length) process.exitCode = 1
  } else {
    throw new Error('usage: node evals/review.mjs prepare | score <scorecard.json> | archive <scorecard.json>')
  }
}
