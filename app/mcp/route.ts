// https://docs.frankquotes.com/mcp: Frank's docs as an MCP server (F-369). The tools are in lib/docs-mcp.ts.
//
// mcp-handler turns an MCP server into a plain web request handler. It speaks Streamable HTTP, the transport MCP
// clients use over the web, and runs stateless: no sessions and nothing stored between requests.

import { createMcpHandler } from 'mcp-handler'
import { instructions, registerDocsTools } from '@/lib/docs-mcp'

const handler = createMcpHandler(registerDocsTools, {
  serverInfo: { name: 'frank-docs', version: '1.0.0' },
  instructions,
  // Never log requests or answers: a question can hold a customer's name.
  verboseLogs: false,
  // No tracing either, so no question or answer is written anywhere.
  telemetry: false,
  // Stateless: no long-lived streams to hold open.
  maxSubscriptions: 0,
})

// MCP clients POST their calls. GET and DELETE are part of the transport too; the handler answers them.
export { handler as GET, handler as POST, handler as DELETE }
