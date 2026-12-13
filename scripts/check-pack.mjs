#!/usr/bin/env node
/**
 * 断言发布物自包含：pack 内容齐全，且 apply() 能在解包后的 tarball 里工作。
 * 打包形状错误（如 files 漏掉 cordis.patch.yml）在这里失败，而不是等用户装上后。
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const tmp = mkdtempSync(join(tmpdir(), 'atlas-pack-'))

function run(command, args, options = {}) {
  return spawnSync(command, args, { encoding: 'utf8', ...options })
}

try {
  const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm'
  const pack = run(npm, ['pack', '--pack-destination', tmp, '--silent'], {
    cwd: root,
    shell: process.platform === 'win32',
  })
  assert.equal(pack.status, 0, `npm pack failed: ${pack.stderr || pack.error}`)

  const tarball = readdirSync(tmp).find((name) => name.endsWith('.tgz'))
  assert.ok(tarball, 'npm pack produced no tarball')

  const untar = run('tar', ['-xzf', join(tmp, tarball), '-C', tmp])
  assert.equal(untar.status, 0, `tar failed: ${untar.stderr}`)

  const pkgRoot = join(tmp, 'package')
  const required = [
    'cordis.patch.yml',
    'dsh/index.js',
    'dsh/locale/en.json',
    'dsh/locale/zh.json',
    'dsh/icon.svg',
    'skills/atlas/SKILL.md',
    'skills/atlas/references/templates.md',
    'skills/atlas/references/adoption.md',
    'README.md',
    'LICENSE',
  ]
  for (const rel of required) {
    assert.ok(existsSync(join(pkgRoot, rel)), `tarball missing ${rel}`)
  }

  const manifest = JSON.parse(readFileSync(join(pkgRoot, 'package.json'), 'utf8'))
  const patch = manifest.dsh?.bundle?.patch
  assert.ok(patch, 'package.json has no dsh.bundle.patch')
  assert.ok(
    existsSync(join(pkgRoot, patch)),
    `dsh.bundle.patch target missing in tarball: ${patch}`,
  )
  const entry = manifest.exports?.['.']
  assert.ok(
    entry && existsSync(join(pkgRoot, entry)),
    `exports["."] target missing in tarball: ${entry}`,
  )

  const pluginVersion = JSON.parse(
    readFileSync(join(root, '.claude-plugin', 'plugin.json'), 'utf8'),
  ).version
  assert.equal(manifest.version, pluginVersion, 'plugin.json version must match package.json')

  const { apply } = await import(pathToFileURL(join(pkgRoot, 'dsh', 'index.js')).href)
  const registered = []
  apply({
    skills: {
      register: (def) => {
        registered.push(def)
        return () => {}
      },
    },
  })
  const def = registered[0]
  assert.equal(def.name, 'atlas')
  assert.ok(def.description.length > 40, 'description too short')
  assert.ok(!def.content.trimStart().startsWith('---'), 'frontmatter leaked into content')
  assert.equal(def.resourceBase.kind, 'directory')
  assert.ok(existsSync(join(def.resourceBase.path, 'SKILL.md')), 'resourceBase lacks SKILL.md')
  for (const ref of def.content.matchAll(/\]\((references\/[^)]+)\)/g)) {
    assert.ok(
      existsSync(join(def.resourceBase.path, ref[1])),
      `broken reference in packed skill: ${ref[1]}`,
    )
  }
  console.log(`pack check ok: ${tarball} | ${def.name} | ${def.description.slice(0, 24)}…`)
} finally {
  rmSync(tmp, { recursive: true, force: true })
}
