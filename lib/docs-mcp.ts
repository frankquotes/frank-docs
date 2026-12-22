// Frank's docs as an MCP server (F-369).
//
// MCP (Model Context Protocol) is a standard way for an AI assistant to call tools on a server. An assistant that
// connects to https://docs.frankquotes.com/mcp gets the four tools below, and can answer "How do I use Frank?",
// "How do I get this done?" and "Is this a known issue?" from the published pages.
//
// What this server is, and isn't:
// - Read-only. It only reads the pages in content/docs, the same ones the site shows. Nothing writes.
// - Public. No sign-in, no secrets, no environment variables.
// - Stateless. Each request stands alone, so there is nothing to store between calls.
// - Private by design. It never logs what someone asks or what it answers: a question can hold a customer's name.
//
// The route that serves it is app/mcp/route.ts. scripts/check-mcp.mjs calls every tool against a local build.

import type { McpServer } from '@modelcontextprotocol/server'
import { createFromSource } from 'fumadocs-core/search/server'
import { z } from 'zod'
import { HELP_EMAIL, siteUrl } from './site'
import { pageMarkdown, source } from './source'

// The longest text any tool accepts. A question or an address is never longer.
export const MAX_INPUT = 500

// How many pages search_docs returns.
const SEARCH_LIMIT = 5

// The Known issues page's slug: content/docs/known-issues.mdx.
const KNOWN_ISSUES_SLUG = ['known-issues']

// What the server tells an assistant when it connects. Clients usually show this to the model.
export const instructions = `These are the help docs for Frank, the quoting app for vehicle workshops at app.frankquotes.com. Workshop owners and staff read them.

Use search_docs to find the pages about a task, then read_page to read one in full before you answer. Use list_pages to see everything. When someone describes something that looks wrong in Frank, check known_issues first.

Answer from these pages only, and use the words Frank shows on screen. Give the page's address so the person can read it too.

If the docs don't answer it, or something looks broken, say so plainly and suggest contacting ${HELP_EMAIL}.`

// The same search the site's search box uses (app/api/search/route.ts), built from the same pages.
const search = createFromSource(source)

// A page's full address on the live site, like https://docs.frankquotes.com/quotes/sending.
function pageUrl(url: string) {
  return url === '/' ? siteUrl : `${siteUrl}${url}`
}

// An MCP tool answers with "content": here, always one block of text.
function text(body: string) {
  return { content: [{ type: 'text' as const, text: body }] }
}

// The same, marked as an error, so the assistant knows the call didn't work.
function notFound(body: string) {
  return { ...text(body), isError: true }
}

