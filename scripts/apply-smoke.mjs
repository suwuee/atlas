#!/usr/bin/env node
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { checkRegistration, checkerDigest, instructionDigest } from './skill-contract.mjs'

const root = new URL('../', import.meta.url)
const manifest = JSON.parse(readFileSync(new URL('package.json', root), 'utf8'))
const { def } = await checkRegistration(fileURLToPath(root), manifest)
console.log('apply smoke ok:', def.name, '| body sha256:', createHash('sha256').update(def.content).digest('hex'))
console.log('instructions sha256:', instructionDigest(def.resourceBase.path))
console.log('checkers sha256:', checkerDigest(fileURLToPath(root)))
