import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

export const inject = ['skills']

/**
 * 解析 SKILL.md：剥离 BOM 与 YAML frontmatter，返回元数据与正文。
 * 只支持单行标量值；本包 frontmatter 即此形态。
 */
function parseSkill(file) {
  const raw = readFileSync(file, 'utf8').replace(/^\uFEFF/, '')
  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/)
  if (!match) {
    throw new Error(`skill frontmatter missing: ${file}`)
  }
  const meta = {}
  for (const line of match[1].split(/\r?\n/)) {
    const entry = line.match(/^([A-Za-z0-9_-]+):\s*(.*)$/)
    if (entry) {
      meta[entry[1]] = entry[2].replace(/^['"]|['"]$/g, '').trim()
    }
  }
  return { meta, content: raw.slice(match[0].length).replace(/^\r?\n/, '') }
}

export function apply(ctx) {
  const skillDir = fileURLToPath(new URL('../skills/atlas/', import.meta.url))
  const { meta, content } = parseSkill(join(skillDir, 'SKILL.md'))
  if (!meta.name || !meta.description) {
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
