import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'

const indexFile = 'marketplace/index.json'
export const gitShaPattern = /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/
export const zeroShaPattern = /^(?:0{40}|0{64})$/

// Reject ambiguous entries before either selecting or updating a release.
export function readMarketplace(root, packageName) {
  const indexPath = join(root, indexFile)
  const index = JSON.parse(readFileSync(indexPath, 'utf8'))
  return { indexPath, index, indexed: findEntry(index, packageName) }
}

function findEntry(index, packageName) {
  assert.equal(index.format, 1, 'marketplace index must use format 1')
  assert.ok(Array.isArray(index.plugins), 'marketplace plugins must be an array')
  const entries = index.plugins.filter((item) => item.name === packageName)
  assert.ok(entries.length <= 1, `duplicate marketplace entry for ${packageName}`)
  const [indexed] = entries
  if (indexed) {
    assert.ok(Array.isArray(indexed.versions) && indexed.versions.length, 'marketplace entry has no versions')
    const seen = new Set()
    for (const { version } of indexed.versions) {
      assert.ok(typeof version === 'string' && version.trim(), 'marketplace version is required')
      assert.ok(!seen.has(version), `duplicate marketplace version: ${version}`)
      seen.add(version)
    }
  }
  return indexed
}

function checkMappings(history, versions) {
  const proposed = new Map(versions.map((item) => [item.version, item]))
  for (const record of history) {
    const { version } = record
    const item = proposed.get(version)
    assert.ok(item, `missing historical marketplace version ${version}`)
    assert.equal(item.source?.commit, record.source?.commit, `historical SHA mismatch for ${version}`)
    assert.equal(item.engines?.dsh, record.engines?.dsh, `historical engines.dsh mismatch for ${version}`)
    assert.equal(item.publishTimestamp, record.publishTimestamp, `historical timestamp mismatch for ${version}`)
    assert.equal(item.source?.type, record.source?.type, `historical source type mismatch for ${version}`)
    assert.equal(item.source?.url?.replace(/\.git$/, ''), record.source?.url?.replace(/\.git$/, ''),
      `historical repository mismatch for ${version}`)
    proposed.delete(version)
  }
  const retained = versions.filter(({ version }) => !proposed.has(version))
  assert.deepEqual(retained.map((v) => v.version), history.map((v) => v.version), 'marketplace release order changed')
  return [...proposed.values()]
}

export function assertReleaseHistory(entry, history, version, commit) {
  for (const item of checkMappings(history, entry.versions)) {
    assert.ok(item.version === version && item.source.commit === commit,
      `unverified marketplace addition: ${item.version}`)
  }
}

function gitIn(repo) {
  return function git(args, message = `git ${args[0]} failed`) {
    const result = spawnSync('git', args, {
      cwd: repo, encoding: 'utf8', timeout: 30_000, maxBuffer: 16 * 1024 * 1024,
      env: { ...process.env, GIT_TERMINAL_PROMPT: '0' },
    })
    assert.equal(result.status, 0, `${message}: ${result.stderr?.trim() || result.error}`)
    return result.stdout.trim()
  }
}

function versionsAt(git, revision, name) {
  const index = JSON.parse(git(['show', `${revision}:${indexFile}`]))
  return findEntry(index, name)?.versions ?? []
}

function sourceRecord(git, tip, name, item) {
  const { version, source } = item
  const commit = source?.commit
  if (!gitShaPattern.test(commit)) return
  // Use the graph at the point of registration, even if main has advanced.
  const log = git(['rev-list', '--timestamp', tip])
  const line = log.split('\n').find((row) => row.trimEnd().endsWith(' ' + commit))
  if (!line) return
  const manifest = JSON.parse(git(['show', `${commit}:package.json`]))
  if (manifest.name !== name || manifest.version !== version || !manifest.engines?.dsh) return
  return {
    version, publishTimestamp: Number(line.split(' ')[0]),
    engines: { dsh: manifest.engines.dsh },
    source: { type: 'git', url: manifest.repository.url, commit },
  }
}

// Reconstruct the first valid mapping from Git. A dangling SHA in an old
// index cannot become a release or prevent a subsequent repair.
function firstRegistrations(git, tip, name) {
  const log = git(['log', '--first-parent', '--reverse', '--diff-filter=AM', '--format=%H', tip, '--', indexFile])
  const first = new Map()
  for (const revision of log.split(/\s+/).filter(Boolean)) {
    const versions = versionsAt(git, revision, name)
    // Only the head of a publication can introduce a new version. Check the
    // entire current index against these records after replay.
    const latest = versions[0]
    if (!latest || first.has(latest.version)) continue
    const record = sourceRecord(git, revision, name, latest)
    if (record) first.set(record.version, record)
  }
  return [...first.values()].reverse()
}

