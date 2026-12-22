// The site check, run after `pnpm build`. It starts the built site, then:
//
// - asks for /, /llms.txt, /llms-full.txt, /api/search, /robots.txt and /sitemap.xml, and each must answer 200
// - opens every page in the sitemap and every internal link and image on those pages. Each must answer 200, and a
//   link to a heading (#part) must find that heading on its page
// - checks /llms.txt lists every page, and each page's .md copy starts with the page's title
// - checks an unknown address answers 404, and the old addresses /whats-fixed and /use-with-ai, and /ai, redirect
//
// Usage: node scripts/check-site.mjs [port]. Nothing is left running: the server stops when the check ends.

import { spawn } from 'node:child_process'

const port = Number(process.argv[2] ?? 3999)
const origin = `http://localhost:${port}`
const LIVE = 'https://docs.frankquotes.com'
const problems = []

const server = spawn('node_modules/.bin/next', ['start', '-p', String(port)], { stdio: ['ignore', 'pipe', 'pipe'] })
let serverLog = ''
server.stdout.on('data', (d) => (serverLog += d))
server.stderr.on('data', (d) => (serverLog += d))
const stop = () => server.exitCode === null && server.kill('SIGTERM')
process.on('exit', stop)

async function waitForServer() {
  for (let i = 0; i < 60; i++) {
    try {
      await fetch(`${origin}/robots.txt`)
      return
    } catch {
      await new Promise((r) => setTimeout(r, 500))
    }
  }
  throw new Error(`The site didn't start on port ${port}.\n${serverLog}`)
}

const cache = new Map()
function get(path) {
  if (!cache.has(path)) {
    cache.set(
      path,
      fetch(origin + path, { redirect: 'manual' }).then(async (res) => ({ status: res.status, type: res.headers.get('content-type') ?? '', text: await res.text() })),
    )
  }
  return cache.get(path)
}

async function expect200(path, from) {
  const res = await get(path)
  if (res.status !== 200) problems.push(`${path} answered ${res.status}${from ? ` (linked from ${from})` : ''}.`)
  return res
}

// Internal addresses in a page: links, images and scripts. The live address counts as internal.
function internalRefs(html) {
  const refs = new Set()
  for (const [, , value] of html.matchAll(/\s(href|src)="([^"]+)"/g)) {
    let ref = value.replaceAll('&amp;', '&')
    if (ref.startsWith(LIVE)) ref = ref.slice(LIVE.length) || '/'
    if (ref.startsWith('#') || (ref.startsWith('/') && !ref.startsWith('//'))) refs.add(ref)
  }
  return refs
}

const hasHeading = (html, id) => html.includes(`id="${id}"`)

try {
  await waitForServer()

  for (const path of ['/', '/llms.txt', '/llms-full.txt', '/api/search', '/robots.txt', '/sitemap.xml']) await expect200(path)

  const sitemap = (await get('/sitemap.xml')).text
  const pages = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(([, loc]) => loc.replace(LIVE, '') || '/')
  if (pages.length === 0) problems.push('The sitemap lists no pages.')

  const llms = (await get('/llms.txt')).text

  for (const page of pages) {
    const res = await expect200(page)
    if (res.status !== 200) continue

    // Every internal link and image on the page.
    for (const ref of internalRefs(res.text)) {
      const [path, hash] = ref.split('#')
      const target = path ? await expect200(path, page) : res
      if (hash && target.status === 200 && target.type.includes('text/html') && !hasHeading(target.text, decodeURIComponent(hash))) {
        problems.push(`${ref} (linked from ${page}): no heading #${hash} on that page.`)
      }
    }

    // The Markdown copy, and the page's line in /llms.txt.
    const md = page === '/' ? '/index.md' : `${page}.md`
    if (!llms.includes(`(${md})`)) problems.push(`/llms.txt doesn't list ${md}.`)
    const copy = await expect200(md)
    const title = res.text.match(/<h1[^>]*>([^<]+)<\/h1>/)?.[1]
    if (copy.status === 200 && title && !copy.text.startsWith(`# ${title.replaceAll('&#x27;', "'").replaceAll('&amp;', '&')}`)) {
      problems.push(`${md} doesn't start with the page's title, "${title}".`)
    }
  }

  const missing = await get('/no-such-page')
  if (missing.status !== 404) problems.push(`/no-such-page answered ${missing.status}, not 404.`)
  for (const [from, to] of [['/whats-fixed', '/release-notes'], ['/use-with-ai', '/ai/overview'], ['/ai', '/ai/overview']]) {
    const moved = await fetch(`${origin}${from}`, { redirect: 'manual' })
    if (moved.status !== 308 || !moved.headers.get('location')?.endsWith(to))
      problems.push(`${from} answered ${moved.status} to ${moved.headers.get('location')}, not 308 to ${to}.`)
  }

  console.log(`Checked ${pages.length} pages and ${cache.size} addresses.`)
} catch (error) {
  problems.push(String(error?.stack ?? error))
} finally {
  stop()
}

if (problems.length) {
  console.error(problems.join('\n'))
  console.error(`\n${problems.length} problem${problems.length === 1 ? '' : 's'}.`)
  process.exit(1)
}
console.log('Site check passed.')
