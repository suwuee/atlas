import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

export const inject = ['skills']

// Atlas uses simple single-line strings. The package check compares these
// fields with a full YAML parse so the runtime needs only Node built-ins.
function singleLineValue(raw, key) {
  const text = raw.trim()
  // A comment starts after whitespace outside a quoted value. Preserve
  // literal hashes in strings such as "Review #23" and languages like C#.
  const quoted = text.match(/^(?:"([^"\\]*)"|'([^']*)')(?:[ \t]+#.*)?$/)
  const value = quoted ? quoted[1] ?? quoted[2] : text.replace(/[ \t]+#.*$/, '')
  if (!value.trim() || (!quoted && /^[#>|'"]/.test(text))) {
    throw new Error(`SKILL.md requires one single-line value for ${key}`)
  }
  return value
}

function parseSkill(file) {
  const raw = readFileSync(file, 'utf8').replace(/^\uFEFF/, '')
  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/)
  if (!match) {
    throw new Error(`skill frontmatter missing: ${file}`)
  }
  const meta = {}
  let field
  for (const line of match[1].split(/\r?\n/)) {
    if (/^\s*(?:#.*)?$/.test(line)) continue
    // Allow nested metadata only under keys the adapter ignores.
    if (field && /^\s/.test(line)) {
      throw new Error(`SKILL.md requires one single-line value for ${field}`)
    }
    const entry = line.match(/^(name|description|whenToUse):\s*(.*)$/)
    field = entry?.[1]
    if (!entry) continue
    if (Object.hasOwn(meta, field)) {
      throw new Error(`SKILL.md requires one single-line value for ${field}`)
    }
    meta[field] = singleLineValue(entry[2], field)
  }
  return { meta, content: raw.slice(match[0].length).replace(/^\r?\n/, '') }
}

export function apply(ctx) {
  const skillDir = fileURLToPath(new URL('../skills/atlas/', import.meta.url))
  const { meta, content } = parseSkill(join(skillDir, 'SKILL.md'))
  if (!meta.name?.trim() || !meta.description?.trim()) {
    throw new Error('skill frontmatter requires name and description')
  }
  return ctx.skills.register({
    name: meta.name,
    description: meta.description,
    ...(meta.whenToUse ? { whenToUse: meta.whenToUse } : {}),
    source: 'bundled',
    content,
    resourceBase: { kind: 'directory', path: skillDir },
  })
}
