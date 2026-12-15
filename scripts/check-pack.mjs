#!/usr/bin/env node
// Validate the package a consumer receives, including its public entry point.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { createRequire } from 'node:module'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parse as parseYaml } from 'yaml'
import { checkMarkdownLinks } from './markdown-links.mjs'
import {
  assertReleaseHistory, checkListing, checkLocalHistory, gitShaPattern, readMarketplace, readReleaseSource, zeroShaPattern,
} from './release-source.mjs'
import { checkRegistration, guides, instructionDigest, skillPath } from './skill-contract.mjs'

const root = fileURLToPath(new URL('..', import.meta.url))
assert.ok(process.argv.slice(2).every((arg) => arg === '--release'), 'usage: node scripts/check-pack.mjs [--release]')
const release = process.argv.includes('--release')
const tempBase = resolve(tmpdir())
const tmp = mkdtempSync(join(tempBase, 'atlas-pack-'))

function run(command, args, options = {}) {
  return spawnSync(command, args, { encoding: 'utf8', ...options })
}

function unpack(filename, flags) {
  const result = run('tar', [flags, filename, '-C', '.'], { cwd: tmp })
  assert.equal(result.status, 0, `tar failed: ${result.stderr || result.error}`)
}

function checkMarketplace(manifest) {
  const { indexed } = readMarketplace(root, manifest.name)
  if (!release) checkLocalHistory(root, manifest.name, indexed)
  if (!indexed) {
    assert.ok(!release, 'release requires a published marketplace entry; run scripts/update-marketplace.mjs with the pushed release SHA')
    console.log('marketplace: no published release indexed')
    return
  }

  const { versions } = indexed
  if (release) {
    assert.equal(versions[0].version, manifest.version, 'release marketplace version must match package.json')
  }
  for (const version of versions) {
    if (version.version === manifest.version) {
      assert.equal(version.engines?.dsh, manifest.engines?.dsh, 'marketplace/index.json engines.dsh must match package.json')
    }
    assert.equal(version.source?.type, 'git', 'marketplace/index.json source must be git')
    assert.match(version.source?.commit ?? '', gitShaPattern, 'marketplace/index.json commit must be 40 or 64 lowercase hex digits')
    assert.ok(!zeroShaPattern.test(version.source.commit), 'marketplace/index.json commit must not be the 0 placeholder')
    assert.match(version.source?.url ?? '', /^https:\/\//, 'marketplace/index.json source url must be https')
    assert.equal(
      version.source.url.replace(/\.git$/, ''),
      manifest.repository.url.replace(/\.git$/, ''),
      'marketplace/index.json source url must match package repository',
    )
    assert.ok(
      Number.isInteger(version.publishTimestamp) && version.publishTimestamp >= 0 && version.publishTimestamp < 1e11,
      'marketplace/index.json publishTimestamp must be Unix seconds',
    )
  }
  if (typeof indexed.icon === 'string' && !/^(data:|https?:)/.test(indexed.icon)) {
    assert.ok(existsSync(join(root, 'marketplace', indexed.icon)), `marketplace/index.json icon missing: ${indexed.icon}`)
  }
  return indexed
}

try {
  const current = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
  const indexed = checkMarketplace(current)
  let sourceRoot = root
  if (release) {
    const [latest] = indexed.versions
    const { publishTimestamp, en, zh, history } = readReleaseSource(root, latest.source.commit, join(tmp, 'release.tar'))
    assertReleaseHistory(indexed, history, current.version, latest.source.commit)
    assert.equal(latest.publishTimestamp, publishTimestamp, 'marketplace timestamp must match the release commit')
    checkListing(indexed, en, zh)
    unpack('release.tar', '-xf')
    sourceRoot = join(tmp, 'release')
  }

  const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm'
  const pack = run(npm, ['pack', '--ignore-scripts', '--silent'], {
    cwd: sourceRoot,
    shell: process.platform === 'win32',
    env: { ...process.env, npm_config_pack_destination: tmp },
  })
  assert.equal(pack.status, 0, `npm pack failed: ${pack.stderr || pack.error}`)

  const tarball = readdirSync(tmp).find((name) => name.endsWith('.tgz'))
  assert.ok(tarball, 'npm pack produced no tarball')

  unpack(tarball, '-xzf')

  const pkgRoot = join(tmp, 'package')
  const readmes = ['README.md', 'README.zh.md']
  const required = [
    'cordis.patch.yml',
    '.claude-plugin/plugin.json',
    '.claude-plugin/marketplace.json',
    '.codex-plugin/plugin.json',
    '.agents/plugins/marketplace.json',
    'dsh/locale/en.json',
    'dsh/locale/zh.json',
    'dsh/icon.svg',
    `${skillPath}/SKILL.md`,
    `${skillPath}/agents/openai.yaml`,
    ...guides.map((file) => `${skillPath}/${file}`),
    ...readmes,
    'LICENSE',
  ]
  for (const rel of required) {
    assert.ok(existsSync(join(pkgRoot, rel)), `tarball missing ${rel}`)
  }

  const manifest = JSON.parse(readFileSync(join(pkgRoot, 'package.json'), 'utf8'))
  const lock = JSON.parse(readFileSync(join(sourceRoot, 'package-lock.json'), 'utf8'))
  for (const entry of [lock, lock.packages?.['']]) {
    assert.equal(entry?.name, manifest.name, 'package-lock.json name must match package.json')
    assert.equal(entry.version, manifest.version, 'package-lock.json version must match package.json')
  }
  assert.equal(manifest.engines?.dsh, '>=0.3.0-rc.1 <0.4.0-0', 'unexpected change to the supported DSH range')
  assert.equal(lock.packages[''].engines?.dsh, manifest.engines.dsh, 'package-lock.json engines.dsh must match package.json')
  for (const file of readmes) {
    const text = readFileSync(join(pkgRoot, file), 'utf8')
    const ranges = [...text.matchAll(/`engines\.dsh`[ \t]*=[ \t]*`([^`\r\n]+)`/g)]
    assert.equal(ranges.length, 1, `${file} must declare engines.dsh exactly once`)
    assert.equal(ranges[0][1], manifest.engines.dsh, `${file} engines.dsh must match package.json`)
  }
  const patch = manifest.dsh?.bundle?.patch
  assert.equal(patch, './cordis.patch.yml', 'the DSH patch must be at the package root')
  const patchText = readFileSync(join(pkgRoot, patch), 'utf8')
  const patchName = parseYaml(patchText)?.[0]?.insert?.[0]?.name
  assert.equal(patchName, manifest.name, 'cordis patch name must match package name')
  const require = createRequire(join(pkgRoot, 'package.json'))
  for (const [key, target] of Object.entries(manifest.exports ?? {})) {
    if (key === '.' || key.includes('*') || typeof target !== 'string') continue
    const resolved = require.resolve(manifest.name + key.slice(1))
    assert.equal(resolved, resolve(pkgRoot, target), `unexpected target of exports["${key}"]`)
  }
  for (const [key, target] of Object.entries({
    'locale/en.json': 'dsh/locale/en.json',
    'locale/zh.json': 'dsh/locale/zh.json',
    icon: 'dsh/icon.svg',
  })) {
    assert.equal(require.resolve(`${manifest.name}/${key}`), join(pkgRoot, target), `incorrect export for ${key}`)
  }

  const plugin = JSON.parse(
    readFileSync(join(sourceRoot, '.claude-plugin', 'plugin.json'), 'utf8'),
  )
  assert.equal(manifest.version, plugin.version, 'plugin.json version must match package.json')
  const marketplace = JSON.parse(
    readFileSync(join(sourceRoot, '.claude-plugin', 'marketplace.json'), 'utf8'),
  )
  const marketEntry = marketplace.plugins?.find((item) => item.name === plugin.name)
  assert.ok(marketEntry, 'marketplace entry missing for plugin')
  assert.equal(marketEntry.source, './', 'marketplace source must be ./')
  assert.equal(marketEntry.description, plugin.description, 'Claude plugin and marketplace descriptions differ')

  const codexPlugin = JSON.parse(
    readFileSync(join(pkgRoot, '.codex-plugin', 'plugin.json'), 'utf8'),
  )
  assert.equal(manifest.version, codexPlugin.version, 'Codex plugin version must match package.json')
  assert.equal(codexPlugin.name, plugin.name, 'Codex plugin name must match Claude plugin name')
  assert.equal(codexPlugin.description, plugin.description, 'Codex and Claude plugin descriptions differ')
  assert.equal(codexPlugin.skills, './skills/', 'Codex plugin must expose the packaged skills directory')
  assert.ok(codexPlugin.interface?.displayName?.trim(), 'Codex plugin displayName is missing')
  assert.ok(codexPlugin.interface?.shortDescription?.trim(), 'Codex plugin shortDescription is missing')
  assert.ok(
    [...codexPlugin.interface.shortDescription].length <= 30,
    'Codex plugin shortDescription must be at most 30 characters',
  )
  const codexMarketplace = JSON.parse(
    readFileSync(join(pkgRoot, '.agents', 'plugins', 'marketplace.json'), 'utf8'),
  )
  assert.equal(codexMarketplace.name, marketplace.name, 'Codex marketplace name must match Claude marketplace name')
  const codexEntry = codexMarketplace.plugins?.find((item) => item.name === codexPlugin.name)
  assert.ok(codexEntry, 'Codex marketplace entry missing for plugin')
  assert.equal(codexEntry.source?.source, 'url', 'Codex marketplace source must point at the repository root')
  assert.equal(codexEntry.source?.url, manifest.repository?.url, 'Codex marketplace source must match package repository')
  assert.equal(codexEntry.policy?.installation, 'AVAILABLE', 'Codex plugin must be installable')
  assert.equal(codexEntry.policy?.authentication, 'ON_INSTALL', 'Codex plugin authentication policy changed')
  assert.equal(codexEntry.category, 'Productivity', 'Codex plugin category changed')

  const { def } = await checkRegistration(pkgRoot, manifest)
  assert.equal(instructionDigest(join(pkgRoot, skillPath)), instructionDigest(join(sourceRoot, skillPath)),
    'packaged instructions must match the source')
  const pages = checkMarkdownLinks(pkgRoot, readmes)
  for (const readme of readmes) {
    assert.ok(pages.get(readme).targets.has(`${skillPath}/SKILL.md`), `${readme} must link to the skill entry`)
  }
  const codex = parseYaml(readFileSync(join(pkgRoot, skillPath, 'agents/openai.yaml'), 'utf8'))
  assert.ok(codex?.interface?.display_name?.trim(), 'Codex display name is missing')
  assert.ok(codex.interface.short_description?.trim(), 'Codex short description is missing')
  assert.equal(def.name, plugin.name, 'skill name must match plugin name')
  console.log(`pack check ok: ${tarball} | ${def.name} | ${def.description.slice(0, 24)}…`)
} finally {
  assert.equal(dirname(tmp), tempBase)
  rmSync(tmp, { recursive: true, force: true })
}
