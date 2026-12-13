#!/usr/bin/env node
/** DSH 注册冒烟：mock ctx 执行 apply()，断言注册字段符合 ctx.skills 契约。 */
import { apply } from '../dsh/index.js'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import assert from 'node:assert/strict'

const calls = []
apply({ skills: { register: (def) => { calls.push(def); return () => {} } } })
const def = calls[0]

assert.equal(def.name, 'atlas')
assert.ok(def.description.length > 40, 'description too short')
assert.ok(!def.content.trimStart().startsWith('---'), 'frontmatter leaked')
assert.equal(def.resourceBase.kind, 'directory')
assert.equal(def.source, 'bundled')
assert.ok(
  existsSync(join(def.resourceBase.path, 'SKILL.md')),
  'resourceBase does not contain SKILL.md',
)
for (const ref of def.content.matchAll(/\]\((references\/[^)]+)\)/g)) {
  assert.ok(
    existsSync(join(def.resourceBase.path, ref[1])),
    `broken reference: ${ref[1]}`,
  )
}
console.log('apply smoke ok:', def.name, '|', def.content.slice(0, 30))
