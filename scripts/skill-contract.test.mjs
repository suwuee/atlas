import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { readFileSync, realpathSync, renameSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import test from 'node:test'
import { createPackageFixture } from './package-fixture.mjs'
import { checkMarkdownLinks } from './markdown-links.mjs'
import { checkRegistration, guides, instructionDigest, skillPath } from './skill-contract.mjs'

function checkScript(root, script, expectedError) {
  const result = spawnSync(process.execPath, [script], { cwd: root, encoding: 'utf8', timeout: 45_000 })
  assert.ifError(result.error)
  if (expectedError) {
    assert.notEqual(result.status, 0, `${script} accepted an invalid package`)
    assert.match(result.stderr, expectedError)
  } else {
    assert.equal(result.status, 0, result.stderr)
  }
}

function checkBoth(root, expectedError) {
  checkScript(root, 'scripts/apply-smoke.mjs', expectedError)
  checkScript(root, 'scripts/check-pack.mjs', expectedError)
}

// Use a complete header so optional fields in the shipped skill cannot collide with test data.
function sampleSkill(whenToUse) {
  return [
    '---',
    'name: atlas',
    'description: Review architectural changes and verify interface contracts.',
    ...(whenToUse === undefined ? [] : [`whenToUse: ${whenToUse}`, '  # Note']),
    'metadata:', '  topic: review',
    '---', '', '# Sample skill', '', 'Use the relevant guide.', '',
    ...guides.map((file) => `- [${file}](${file})`), '',
  ].join('\r\n')
}

test('both checks load the declared entry, including when it moves', (t) => {
  const { root } = createPackageFixture(t)
  const path = join(root, 'package.json')
  const manifest = JSON.parse(readFileSync(path, 'utf8'))
  const alternate = './dsh/alternate.js'
  const originalEntry = manifest.exports['.']
  const original = realpathSync(join(root, originalEntry))
  const destination = join(root, alternate)
  assert.equal(dirname(original), join(root, 'dsh'))
  assert.equal(dirname(destination), dirname(original))
  renameSync(original, destination)
  manifest.exports['.'] = alternate
  writeFileSync(path, JSON.stringify(manifest))
  checkBoth(root, /main must match exports/)

  manifest.main = alternate
  writeFileSync(path, JSON.stringify(manifest))
  // The public adapter file is also a navigation target in both packaged READMEs.
  for (const name of ['README.md', 'README.zh.md']) {
    const readme = join(root, name)
    writeFileSync(readme, readFileSync(readme, 'utf8').replaceAll(originalEntry.slice(2), alternate.slice(2)))
  }
  checkBoth(root)

  writeFileSync(destination, 'export const unrelated = true\n')
  checkBoth(root, /package entry must export apply/)
})

test('both checks reject a missing bundled source', (t) => {
  const { root } = createPackageFixture(t)
  const manifest = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
  const file = join(root, manifest.exports['.'])
  const source = readFileSync(file, 'utf8')
  const changed = source.replace("source: 'bundled',", '')
  assert.notEqual(changed, source)
  writeFileSync(file, changed)
  checkBoth(root, /registered source must be bundled/)
})

test('both checks reject folded and plain multiline registration fields', (t) => {
  const { root } = createPackageFixture(t)
  const file = join(root, skillPath, 'SKILL.md')
  for (const value of ['>\n  A folded value', 'Inspect architecture\n  and contracts']) {
    writeFileSync(file, sampleSkill(value))
    checkBoth(root, /single-line value for whenToUse/)
  }
})

test('both checks accept a skill with or without a single whenToUse field', (t) => {
  const { root } = createPackageFixture(t)
  for (const value of [undefined, 'Review architecture decisions']) {
    writeFileSync(join(root, skillPath, 'SKILL.md'), sampleSkill(value))
    checkBoth(root)
  }
})

test('registration distinguishes YAML comments from literal hashes', async (t) => {
  const { root } = createPackageFixture(t)
  const manifest = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
  const file = join(root, skillPath, 'SKILL.md')
  for (const [value, expected] of [
    ['Review C# code # note', 'Review C# code'],
    ['"Review #23" # note', 'Review #23'],
    ["'Review #23' # note", 'Review #23'],
  ]) {
    writeFileSync(file, sampleSkill(value).replace('name: atlas', 'name: atlas # public identifier'))
    const { def } = await checkRegistration(root, manifest)
    assert.equal(def.whenToUse, expected)
  }
  checkBoth(root)
  for (const value of ['""', "'   '", '# missing value']) {
    writeFileSync(file, sampleSkill(value))
    await assert.rejects(checkRegistration(root, manifest), /single-line value for whenToUse/)
  }
  writeFileSync(file, sampleSkill('true'))
  checkBoth(root, /whenToUse must be a YAML string/)
})

test('registration rejects continuations without rejecting comments or unrelated metadata', async (t) => {
  const { root } = createPackageFixture(t)
  const manifest = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
  const file = join(root, skillPath, 'SKILL.md')
  const valid = sampleSkill('Inspect architecture')
  writeFileSync(file, valid)
  const { def } = await checkRegistration(root, manifest)
  assert.equal(def.whenToUse, 'Inspect architecture')
  for (const key of ['name', 'description', 'whenToUse']) {
    const changed = valid.replace(new RegExp(`^${key}:.*`, 'm'), `${key}: First line\r\n\r\n  second line`)
    writeFileSync(file, changed)
    await assert.rejects(checkRegistration(root, manifest), new RegExp(`single-line value for ${key}`))
  }
  for (const value of ['|\n  Literal block', '"Quoted\n  continuation"', 'First\nwhenToUse: Second']) {
    writeFileSync(file, sampleSkill(value))
    await assert.rejects(checkRegistration(root, manifest), /single-line value for whenToUse/)
  }
})

test('a new apply reads the edited body without mutating the previous registration', async (t) => {
  const { root } = createPackageFixture(t)
  const manifest = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
  const file = join(root, skillPath, 'SKILL.md')
  const { def: first } = await checkRegistration(root, manifest)
  const before = first.content
  const extra = '\nTemporary registration probe.\n'
  writeFileSync(file, readFileSync(file, 'utf8') + extra)
  const { def: second } = await checkRegistration(root, manifest)
  assert.equal(first.content, before)
  assert.equal(second.content, before + extra)
})

test('a guide edit changes the instruction digest even when registration is unchanged', async (t) => {
  const { root } = createPackageFixture(t)
  const manifest = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
  const dir = join(root, skillPath)
  const first = await checkRegistration(root, manifest)
  for (const file of guides) {
    const before = instructionDigest(dir)
    const path = join(dir, file)
    writeFileSync(path, readFileSync(path, 'utf8') + '\nAdditional instructions.\n')
    assert.notEqual(instructionDigest(dir), before)
  }
  const second = await checkRegistration(root, manifest)
  assert.equal(second.def.content, first.def.content)
})

test('registration and packaging reject empty guides and missing routes', async (t) => {
  const { root } = createPackageFixture(t)
  const manifest = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
  const dir = join(root, skillPath)
  const file = join(dir, 'references/review.md')
  const original = readFileSync(file, 'utf8')
  writeFileSync(file, original.split('\n')[0] + '\n')
  checkBoth(root, /missing guide content: references\/review\.md/)
  writeFileSync(file, '# Title\n\n<!-- omitted -->\n\n~~~\nexample\n~~~\n')
  await assert.rejects(checkRegistration(root, manifest), /missing guide content/)
  for (const empty of ['> ~~~\n> example\n> ~~~', '- <!-- placeholder -->', '> ## Title']) {
    writeFileSync(file, empty)
    await assert.rejects(checkRegistration(root, manifest), /missing guide content/)
  }
  writeFileSync(file, '> - Understand who owns the software interface.')
  await checkRegistration(root, manifest)
  writeFileSync(file, original)
  const entry = join(dir, 'SKILL.md')
  writeFileSync(entry, sampleSkill().replace('[references/review.md]', '![references/review.md]'))
  checkBoth(root, /SKILL\.md must link directly to references\/review\.md/)
  writeFileSync(entry, sampleSkill().split('Use the relevant guide.')[0])
  await assert.rejects(checkRegistration(root, manifest), /must contain instructions/)
})

test('link checks follow Markdown references and headings across guides, skipping examples', (t) => {
  const { root } = createPackageFixture(t)
  const dir = join(root, skillPath)
  const guide = join(dir, 'references', 'adoption.md')
  const target = join(dir, 'references', 'Example Guide.md')
  writeFileSync(target, '## 接口契约\n## 接口契约\n## **Api** and `SDK`\n<a id="old"></a>\n')
  const valid = [
    '# Start', '[here](#start)', '[first][guide]', '[repeat](Example%20Guide.md#接口契约-1)',
    '[heading](Example%20Guide.md#api-and-sdk)', '[legacy](Example%20Guide.md#old)',
    '[root](../SKILL.md)', '[external](https://example.invalid/#skip)',
    '`[inline](missing.md)`', '~~~md', '[example](missing.md)', '~~~', '',
    '[guide]: Example%20Guide.md#' + encodeURIComponent('接口契约'), '',
  ].join('\n')
  writeFileSync(guide, valid)
  checkMarkdownLinks(dir)
  for (const link of ['[gone](missing.md)', '[outside](../../../package.json)', '[wrong case](Review.md)']) {
    writeFileSync(guide, valid + '\n' + link)
    assert.throws(() => checkMarkdownLinks(dir), /broken reference: references\/adoption.md/)
  }
  writeFileSync(guide, valid.replace('#start', '#unknown'))
  assert.throws(() => checkMarkdownLinks(dir), /broken anchor: references\/adoption.md/)
  writeFileSync(guide, valid.replace('#start', '#start#unknown'))
  assert.throws(() => checkMarkdownLinks(dir), /broken anchor: references\/adoption.md/)
  writeFileSync(guide, '---\n[broken](missing.md)\n\n---\n' + valid)
  assert.throws(() => checkMarkdownLinks(dir), /broken reference: references\/adoption.md/)
  writeFileSync(guide, valid.replace('#接口契约-1', '#接口契约-2'))
  checkBoth(root, /broken anchor: references\/adoption.md/)
  writeFileSync(guide, '[review](review-moved.md)\n')
  checkBoth(root, /broken reference: references\/adoption.md/)
})

for (const readme of ['README.md', 'README.zh.md']) {
  test(`pack verifies navigation from ${readme} into the shipped skill`, (t) => {
    const { root } = createPackageFixture(t)
    const file = join(root, readme)
    const original = readFileSync(file, 'utf8')
    writeFileSync(file, original.replaceAll(`](${skillPath}/SKILL.md)`, '](package.json)'))
    checkScript(root, 'scripts/check-pack.mjs', /must link to the skill entry/)
    const target = readme === 'README.md' ? 'missing.md' : 'SKILL.md#unknown-heading'
    writeFileSync(file, original + `\n[workflow](${skillPath}/${target})\n`)
    checkScript(root, 'scripts/check-pack.mjs', readme === 'README.md'
      ? /broken reference: README\.md/ : /broken anchor: README\.zh\.md/)
  })

  test(`pack rejects a stale DSH range in ${readme}`, (t) => {
    const { root } = createPackageFixture(t)
    const file = join(root, readme)
    const manifest = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
    const original = readFileSync(file, 'utf8')
    const stale = original.replace(manifest.engines.dsh, '>=9.0.0 <10.0.0')
    assert.notEqual(stale, original)
    writeFileSync(file, stale)
    checkScript(root, 'scripts/check-pack.mjs', new RegExp(`${readme} engines.dsh must match package.json`))
  })
}
