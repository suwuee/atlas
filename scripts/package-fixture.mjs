import assert from 'node:assert/strict'
import { cpSync, mkdtempSync, readFileSync, realpathSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

// Keep test edits, Git repositories and npm output outside the working tree.
export function createPackageFixture(t) {
  const tempBase = realpathSync(tmpdir())
  const temp = mkdtempSync(join(tempBase, 'atlas-package-test-'))
  t.after(() => {
    assert.equal(dirname(realpathSync(temp)), tempBase)
    rmSync(temp, { recursive: true, force: true })
  })
  const root = join(temp, 'project')
  const source = fileURLToPath(new URL('..', import.meta.url))
  const lock = JSON.parse(readFileSync(join(source, 'package-lock.json'), 'utf8'))
  for (const file of [
    '.agents', '.claude-plugin', '.codex-plugin', '.gitignore',
    'dsh', 'skills', 'cordis.patch.yml', 'LICENSE', 'README.md', 'README.zh.md',
    'evals', 'marketplace', 'package.json', 'package-lock.json', 'scripts',
    ...Object.keys(lock.packages).filter((path) => /^node_modules\/(@[^/]+\/)?[^/]+$/.test(path)),
  ]) {
    cpSync(join(source, file), join(root, file), { recursive: true })
  }
  return { temp, root }
}
