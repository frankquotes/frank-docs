import { createMDX } from 'fumadocs-mdx/next'

const withMDX = createMDX()

/** @type {import('next').NextConfig} */
const config = {
  reactStrictMode: true,
  async redirects() {
    return [
      // F-369: the page was called What's fixed before it became Release notes.
      { source: '/whats-fixed', destination: '/release-notes', permanent: true },
      // F-369: the single AI page became the Ask your AI section.
      { source: '/use-with-ai', destination: '/ai/overview', permanent: true },
      // The section's own address, which the marketing site links to, opens its first page.
      { source: '/ai', destination: '/ai/overview', permanent: true },
    ]
  },
  async rewrites() {
    return {
      // Before the docs pages, so the docs' catch-all route never answers these.
      beforeFiles: [
        // The MCP server has no sign-in. A client's sign-in checks get a JSON 404 (app/api/no-sign-in/route.ts).
        { source: '/.well-known/:name(oauth-[^/]*)/:rest*', destination: '/api/no-sign-in' },
        { source: '/register', destination: '/api/no-sign-in' },
      ],
      afterFiles: [
        // A Markdown copy of every page: /getting-started/signing-in.md (lib/source.ts, docsLlms).
        { source: '/:path*.md', destination: '/llms.mdx/:path*.md' },
      ],
    }
  },
}

export default withMDX(config)
