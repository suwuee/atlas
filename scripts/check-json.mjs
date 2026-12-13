#!/usr/bin/env node
/** 校验仓库内全部 JSON 可解析；坏文件名与解析错误都退出 1。 */
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const skip = new Set(['.git', 'node_modules'])

function walk(dir) {
  const out = []
  for (const entry of readdirSync(dir)) {
    if (skip.has(entry)) continue
    const full = join(dir, entry)
    if (statSync(full).isDirectory()) out.push(...walk(full))
    else if (entry.endsWith('.json')) out.push(full)
  }
  return out
}

let failed = false
for (const file of walk(root)) {
  try {
    JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/, ''))
  } catch (error) {
    console.error(`invalid JSON: ${file} — ${error.message}`)
    failed = true
  }
}
process.exit(failed ? 1 : 0)
