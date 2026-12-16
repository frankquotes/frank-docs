'use client'

import { useEffect } from 'react'
import { ANALYTICS_HOST, POSTHOG_PROJECT_KEY } from '@/lib/analytics'
import { LOGIN_URL } from '@/lib/site'

// The same set-up as www.frankquotes.com (frank-web's components/analytics.tsx), with two changes: the host, and
// page views on history changes, because the docs move between pages without a full load (Next's client links).
export function Analytics() {
  useEffect(() => {
    if (window.location.hostname !== ANALYTICS_HOST) return

    // The no-external bundle can't fetch more code from PostHog, so session recording can't start.
    // Web vitals is the one extension it needs, so that's bundled alongside it.
    Promise.all([
      import('posthog-js/dist/module.no-external'),
      import('posthog-js/dist/web-vitals'),
    ]).then(([{ default: posthog }]) => {
      posthog.init(POSTHOG_PROJECT_KEY, {
        api_host: 'https://eu.i.posthog.com',
        ui_host: 'https://eu.posthog.com',
        defaults: '2026-08-30',
        cookieless_mode: 'always',
        capture_pageview: 'history_change',
        capture_pageleave: false,
        autocapture: true,
        capture_heatmaps: true,
        // Attribution needs a different bundle, and without it web vitals silently never start.
        capture_performance: { web_vitals: true, web_vitals_attribution: false, network_timing: false },
        disable_session_recording: true,
        disable_surveys: true,
        capture_dead_clicks: false,
        capture_exceptions: false,
        rageclick: false,
      })

      document.addEventListener('click', (event) => {
        const link = (event.target as Element).closest?.('a')
        if (link?.href === LOGIN_URL) {
          // The click leaves the page straight away, so send now rather than in the next batch.
          posthog.capture('Workshop Login', {}, { send_instantly: true, transport: 'sendBeacon' })
        }
      })
    })
  }, [])

  return null
}
