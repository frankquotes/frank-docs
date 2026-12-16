import Link from 'next/link'
import { HomeLayout } from 'fumadocs-ui/layouts/home'
import { baseOptions } from '@/lib/layout.shared'

export default function NotFound() {
  return (
    <HomeLayout {...baseOptions()}>
      <main className="mx-auto flex max-w-md flex-1 flex-col justify-center px-4 py-24 text-center">
        <h1 className="text-2xl font-semibold">Page not found</h1>
        <p className="mt-3 text-fd-muted-foreground">That page isn&apos;t in the Frank docs. It may have moved.</p>
        <p className="mt-6">
          <Link href="/" className="font-medium underline underline-offset-4">
            Go to the start
          </Link>
        </p>
      </main>
    </HomeLayout>
  )
}
