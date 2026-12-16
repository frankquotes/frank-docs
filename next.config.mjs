import { createMDX } from 'fumadocs-mdx/next'

const withMDX = createMDX()

/** @type {import('next').NextConfig} */
const config = {
  reactStrictMode: true,
  async rewrites() {
    return [
      // A Markdown copy of every page: /getting-started/signing-in.md (lib/source.ts, docsLlms).
      { source: '/:path*.md', destination: '/llms.mdx/:path*.md' },
    ]
  },
}

export default withMDX(config)
