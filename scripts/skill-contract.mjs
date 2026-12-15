import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { isAbsolute, join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { parse as parseYaml } from 'yaml'
import { checkMarkdownLinks } from './markdown-links.mjs'

// The public skill identifier is independent of the npm package scope.
const skillName = 'atlas'
export const skillPath = `skills/${skillName}`
export const guides = ['references/adoption.md', 'references/review.md', 'references/sync.md', 'references/templates.md']

// Include frontmatter and the guides used on demand, even when the version stays fixed.
export function instructionDigest(dir) {
  const hash = createHash('sha256')
  for (const file of ['SKILL.md', ...guides]) {
    const bytes = readFileSync(join(dir, file))
    hash.update(`${file}\0${bytes.length}\0`).update(bytes)
  }
  return hash.digest('hex')
}

export const checkerFiles = [
  'evals/review.mjs',
  'evals/sync.mjs',
  'evals/workspace.mjs',
  'scripts/markdown-links.mjs',
  'scripts/skill-contract.mjs',
]

// Pin the code that prepares and judges evaluation records. Normalize line
// endings so the digest is the same on Windows and Linux checkouts.
export function checkerDigest(root) {
  const hash = createHash('sha256')
  for (const file of checkerFiles) {
    const text = readFileSync(join(root, file), 'utf8').replace(/\r\n?/g, '\n')
    hash.update(`${file}\0${Buffer.byteLength(text)}\0`).update(text)
  }
  return hash.digest('hex')
}

export async function checkRegistration(root, manifest) {
  const entry = manifest.exports?.['.']
  assert.equal(typeof entry, 'string', 'exports["."] must name the DSH entry module')
  const require = createRequire(join(root, 'package.json'))
  const entryFile = require.resolve(manifest.name)
  assert.equal(entryFile, resolve(root, entry), 'package name must resolve to exports["."]')
  assert.equal(manifest.main, entry, 'main must match exports["."]')
  const plugin = await import(pathToFileURL(entryFile).href)
  assert.equal(typeof plugin.apply, 'function', 'package entry must export apply(ctx)')
  assert.ok(Array.isArray(plugin.inject) && plugin.inject.includes('skills'), 'bundle must inject skills')

  const calls = []
  const dispose = () => {}
  const result = plugin.apply({
    skills: {
      register(definition) {
        calls.push(definition)
        return dispose
      },
    },
  })
  assert.equal(calls.length, 1, 'apply must register exactly one skill')
  assert.equal(result, dispose, 'apply must return the registration disposer')
  const [def] = calls
  assert.equal(def?.name, skillName, 'unexpected public skill name')
  assert.equal(def.source, 'bundled', 'registered source must be bundled')
  assert.equal(typeof def.description, 'string', 'skill description must be a string')
  assert.ok(def.description.length > 40 && def.description.length <= 1024, 'expected a 41–1024 character description')
  assert.doesNotMatch(def.description, /[\r\n]/, 'description must be single-line')

  const dir = join(root, skillPath)
  assert.equal(def.resourceBase?.kind, 'directory', 'resources must use a directory')
  assert.ok(isAbsolute(def.resourceBase.path), 'resourceBase.path must be absolute')
  assert.equal(resolve(def.resourceBase.path), dir, 'resourceBase must point to the skill directory in this package')
  const raw = readFileSync(join(dir, 'SKILL.md'), 'utf8').replace(/^\uFEFF/, '')
  const header = raw.match(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/)
  assert.ok(header, 'SKILL.md must contain YAML frontmatter')
  const body = raw.slice(header[0].length).replace(/^\r?\n/, '')
  assert.ok(body.trim(), 'SKILL.md must have a body')
  assert.equal(def.content, body, 'registered content must match the SKILL.md body')
  const meta = parseYaml(header[1])
  assert.ok(meta && typeof meta === 'object' && !Array.isArray(meta), 'skill frontmatter must be a YAML mapping')
  for (const key of ['name', 'description', 'whenToUse']) {
    if (key !== 'whenToUse' || Object.hasOwn(meta, key)) {
      assert.equal(typeof meta[key], 'string', `skill ${key} must be a YAML string`)
    }
    assert.equal(def[key], meta[key], `DSH ${key} must match parsed YAML`)
  }
  const pages = checkMarkdownLinks(dir)
  const entryPage = pages.get('SKILL.md')
  assert.ok(entryPage.hasBody, 'SKILL.md must contain instructions beyond headings and examples')
  for (const file of guides) {
    assert.ok(entryPage.targets.has(file), `SKILL.md must link directly to ${file}`)
    assert.ok(pages.get(file)?.hasBody, `missing guide content: ${file}`)
  }
  return { def }
}