export function checkListing(indexed, en, zh) {
  for (const [language, meta] of Object.entries({ en, zh })) {
    assert.equal(indexed.title?.[language], meta.title, `marketplace title must match ${language} release metadata`)
    assert.equal(indexed.description?.[language], meta.description, `marketplace description must match ${language} release metadata`)
  }
}

export function checkLocalHistory(root, name, indexed) {
  const base = process.env.ATLAS_BASE_SHA
  if (!base && !existsSync(join(root, '.git'))) return
  const git = gitIn(root)
  const versions = indexed?.versions ?? []
  assert.equal(git(['rev-parse', '--is-shallow-repository']), 'false', 'marketplace history needs a full checkout')
  // The first push has a zero base. Older revisions may predate the index.
  if (base && !zeroShaPattern.test(base)) {
    assert.match(base, gitShaPattern, 'invalid ATLAS_BASE_SHA')
    checkMappings(firstRegistrations(git, base, name), versions)
  }
  const history = firstRegistrations(git, 'HEAD', name)
  const added = checkMappings(history, versions)
  if (added.length) {
    assert.ok(added.length === 1 && added[0] === versions[0], 'only one new release may be prepended per index update')
    const record = sourceRecord(git, 'HEAD', name, added[0])
    assert.ok(record, `unreachable marketplace commit or mismatched package for ${added[0].version}`)
    checkMappings([record], added)
  }
  if (versions.length) {
    const commit = versions[0].source.commit
    const locale = (lang) => JSON.parse(git(['show', `${commit}:dsh/locale/${lang}.json`])).meta
    checkListing(indexed, locale('en'), locale('zh'))
  }
}

/** Read metadata and optionally archive the exact commit fetched from the release repository. */
export function readReleaseSource(root, commit, archivePath) {
  assert.match(commit ?? '', gitShaPattern, 'release SHA must be 40 or 64 lowercase hex digits')
  assert.ok(!zeroShaPattern.test(commit), 'release SHA must not be the 0 placeholder')

  const current = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
  const url = current.repository?.url
  assert.match(url ?? '', /^https:\/\//, 'release repository must use https')

  const tempBase = resolve(tmpdir())
  const repo = mkdtempSync(join(tempBase, 'atlas-release-'))
  const git = gitIn(repo)

  try {
    const objectFormat = commit.length === 64 ? 'sha256' : 'sha1'
    git(['init', '--bare', '--quiet', '--template=', `--object-format=${objectFormat}`, '.'])
    git(
      ['fetch', '--quiet', '--no-tags', '--', url, 'refs/heads/main:refs/atlas/marketplace'],
      'release commit must be pushed and fetchable from the package repository',
    )
    const published = git(['rev-parse', 'refs/atlas/marketplace'])
    git(['merge-base', '--is-ancestor', commit, published], 'release commit must be pushed to main')
    assert.equal(git(['rev-parse', `${commit}^{commit}`]), commit, 'release SHA must name the fetched commit')

    const readJson = (path, revision = commit) => JSON.parse(git(['show', `${revision}:${path}`]))
    const manifest = readJson('package.json')
    assert.equal(manifest.name, current.name, 'release package name must match package.json')
    assert.equal(manifest.version, current.version, 'release version must match package.json')
    assert.ok(manifest.engines?.dsh, 'release package must declare engines.dsh')
    assert.equal(manifest.engines.dsh, current.engines?.dsh, 'release engines.dsh must match package.json')
    assert.ok(manifest.dsh?.bundle?.patch, 'release package must declare dsh.bundle.patch')
    assert.equal(manifest.repository?.url, url, 'release repository must match package.json')

    const publishTimestamp = Number(git(['show', '-s', '--format=%ct', commit]))
    assert.ok(Number.isInteger(publishTimestamp) && publishTimestamp >= 0 && publishTimestamp < 1e11, 'release timestamp must be Unix seconds')
    const en = readJson('dsh/locale/en.json').meta
    const zh = readJson('dsh/locale/zh.json').meta
    for (const [language, meta] of Object.entries({ en, zh })) {
      assert.ok(meta?.title?.trim() && meta.description?.trim(), `missing ${language} release title or description`)
    }
    const history = firstRegistrations(git, published, manifest.name)
    const unverified = checkMappings(history, versionsAt(git, published, manifest.name))
    assert.equal(unverified.length, 0, 'unverified marketplace addition on main')
    // The release source can predate newer entries.
    if (commit !== published) checkMappings(versionsAt(git, commit, manifest.name), history)
    if (archivePath) {
      git(['archive', '--format=tar', '--prefix=release/', '-o', archivePath, commit])
    }
    return { manifest, publishTimestamp, en, zh, history }
  } finally {
    assert.equal(dirname(repo), tempBase)
    rmSync(repo, { recursive: true, force: true })
  }
}
