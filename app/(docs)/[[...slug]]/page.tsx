import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { DocsBody, DocsDescription, DocsPage, DocsTitle } from 'fumadocs-ui/layouts/docs/page'
import { createRelativeLink } from 'fumadocs-ui/mdx'
import { getMDXComponents } from '@/components/mdx'
import { HELP_EMAIL, PRIVACY_URL, TERMS_URL } from '@/lib/site'
import { source } from '@/lib/source'

export default async function Page(props: PageProps<'/[[...slug]]'>) {
  const params = await props.params
  const page = source.getPage(params.slug)
  if (!page) notFound()

  const { body: MDX, toc } = await page.data.load()

  return (
    <DocsPage toc={toc} full={page.data.full}>
      <DocsTitle>{page.data.title}</DocsTitle>
      <DocsDescription>{page.data.description}</DocsDescription>
      <DocsBody>
        <MDX components={getMDXComponents({ a: createRelativeLink(source, page) })} />
      </DocsBody>
      <footer className="mt-10 flex flex-wrap gap-x-5 gap-y-2 border-t pt-6 text-sm text-fd-muted-foreground">
        <a href={PRIVACY_URL} className="hover:text-fd-foreground">
          Privacy
        </a>
        <a href={TERMS_URL} className="hover:text-fd-foreground">
          Terms
        </a>
        <a href={`mailto:${HELP_EMAIL}`} className="hover:text-fd-foreground">
          {HELP_EMAIL}
        </a>
      </footer>
    </DocsPage>
  )
}

// Every page is built ahead. Any other address is a 404, never a page drawn on request.
export const dynamicParams = false

export async function generateStaticParams() {
  return source.generateParams()
}

export async function generateMetadata(props: PageProps<'/[[...slug]]'>): Promise<Metadata> {
  const params = await props.params
  const page = source.getPage(params.slug)
  if (!page) notFound()

  return {
    // The home page's title is the site's name, not "Welcome | Frank docs".
    title: page.slugs.length === 0 ? { absolute: 'Frank docs' } : page.data.title,
    description: page.data.description,
    alternates: { canonical: page.url },
  }
}
