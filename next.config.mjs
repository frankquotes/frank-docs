import { createMDX } from 'fumadocs-mdx/next'

const withMDX = createMDX()

/** @type {import('next').NextConfig} */
const config = {
  reactStrictMode: true,
  async redirects() {
    return [
      // F-369: the page was called What's fixed before it became Release notes.
      { source: '/whats-fixed', destination: '/release-notes', permanent: true },
    ]
  },
  async rewrites() {
    return [
      // A Markdown copy of every page: /getting-started/signing-in.md (lib/source.ts, docsLlms).
      { source: '/:path*.md', destination: '/llms.mdx/:path*.md' },
    ]
  },
}

export default withMDX(config)
