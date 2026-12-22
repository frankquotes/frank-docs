// The MCP check, run after `pnpm build` (F-369). It starts the built site and talks to /mcp the way an AI assistant
// does, then checks the shape of every answer:
//
// - the server says hello, with its name and the instructions, which end with the support address
// - it lists exactly the three tools, each with a description and a 500-character cap on its text input
// - search_docs finds the Send a quote page for "send a quote", with an address and an excerpt
// - read_page reads a page by its address, its path and its .md path, and answers "not found" for anything else,
//   including ../ paths, without ever showing a file path
// - list_pages lists every page in /llms.txt
// - each page is a resource at docs://<slug>
// - text over 500 characters is refused
// - the sign-in checks clients make (/.well-known/oauth-*, /register) get a JSON 404
//
// Usage: node scripts/check-mcp.mjs [port]. Nothing is left running: the server stops when the check ends.

import { spawn } from 'node:child_process'

const port = Number(process.argv[2] ?? 3998)
const origin = `http://localhost:${port}`
const problems = []
const check = (ok, message) => ok || problems.push(message)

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

// One MCP call: a JSON-RPC request in, one JSON-RPC answer out. The answer comes as JSON or as a server-sent event.
let nextId = 1
async function rpc(method, params = {}) {
  const res = await fetch(`${origin}/mcp`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      accept: 'application/json, text/event-stream',
      'mcp-protocol-version': '2025-06-18',
    },
    body: JSON.stringify({ jsonrpc: '2.0', id: nextId++, method, params }),
  })
  const body = await res.text()
  if (res.status !== 200) throw new Error(`${method} answered ${res.status}: ${body.slice(0, 300)}`)
  const json = res.headers.get('content-type')?.includes('text/event-stream')
    ? body
        .split('\n')
        .filter((line) => line.startsWith('data:'))
        .map((line) => JSON.parse(line.slice(5)))
        .find((message) => 'result' in message || 'error' in message)
    : JSON.parse(body)
  if (!json) throw new Error(`${method} gave no answer: ${body.slice(0, 300)}`)
  return json
}

// A tool call's text, and whether the tool said it was an error.
async function callTool(name, args = {}) {
  const { result, error } = await rpc('tools/call', { name, arguments: args })
  if (error) return { error: error.message ?? JSON.stringify(error), text: '', isError: true }
  return { text: result.content?.map((c) => c.text).join('\n') ?? '', isError: Boolean(result.isError) }
}

