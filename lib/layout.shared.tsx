import type { BaseLayoutProps } from 'fumadocs-ui/layouts/shared'
import { LOGIN_URL, WWW_URL } from './site'

export function baseOptions(): BaseLayoutProps {
  return {
    nav: {
      title: (
        // The logo is black. In dark mode it is drawn white (app/global.css).
        <img src="/frank-logo.svg" alt="Frank docs" width={56} height={24} className="frank-logo h-6 w-auto" />
      ),
      url: '/',
    },
    links: [
      { text: 'Workshop login', url: LOGIN_URL, external: true },
      { text: 'frankquotes.com', url: WWW_URL, external: true },
    ],
  }
}
