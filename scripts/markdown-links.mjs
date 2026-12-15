import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { join, posix, relative } from 'node:path'
import GithubSlugger from 'github-slugger'
import { marked } from 'marked'

function headingText(tokens) {
  return tokens.map((token) => {
    if (token.type === 'html') return ''
    return token.tokens ? headingText(token.tokens) : token.text
  }).join('')
}

// A list or a quote can itself contain only a heading, comment, or fenced example.
function hasProse(tokens) {
  return tokens.some((token) => {
    if (['code', 'codespan', 'html', 'image', 'heading'].includes(token.type)) return false
    if (token.type === 'table') return [...token.header, ...token.rows.flat()].some((cell) => hasProse(cell.tokens))
    if (token.type === 'list') return hasProse(token.items)
    if (token.tokens) return hasProse(token.tokens)
    return token.type === 'text' && token.text.trim()
  })
}

// Follow actual document links, including multiple hops and cycles. Images are not navigation.
export function reachablePages(pages, start) {
  assert.ok(pages.has(start), `missing entry page: ${start}`)
  const reached = new Set([start])
  for (const page of reached) {
    for (const target of pages.get(page).targets) if (pages.has(target)) reached.add(target)
  }
  return reached
}

// Resolve links within a standalone directory, including those between guides.
// Use Markdown tokens so examples in code blocks and inline code stay inert.
export function checkMarkdownLinks(dir, sources) {
  const files = new Set()
  const pages = new Map()
  const links = []
  for (const entry of readdirSync(dir, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile()) continue
    const path = join(entry.parentPath, entry.name)
    const file = relative(dir, path).replaceAll('\\', '/')
    files.add(file)
    if (!/\.md$/i.test(file)) continue
    const slugger = new GithubSlugger()
    const anchors = new Set()
    const raw = readFileSync(path, 'utf8').replace(/^\uFEFF/, '')
    // Horizontal rules in a guide can surround actual prose and links.
    const source = entry.name === 'SKILL.md'
      ? raw.replace(/^---\r?\n[\s\S]*?\r?\n---(?:\r?\n|$)/, '')
      : raw
    const tokens = marked.lexer(source)
    pages.set(file, { anchors, hasBody: hasProse(tokens), targets: new Set() })
    marked.walkTokens(tokens, (token) => {
      if (token.type === 'heading') anchors.add(slugger.slug(headingText(token.tokens)))
      if (token.type === 'html') {
        for (const [, id] of token.text.matchAll(/<a\s+[^>]*?\b(?:id|name)=["']([^"']+)["']/gi)) anchors.add(id)
      }
      if ((!sources || sources.includes(file)) && (token.type === 'link' || token.type === 'image')) {
        links.push({ file, href: token.href, type: token.type })
      }
    })
  }

  for (const { file, href, type } of links) {
    if (/^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(href)) continue
    const [location, fragment] = href.split(/#(.*)/s, 2)
    const path = decodeURIComponent(location.split('?')[0])
    const target = path ? posix.join(posix.dirname(file), path) : file
    assert.ok(!posix.isAbsolute(path) && files.has(target), `broken reference: ${file} -> ${href}`)
    if (type === 'link') pages.get(file).targets.add(target)
    if (fragment && pages.has(target)) {
      assert.ok(pages.get(target).anchors.has(decodeURIComponent(fragment)), `broken anchor: ${file} -> ${href}`)
    }
  }
  return pages
}
