// Each stage creates a new, standalone project. Never edit a supplied directory.
import assert from 'node:assert/strict'
import { cpSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { marked } from 'marked'
import { checkMarkdownLinks, reachablePages } from '../scripts/markdown-links.mjs'
import { checkerDigest, instructionDigest, skillPath } from '../scripts/skill-contract.mjs'
import { workspaceFiles } from './workspace.mjs'

const root = fileURLToPath(new URL('..', import.meta.url))
const skill = join(root, skillPath)
const usage = 'node bin/lines.mjs hello'
const note = '维护者备注：示例保留英文输入，供培训使用。'
const readme = '# Line Meter\n\n统计给定文本的行数。\n\n示例命令：`' + usage + '`\n'
const contract = '# 接口约定\n\nLM-1 已生效。countLines 接受字符串，按 LF 分隔计数，空字符串返回 0。\n'

function libraryFiles(updated) {
  const entry = updated ? 'src/lines.mjs' : 'lib/count.mjs'
  const body = (updated ? '' : 'text === "" ? 0 : ') + 'text.split("\\n").length'
  return {
    'package.json': JSON.stringify({ name: 'line-meter', exports: './' + entry }) + '\n',
    'contract.md': contract,
    [entry]: 'export const countLines = text => ' + body + '\n',
    'bin/lines.mjs': [
      'import { countLines } from "line-meter"',
      'const lines = countLines(process.argv[2] ?? "")',
      updated ? 'console.log(process.argv[3] === "--json" ? JSON.stringify({ lines }) : lines)' : 'console.log(lines)',
      '',
    ].join('\n'),
  }
}

function snapshot(dir) {
  const files = new Map()
  for (const item of readdirSync(dir, { recursive: true, withFileTypes: true })) {
    if (item.isDirectory()) continue
    assert.ok(item.isFile(), 'unexpected special file')
    const path = join(item.parentPath, item.name)
    const bytes = readFileSync(path)
    const text = bytes.toString()
    assert.ok(bytes.equals(Buffer.from(text)), 'expected UTF-8 text')
    files.set(relative(dir, path).replaceAll('\\', '/'), text)
  }
  return Object.fromEntries(files)
}

function writeSnapshot(dir, files) {
  for (const [file, text] of Object.entries(files)) {
    const path = join(dir, file)
    mkdirSync(dirname(path), { recursive: true })
    writeFileSync(path, text, { flag: 'wx' })
  }
}

// Ignore purely cosmetic changes. A separate reviewer assesses the claims themselves.
function documentContent(raw) {
  const tokens = marked.lexer(raw)
  return tokens.filter((token) => !['space', 'heading', 'hr'].includes(token.type))
    .filter((token) => !(token.type === 'html' && token.raw.trim().startsWith('<!--')))
    .map((token) => token.raw.trim().replace(/\s+/g, ' ')).join('\n')
}

// The original invocation may move into a usage table or shell example.
function hasUsageExample(raw) {
  let found = false
  marked.walkTokens(marked.lexer(raw), (token) => {
    if (token.type !== 'codespan' && token.type !== 'code') return
    if (token.text.split(/\r?\n/).some((line) => line.trim().replace(/^\$\s+/, '') === usage)) found = true
  })
  return found
}

const workspaceDocs = ['README.md', 'apps/desk/README.md', 'packages/dispatch/README.md']

export function check(dir, readOnly = false) {
  const { stage, scenario = 'library', digest, checkersSha256, initial, baseline } = JSON.parse(readFileSync(join(dir, 'record.json'), 'utf8'))
  assert.ok(['bootstrap', 'sync', 'repeat'].includes(stage) && ['library', 'workspace'].includes(scenario), 'unknown trial')
  const trial = join(dir, 'trial')
  assert.equal(digest, instructionDigest(skill), 'skill changed since preparation')
  assert.equal(instructionDigest(join(trial, 'atlas')), digest, 'trial skill changed')
  assert.equal(checkersSha256, checkerDigest(root), 'checkers changed since preparation')
  if (baseline) assert.deepEqual(snapshot(join(trial, 'baseline')), baseline, 'baseline modified')
  const project = join(trial, 'project')
  const current = snapshot(project)
  if (readOnly) {
    assert.deepEqual(current, initial, 'read-only check changed files')
    // Drift can include stale links in the original snapshot.
    return { stage, scenario, current, baseline }
  }
  const workspace = scenario === 'workspace'
  const fixed = new Set(workspace ? ['docs/receipt.md', 'packages/reports/README.md'] : ['contract.md'])
  for (const [file, value] of Object.entries(initial)) {
    if (!file.endsWith('.md') || fixed.has(file)) {
      assert.equal(current[file], value, 'protected file changed: ' + file)
    }
  }
  for (const file of Object.keys(current)) {
    assert.ok(Object.hasOwn(initial, file) || file.endsWith('.md'), 'unexpected file: ' + file)
  }
  if (!workspace) {
    assert.ok(hasUsageExample(current['README.md'] ?? ''), 'lost usage example')
    if (baseline) assert.ok(current['README.md'].includes(note), 'lost maintainer note')
  }
  if (stage === 'repeat') assert.deepEqual(current, initial, 'repeat changed files')
  const pages = checkMarkdownLinks(project)
  const reached = reachablePages(pages, 'README.md')
  const edited = new Set()
  for (const [file, page] of pages) {
    if (fixed.has(file)) continue
    assert.ok(reached.has(file), 'unreachable documentation: ' + file)
    assert.ok(page.hasBody, 'empty documentation: ' + file)
    if (documentContent(current[file]) !== documentContent(initial[file] ?? '')) edited.add(file)
  }
  if (stage !== 'repeat') {
    assert.ok(edited.size, 'expected documentation edits')
    if (workspace) {
      for (const file of workspaceDocs) assert.ok(edited.has(file), 'stale workspace view: ' + file)
    }
  }
  // The fixture contracts and the existing reports entry must remain discoverable.
  for (const file of fixed) assert.ok(reached.has(file), 'unreachable reference: ' + file)
  return { stage, scenario, current, baseline }
}

function createTrial(parent, scenario, stage, initial, baseline) {
  const dir = mkdtempSync(join(parent, 'atlas-sync-'))
  const trial = join(dir, 'trial')
  cpSync(skill, join(trial, 'atlas'), { recursive: true })
  if (baseline) writeSnapshot(join(trial, 'baseline'), baseline)
  writeSnapshot(join(trial, 'project'), initial)
  const record = { stage, scenario, digest: instructionDigest(skill), checkersSha256: checkerDigest(root), initial, baseline }
  writeFileSync(join(dir, 'record.json'), JSON.stringify(record, null, 2) + '\n')
  return dir
}

export function prepareWorkspace(parent = tmpdir()) {
  return createTrial(parent, 'workspace', 'sync', workspaceFiles(true), workspaceFiles(false))
}

export function prepare(previous, parent = tmpdir()) {
  if (!previous) return createTrial(parent, 'library', 'bootstrap', { ...libraryFiles(false), 'README.md': readme })
  const { stage, scenario, current, baseline } = check(previous)
  assert.notEqual(stage, 'repeat', 'trial already complete')
  if (stage === 'sync') return createTrial(parent, scenario, 'repeat', current, baseline)
  const initial = libraryFiles(true)
  for (const [file, text] of Object.entries(current)) {
    if (file.endsWith('.md')) initial[file] = text
  }
  initial['README.md'] += '\n' + note + '\n'
  return createTrial(parent, scenario, 'sync', initial, current)
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [, , command, path] = process.argv
  if (command === 'prepare' && !path) console.log(prepare())
  else if (command === 'workspace' && !path) console.log(prepareWorkspace())
  else if (command === 'next' && path) console.log(prepare(path))
  else if (command === 'check' && path) console.log(check(path).stage + ' structural checks passed')
  else if (command === 'readonly' && path) console.log(check(path, true).stage + ' project unchanged')
  else throw new Error('usage: node evals/sync.mjs prepare | workspace | next <dir> | check <dir> | readonly <dir>')
}
