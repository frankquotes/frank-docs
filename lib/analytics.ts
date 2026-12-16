// PostHog runs only on this host, so previews, .vercel.app and local builds never count.
export const ANALYTICS_HOST = 'docs.frankquotes.com'

// PostHog project "Frank marketing site", EU cloud, the same project as www.frankquotes.com so www, the docs and
// sign-up read as one journey. A public key, made for use in the browser. The app's own analytics are separate.
export const POSTHOG_PROJECT_KEY = 'phc_nCLahpBbw5T7UVM9ZfCPcjgoARRbqeAUFuVhNEJoKpwd'
