import { llms, loader } from 'fumadocs-core/source'
import { metaSchema, pageSchema } from 'fumadocs-core/source/schema'
import { defineDocs } from 'fumadocs-mdx/macro'
import { docsRoute } from './site'

const docs = defineDocs({
  dir: 'content/docs',
  docs: { schema: pageSchema },
  meta: { schema: metaSchema },
})

export const source = loader({
  baseUrl: docsRoute,
  source: docs.toFumadocsSource(),
})

type DocsPage = ReturnType<typeof source.getPages>[number]

// One page as Markdown: its title, its description, then its text. The .md copies, /llms-full.txt and the MCP
// server (lib/docs-mcp.ts) all use this, so an AI reads exactly what a person reads.
export async function pageMarkdown(page: DocsPage) {
  return `# ${page.data.title}

${page.data.description ? `${page.data.description}\n\n` : ''}${await page.data.getText('processed')}`
}

// /llms.txt, /llms-full.txt and a Markdown copy of every page (/getting-started/signing-in.md).
export const docsLlms = llms(source, { renderPage: pageMarkdown })
