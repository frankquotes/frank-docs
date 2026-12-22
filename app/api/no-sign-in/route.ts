// The MCP server has no sign-in (F-369). An MCP client like Claude Code still checks for one: it asks for
// /.well-known/oauth-protected-resource, /.well-known/oauth-authorization-server and /register. Those addresses are
// sent here (next.config.mjs), so the client gets a short JSON "not found" and reports "no sign-in", in place of the
// site's HTML 404 page.

export const dynamic = 'force-static'

function noSignIn() {
  return Response.json(
    { error: 'not_found', error_description: 'This server has no sign-in.' },
    { status: 404, headers: { 'cache-control': 'public, max-age=3600' } },
  )
}

export { noSignIn as GET, noSignIn as POST }