try {
  await waitForServer()

  // Hello
  const hello = await rpc('initialize', {
    protocolVersion: '2025-06-18',
    capabilities: {},
    clientInfo: { name: 'check-mcp', version: '1.0.0' },
  })
  check(hello.result?.serverInfo?.name === 'frank-docs', `initialize: the server's name is ${hello.result?.serverInfo?.name}, not frank-docs.`)
  check(
    hello.result?.instructions?.trim().endsWith('suggest contacting support@frankquotes.com.'),
    "initialize: the instructions don't end with the support address.",
  )
  check(
    hello.result?.instructions?.includes('Only say what the pages say.'),
    "initialize: the instructions don't say to keep to the pages.",
  )

  // No sign-in: a client's sign-in checks get a short JSON 404, never the site's HTML page.
  for (const path of ['/.well-known/oauth-protected-resource', '/.well-known/oauth-protected-resource/mcp', '/.well-known/oauth-authorization-server', '/register']) {
    for (const method of ['GET', 'POST']) {
      if (method === 'POST' && path !== '/register') continue
      const res = await fetch(origin + path, { method })
      const body = await res.text()
      check(
        res.status === 404 && res.headers.get('content-type')?.includes('application/json') && body.includes('no sign-in'),
        `${method} ${path} answered ${res.status} ${res.headers.get('content-type')}, not a JSON 404.`,
      )
    }
  }

  // The three tools
  const tools = (await rpc('tools/list')).result?.tools ?? []
  const names = tools.map((t) => t.name).sort()
  check(
    JSON.stringify(names) === JSON.stringify(['list_pages', 'read_page', 'search_docs']),
    `tools/list gave ${names.join(', ')}.`,
  )
  for (const tool of tools) {
    check(tool.description?.length > 40, `${tool.name} has no real description.`)
    check(tool.annotations?.readOnlyHint === true, `${tool.name} isn't marked read-only.`)
    for (const [field, schema] of Object.entries(tool.inputSchema?.properties ?? {}))
      check(schema.maxLength === 500, `${tool.name}'s ${field} isn't capped at 500 characters.`)
  }

  // search_docs
  const found = await callTool('search_docs', { query: 'send a quote' })
  check(!found.isError, `search_docs failed: ${found.error ?? found.text}`)
  check(found.text.includes('https://docs.frankquotes.com/quotes/sending'), "search_docs didn't find the Send a quote page.")
  check((found.text.match(/^## /gm) ?? []).length <= 5, 'search_docs gave more than 5 pages.')
  const nothing = await callTool('search_docs', { query: 'zzzqqqxxyy' })
  check(!nothing.isError && nothing.text.includes('No pages matched'), "search_docs doesn't say when nothing matched.")

  // read_page
  for (const address of ['https://docs.frankquotes.com/quotes/sending', '/quotes/sending', 'quotes/sending', 'quotes/sending.md', 'quotes/sending#copy-link']) {
    const page = await callTool('read_page', { url_or_slug: address })
    check(!page.isError && page.text.includes('# Send a quote'), `read_page("${address}") didn't read the Send a quote page.`)
  }
  const home = await callTool('read_page', { url_or_slug: 'https://docs.frankquotes.com' })
  check(!home.isError && home.text.startsWith('https://docs.frankquotes.com\n'), "read_page didn't read the home page.")
  for (const address of ['../../package.json', '/etc/passwd', 'content/docs/index.mdx', 'no-such-page', '%2e%2e/lib/site']) {
    const page = await callTool('read_page', { url_or_slug: address })
    check(page.isError && page.text.startsWith('There is no Frank docs page'), `read_page("${address}") didn't answer not found.`)
    check(!/\/Users\/|\/home\/|\/var\/|node_modules|\.mdx/.test(page.text), `read_page("${address}") showed a file path.`)
  }

  // list_pages: every page in /llms.txt
  const listed = await callTool('list_pages')
  const llms = await (await fetch(`${origin}/llms.txt`)).text()
  const paths = [...llms.matchAll(/\]\((\/[^)]*?)\.md\)/g)].map(([, path]) => path)
  check(paths.length > 20, `/llms.txt lists only ${paths.length} pages.`)
  check(listed.text.split('\n').length === paths.length, `list_pages lists ${listed.text.split('\n').length} pages, /llms.txt ${paths.length}.`)
  for (const path of paths.filter((p) => p !== '/index'))
    check(listed.text.includes(`https://docs.frankquotes.com${path}`), `list_pages doesn't list ${path}.`)

  // Resources
  const resources = (await rpc('resources/list')).result?.resources ?? []
  check(resources.some((r) => r.uri === 'docs://quotes/sending'), 'resources/list has no docs://quotes/sending.')
  const resource = (await rpc('resources/read', { uri: 'docs://quotes/sending' })).result?.contents?.[0]
  check(resource?.text?.startsWith('# Send a quote'), "resources/read didn't read docs://quotes/sending.")

  // Text over 500 characters is refused
  const long = await callTool('search_docs', { query: 'a'.repeat(501) })
  check(long.isError, 'search_docs took a 501-character query.')
} catch (error) {
  problems.push(String(error?.stack ?? error))
} finally {
  stop()
}

if (problems.length) {
  console.error(`MCP check failed:\n- ${problems.join('\n- ')}`)
  process.exit(1)
}
console.log('MCP check passed: 3 tools, resources and the 500-character cap.')
