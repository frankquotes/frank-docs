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

// /llms.txt, /llms-full.txt and a Markdown copy of every page (/getting-started/signing-in.md).
export const docsLlms = llms(source, {
  renderPage: async (page) => `# ${page.data.title}

${page.data.description ? `${page.data.description}\n\n` : ''}${await page.data.getText('processed')}`,
})
