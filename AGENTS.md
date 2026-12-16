# Rules for agents working on frank-docs

This is the public docs site for Frank, at docs.frankquotes.com. Workshop owners and staff read it. Every word here is public.

## How work gets in

- Pull requests only. Never push to `main`. Never merge.
- Every page's wording is approved by JZ on the pull request, on its Vercel preview, before it merges.
- The `checks` workflow must pass. Run it locally first (README, "Run it").

## Writing

- Write what Frank does today on app.frankquotes.com. Read the screen's code in the frank repo before you describe it. Never describe work that hasn't shipped.
- Plain, short sentences. No em dashes. No semicolons. Australian spelling.
- Use the app's words exactly, with button labels in bold as the app shows them.
- Made-up names only: Test Garage, Muffler Co, a 2015 Toyota Corolla. Never write a real workshop's or person's name, a real customer's details or a real rego anywhere: pages, code, commits or pull requests. The deny-list check reads real names from the `DOCS_DENY_NAMES` secret. Never copy that list into the repo.
- No screenshots with real data.

## What stays out

- Security details: limits and their numbers, how codes, links and sign-ins are made or checked, CAPTCHA, how long a session lasts.
- Frank's internals: databases, tables, functions, keys, environment variables, the providers Frank uses for email, texts, AI or vehicle data, job system fields, timings.
- Prices: Frank's own, and any workshop's labour rate or price list.
- Anything an owner sees that staff don't, beyond saying it exists.
- Privacy and legal wording. Link to the app's pages instead: https://app.frankquotes.com/privacy and https://app.frankquotes.com/terms.

## Code

- Keep the stack small: Fumadocs and Next.js, the versions pinned exactly in `package.json`. A version change is its own pull request.
- Leave the analytics alone: `components/analytics.tsx` and `lib/analytics.ts`. They match the marketing site on purpose. A change needs JZ's say first.
- No AI chat, no "ask AI" button, no OG image route.
- Fumadocs changes between versions. Check its docs for the version in `package.json` (https://fumadocs.dev/llms.txt).