// Turns what someone passed to read_page into a page's slugs, or null.
//
// It accepts the forms an assistant is likely to have: a full address, a path, or a bare slug, with or without .md.
//   https://docs.frankquotes.com/quotes/sending  /quotes/sending  quotes/sending  quotes/sending.md  quotes/sending#copy
// It never touches the disk: the slugs are only looked up in the loaded pages (source.getPage), so anything that
// isn't a published page is simply not found.
export function slugsFrom(input: string): string[] | null {
  let path = input.trim()
  path = path.replace(/^https?:\/\/[^/]+/i, '') // drop the site's origin, any origin
  path = path.replace(/[?#].*$/, '') // drop ?query and #heading
  path = path.replace(/^\/?llms\.mdx\//, '') // the .md copies' real route
  path = path.replace(/\.mdx?$/i, '') // .md and .mdx
  const slugs = path.split('/').filter(Boolean)
  if (slugs.some((part) => part === '.' || part === '..')) return null
  if (slugs.length === 1 && slugs[0] === 'index') return []
  return slugs
}

// Adds the tools, and each page as a resource, to the server. app/mcp/route.ts calls this once per request.
export function registerDocsTools(server: McpServer) {
  // 1. search_docs: the top pages for a question.
  server.registerTool(
    'search_docs',
    {
      title: 'Search Frank docs',
      description:
        'Search the Frank help docs. Use this first for any question about using Frank, such as "How do I send a quote?" or "What does Needs us mean?". Returns up to 5 pages, each with its title, address and a short excerpt. Then use read_page to read the best one in full.',
      inputSchema: z.object({
        query: z.string().min(1).max(MAX_INPUT).describe('What the person wants to know, in a few words.'),
      }),
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ query }) => {
      // Search gives a result per page, heading and paragraph. Keep the first five pages, each with its best match.
      // The excerpt is the first matching sentence, else the first matching heading, else the page's description.
      const pages = new Map<string, { title: string; url: string; description: string; heading: string; sentence: string }>()
      for (const result of await search.search(query)) {
        const url = result.url.split('#')[0]
        const page = source.getPage(slugsFrom(url) ?? [])
        if (!page) continue
        if (!pages.has(url)) {
          if (pages.size === SEARCH_LIMIT) continue
          pages.set(url, { title: page.data.title, url: pageUrl(url), description: page.data.description ?? '', heading: '', sentence: '' })
        }
        const entry = pages.get(url)!
        const content = String(result.content).slice(0, 240)
        if (result.type === 'text' && !entry.sentence) entry.sentence = content
        if (result.type === 'heading' && !entry.heading) entry.heading = content
      }
      if (!pages.size) return text(`No pages matched "${query}". Try other words, or use list_pages to see every page.`)
      return text(
        [...pages.values()]
          .map((p) => `## ${p.title}\n${p.url}\n${p.sentence || p.heading || p.description}`)
          .join('\n\n'),
      )
    },
  )

  // 2. read_page: one page as Markdown.
  server.registerTool(
    'read_page',
    {
      title: 'Read a Frank docs page',
      description:
        'Read one Frank help page in full, as Markdown. Use it after search_docs or list_pages, with the page\'s address (like https://docs.frankquotes.com/quotes/sending) or its path (like quotes/sending).',
      inputSchema: z.object({
        url_or_slug: z.string().min(1).max(MAX_INPUT).describe('The page\'s address or path, from search_docs or list_pages.'),
      }),
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ url_or_slug }) => {
      const slugs = slugsFrom(url_or_slug)
      const page = slugs ? source.getPage(slugs) : undefined
      if (!page) return notFound('There is no Frank docs page at that address. Use list_pages to see every page.')
      return text(`${pageUrl(page.url)}\n\n${await pageMarkdown(page)}`)
    },
  )

  // 3. list_pages: every page, in one list.
  server.registerTool(
    'list_pages',
    {
      title: 'List Frank docs pages',
      description:
        'List every Frank help page with its title, address and a one-line description. Use it to see what the docs cover, or when search_docs doesn\'t find the right page.',
      inputSchema: z.object({}),
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async () =>
      text(
        source
          .getPages()
          .map((page) => `- ${page.data.title} (${pageUrl(page.url)})${page.data.description ? `: ${page.data.description}` : ''}`)
          .join('\n'),
      ),
  )

  // 4. known_issues: the Known issues page.
  server.registerTool(
    'known_issues',
    {
      title: 'Frank known issues',
      description:
        'Read the list of known problems in Frank that a workshop might notice, with what to do for now and whether a fix is coming. Use it when someone says something in Frank looks wrong or isn\'t working.',
      inputSchema: z.object({}),
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async () => {
      const page = source.getPage(KNOWN_ISSUES_SLUG)
      if (!page) return notFound('The Known issues page is missing.')
      return text(`${pageUrl(page.url)}\n\n${await pageMarkdown(page)}`)
    },
  )

  // Each page as a resource too, at docs://<slug> (docs://index for the home page), for clients that browse
  // resources instead of calling tools.
  for (const page of source.getPages()) {
    const slug = page.slugs.join('/') || 'index'
    server.registerResource(
      slug,
      `docs://${slug}`,
      { title: page.data.title, description: page.data.description, mimeType: 'text/markdown' },
      async (uri) => ({ contents: [{ uri: uri.href, mimeType: 'text/markdown', text: await pageMarkdown(page) }] }),
    )
  }
}
