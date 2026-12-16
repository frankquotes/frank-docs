import type { MetadataRoute } from 'next'
import { siteUrl } from '@/lib/site'

// The docs are public and meant to be found (plan Q6), unlike the app.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: '*', allow: '/' },
    sitemap: `${siteUrl}/sitemap.xml`,
  }
}
