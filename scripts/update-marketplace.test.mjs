import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import test from 'node:test'
import { pathToFileURL } from 'node:url'
import { createPackageFixture } from './package-fixture.mjs'

test('marketplace generation and package checks use the indexed remote release', (t) => {
  const { root, temp } = createPackageFixture(t)
  const remote = join(temp, 'published.git')
  const env = {
    ...process.env,
    GIT_ALLOW_PROTOCOL: 'file',
    GIT_CONFIG_NOSYSTEM: '1',
    GIT_CONFIG_GLOBAL: join(temp, 'empty.gitconfig'),
    GIT_CONFIG_COUNT: '1',
    GIT_CONFIG_KEY_0: `url.${pathToFileURL(remote).href}.insteadOf`,
    GIT_CONFIG_VALUE_0: 'https://example.invalid/atlas.git',
  }
  const writeJson = (path, value) => writeFileSync(join(root, path), JSON.stringify(value, null, 2) + '\n')
  function git(args, cwd = root) {
    const result = spawnSync('git', args, { cwd, env, encoding: 'utf8', timeout: 30_000 })
    assert.equal(result.status, 0, result.stderr || String(result.error))
    return result.stdout.trim()
  }
  const node = (args, extraEnv = {}) => spawnSync(process.execPath, args, {
    cwd: root, env: { ...env, ...extraEnv }, encoding: 'utf8', timeout: 45_000,
  })
  const invoke = (commit) => node(['scripts/update-marketplace.mjs', commit])
  const checkRelease = () => node(['scripts/check-pack.mjs', '--release'])
  const checkCI = (base) => node(['scripts/check-pack.mjs'], { ATLAS_BASE_SHA: base })
  function reject(result, reason) {
    assert.ifError(result.error)
    assert.notEqual(result.status, 0, 'accepted an invalid marketplace change')
    assert.match(result.stderr, reason)
  }
  const indexText = () => readFileSync(join(root, 'marketplace/index.json'), 'utf8')
  const commitChanges = () => {
    git(['add', '.'])
    git(['-c', 'user.name=Atlas Test', '-c', 'user.email=atlas-test@example.invalid', 'commit', '-m', 'fixture release'])
    return git(['rev-parse', 'HEAD'])
  }

  const manifest = {
    ...JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')),
    version: '1.2.3', author: { name: 'Atlas Test' },
    homepage: 'https://example.invalid/atlas', repository: { url: 'https://example.invalid/atlas.git' },
    keywords: ['atlas'],
    dsh: { bundle: { patch: './cordis.patch.yml' } },
  }
  const pluginPath = '.claude-plugin/plugin.json'
  const claudePlugin = JSON.parse(readFileSync(join(root, pluginPath), 'utf8'))
  const codexPluginPath = '.codex-plugin/plugin.json'
  const codexPlugin = JSON.parse(readFileSync(join(root, codexPluginPath), 'utf8'))
  const codexMarketplacePath = '.agents/plugins/marketplace.json'
  const codexMarketplace = JSON.parse(readFileSync(join(root, codexMarketplacePath), 'utf8'))
  const lock = JSON.parse(readFileSync(join(root, 'package-lock.json'), 'utf8'))
  function writeManifests() {
    writeJson('package.json', manifest)
    writeJson(pluginPath, { ...claudePlugin, version: manifest.version })
    writeJson(codexPluginPath, { ...codexPlugin, version: manifest.version })
    writeJson(codexMarketplacePath, {
      ...codexMarketplace,
      plugins: codexMarketplace.plugins.map((entry) => entry.name === codexPlugin.name
        ? { ...entry, source: { ...entry.source, url: manifest.repository.url } }
        : entry),
    })
    lock.version = manifest.version
    lock.packages[''].version = manifest.version
    writeJson('package-lock.json', lock)
  }
  writeManifests()
  writeJson('dsh/locale/en.json', { meta: { title: 'Atlas', description: 'Architecture documentation' } })
  writeJson('dsh/locale/zh.json', { meta: { title: 'Atlas 舆图', description: '架构文档' } })
  writeJson('marketplace/index.json', { format: 1, title: { en: 'Atlas' }, plugins: [] })
  git(['init', '--bare', remote], temp)
  git(['init', '--initial-branch=main'])
  const commit = commitChanges()
  const emptyIndex = indexText()

  const placeholder = invoke('0'.repeat(40))
  assert.notEqual(placeholder.status, 0)
  assert.match(placeholder.stderr, /0 placeholder/)
  const unpublished = invoke(commit)
  assert.notEqual(unpublished.status, 0)
  assert.match(unpublished.stderr, /must be pushed/)
  assert.equal(indexText(), emptyIndex, 'failed checks must leave the index unchanged')
  const missingEntry = checkRelease()
  assert.notEqual(missingEntry.status, 0)
  assert.match(missingEntry.stderr, /requires a published marketplace entry/)

  git(['push', remote, 'HEAD:refs/heads/main'])
  const published = invoke(commit)
  assert.equal(published.status, 0, published.stderr)
  const plugin = JSON.parse(indexText()).plugins[0]
  assert.equal(plugin.versions[0].source.commit, commit)
  assert.equal(plugin.versions[0].version, '1.2.3')
  assert.equal(plugin.versions[0].engines.dsh, manifest.engines.dsh)
  assert.equal(plugin.description.zh, '架构文档')
  assert.ok(Number.isInteger(plugin.versions[0].publishTimestamp))
  const firstIndex = commitChanges()
  git(['push', remote, 'HEAD:refs/heads/main'])
  const firstCI = checkCI(commit)
  assert.equal(firstCI.status, 0, firstCI.stderr)
  const releasedPack = checkRelease()
  assert.equal(releasedPack.status, 0, releasedPack.stderr)
  assert.equal(invoke(commit).status, 0, 'regeneration with the same SHA must succeed')
  assert.equal(JSON.parse(indexText()).plugins[0].versions.length, 1)
  const publishedIndex = indexText()

  writeFileSync(join(root, 'marketplace/index.json'), emptyIndex)
  reject(checkCI(firstIndex), /missing historical marketplace version 1\.2\.3/)

  const extra = JSON.parse(publishedIndex)
  extra.plugins[0].versions.push({
    ...plugin.versions[0], version: '1.2.2', source: { ...plugin.versions[0].source, commit: 'b'.repeat(40) },
  })
  writeJson('marketplace/index.json', extra)
  reject(checkRelease(), /unverified marketplace addition: 1\.2\.2/)
  reject(invoke(commit), /unverified marketplace addition: 1\.2\.2/)
  assert.deepEqual(JSON.parse(indexText()), extra)

  const altered = JSON.parse(publishedIndex)
  altered.plugins[0].title.en = 'Unrelated title'
  writeJson('marketplace/index.json', altered)
  reject(checkCI(firstIndex), /marketplace title/)
  const wrongTitle = checkRelease()
  assert.notEqual(wrongTitle.status, 0, 'release accepted a title that differs from the indexed commit')
  assert.match(wrongTitle.stderr, /marketplace title/)
  const duplicate = JSON.parse(publishedIndex)
  duplicate.plugins[0].versions.push({ ...plugin.versions[0] })
  writeJson('marketplace/index.json', duplicate)
  const ambiguous = checkRelease()
  assert.notEqual(ambiguous.status, 0, 'release accepted a duplicate version')
  assert.match(ambiguous.stderr, /duplicate marketplace version/)
  const refused = invoke(commit)
  assert.notEqual(refused.status, 0)
  assert.match(refused.stderr, /duplicate marketplace version/)
  assert.deepEqual(JSON.parse(indexText()), duplicate, 'a rejected index must be preserved')
  writeFileSync(join(root, 'marketplace/index.json'), publishedIndex)

  manifest.engines.dsh = '>=0.4.0'
  writeJson('package.json', manifest)
  const wrongEngines = invoke(commit)
  assert.notEqual(wrongEngines.status, 0)
  assert.match(wrongEngines.stderr, /engines.dsh must match/)
  manifest.engines.dsh = plugin.versions[0].engines.dsh
  writeJson('package.json', manifest)
  writeJson('dsh/locale/en.json', { meta: { title: 'Changed Atlas', description: 'Updated architecture documentation' } })
  const replacement = commitChanges()
  git(['push', remote, 'HEAD:refs/heads/main'])
  const repointed = invoke(replacement)
  assert.notEqual(repointed.status, 0)
  assert.match(repointed.stderr, /cannot be repointed/)

  manifest.version = '1.2.4'
  writeManifests()
  const wrongVersion = invoke(commit)
  assert.notEqual(wrongVersion.status, 0)
  assert.match(wrongVersion.stderr, /version must match/)
  assert.equal(indexText(), publishedIndex)
  const nextCommit = commitChanges()
  git(['push', remote, 'HEAD:refs/heads/main'])
  const nextRelease = invoke(nextCommit)
  assert.equal(nextRelease.status, 0, nextRelease.stderr)
  const versions = JSON.parse(indexText()).plugins[0].versions
  assert.deepEqual(versions.map((version) => [version.version, version.source.commit]), [['1.2.4', nextCommit], ['1.2.3', commit]])

  const validHistory = checkRelease()
  assert.equal(validHistory.status, 0, validHistory.stderr)
  const twoVersions = indexText()
  for (const [change, reason] of [
    [(old) => { old.engines.dsh = '>=99' }, /historical engines.dsh mismatch/],
    [(old) => { old.publishTimestamp += 1 }, /historical timestamp mismatch/],
  ]) {
    const changed = JSON.parse(twoVersions)
    change(changed.plugins[0].versions[1])
    writeJson('marketplace/index.json', changed)
    reject(checkCI(firstIndex), reason)
    reject(checkRelease(), reason)
    reject(invoke(nextCommit), reason)
    assert.deepEqual(JSON.parse(indexText()), changed)
  }
  const editedHistory = JSON.parse(twoVersions)
  editedHistory.plugins[0].versions[1].source.commit = replacement
  writeJson('marketplace/index.json', editedHistory)
  const changedHistory = checkRelease()
  assert.notEqual(changedHistory.status, 0)
  assert.match(changedHistory.stderr, /historical SHA mismatch for 1\.2\.3/)
  const rejectedHistory = invoke(nextCommit)
  assert.notEqual(rejectedHistory.status, 0)
  assert.match(rejectedHistory.stderr, /historical SHA mismatch for 1\.2\.3/)
  assert.deepEqual(JSON.parse(indexText()), editedHistory)
  writeFileSync(join(root, 'marketplace/index.json'), twoVersions)

  manifest.version = '1.2.5'
  const files = manifest.files
  manifest.files = files.filter((file) => file !== 'cordis.patch.yml')
  writeManifests()
  const brokenCommit = commitChanges()
  git(['push', remote, 'HEAD:refs/heads/main'])
  const generated = invoke(brokenCommit)
  assert.equal(generated.status, 0, generated.stderr)
  manifest.files = files
  writeManifests()
  const brokenRelease = checkRelease()
  assert.notEqual(brokenRelease.status, 0)
  assert.match(brokenRelease.stderr, /tarball missing cordis\.patch\.yml/)

  // A source commit can already contain a bad edit before release tooling runs.
  // Use a real commit for the same package version to rule out syntax errors.
  writeJson('marketplace/index.json', editedHistory)
  reject(checkCI(firstIndex), /historical SHA mismatch for 1\.2\.3/)
  const badSource = commitChanges()
  git(['push', remote, 'HEAD:refs/heads/main'])
  reject(checkCI('0'.repeat(40)), /historical SHA mismatch for 1\.2\.3/)
  reject(invoke(badSource), /historical SHA mismatch for 1\.2\.3/)
  assert.deepEqual(JSON.parse(indexText()), editedHistory)
  const candidate = JSON.parse(twoVersions)
  candidate.plugins[0].versions.unshift({
    ...versions[0], version: manifest.version, source: { ...versions[0].source, commit: badSource },
    publishTimestamp: Number(git(['show', '-s', '--format=%ct', badSource])),
  })
  writeJson('marketplace/index.json', candidate)
  reject(checkRelease(), /historical SHA mismatch for 1\.2\.3/)

  writeFileSync(join(root, 'marketplace/index.json'), twoVersions)
  const repaired = commitChanges()
  git(['push', remote, 'HEAD:refs/heads/main'])
  const repairedCI = checkCI(badSource)
  assert.equal(repairedCI.status, 0, repairedCI.stderr)
  const repairedIndex = invoke(repaired)
  assert.equal(repairedIndex.status, 0, repairedIndex.stderr)
  const repairedPack = checkRelease()
  assert.equal(repairedPack.status, 0, repairedPack.stderr)

  const reversed = JSON.parse(twoVersions)
  reversed.plugins[0].versions.reverse()
  writeJson('marketplace/index.json', reversed)
  reject(checkCI(repaired), /marketplace release order changed/)

  // A typo that never pointed to a real release must not block its own revert.
  const dangling = JSON.parse(twoVersions)
  dangling.plugins[0].versions.unshift({
    ...versions[0], version: '1.2.5', source: { ...versions[0].source, commit: 'b'.repeat(40) },
  })
  writeJson('marketplace/index.json', dangling)
  const invalid = commitChanges()
  git(['push', remote, 'HEAD:refs/heads/main'])
  reject(checkCI(repaired), /unreachable marketplace commit/)
  reject(invoke(repaired), /unverified marketplace addition on main/)
  writeFileSync(join(root, 'marketplace/index.json'), twoVersions)
  const reverted = commitChanges()
  git(['push', remote, 'HEAD:refs/heads/main'])
  const afterRevert = checkCI(invalid)
  assert.equal(afterRevert.status, 0, afterRevert.stderr)
  const regenerated = invoke(reverted)
  assert.equal(regenerated.status, 0, regenerated.stderr)
  const rechecked = checkRelease()
  assert.equal(rechecked.status, 0, rechecked.stderr)
})
