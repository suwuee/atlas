#!/usr/bin/env node
// Generate a marketplace entry from a committed, pushed release.
import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { assertReleaseHistory, readMarketplace, readReleaseSource } from './release-source.mjs'

assert.equal(process.argv.length, 3, 'usage: node scripts/update-marketplace.mjs <40-or-64-hex-release-sha>')
const root = fileURLToPath(new URL('..', import.meta.url))
const commit = process.argv[2]
const { manifest, publishTimestamp, en, zh, history } = readReleaseSource(root, commit)
const { indexPath, index, indexed: previous } = readMarketplace(root, manifest.name)
const existing = previous?.versions?.find((item) => item.version === manifest.version)
assert.ok(!existing || existing.source?.commit === commit, 'an indexed version cannot be repointed to a different commit; bump the package version')

const url = manifest.repository.url.replace(/\.git$/, '')
const entry = {
  name: manifest.name,
  title: { en: en.title, zh: zh.title },
  description: { en: en.description, zh: zh.description },
  icon: '../dsh/icon.svg',
  author: manifest.author.name,
  homepage: manifest.homepage,
  repository: { url },
  metadata: { category: 'engineering', keywords: manifest.keywords },
  versions: [
    { version: manifest.version, publishTimestamp, source: { type: 'git', url, commit }, engines: { dsh: manifest.engines.dsh } },
    ...(previous?.versions ?? []).filter((item) => item.version !== manifest.version),
  ],
}
assertReleaseHistory(entry, history, manifest.version, commit)
index.plugins = [entry, ...index.plugins.filter((item) => item.name !== manifest.name)]
writeFileSync(indexPath, JSON.stringify(index, null, 2) + '\n')
console.log(`marketplace updated: ${manifest.name}@${manifest.version} -> ${commit}`)
