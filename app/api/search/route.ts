import { createFromSource } from 'fumadocs-core/search/server'
import { source } from '@/lib/source'

// Built once, at build time. The browser downloads the index and searches it itself (components/search.tsx), so
// search runs no function.
export const revalidate = false

export const { staticGET: GET } = createFromSource(source)
