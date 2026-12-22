# frank-docs

The public docs for [Frank](https://www.frankquotes.com), at [docs.frankquotes.com](https://docs.frankquotes.com). They explain how Frank works, in plain words, for workshop owners and staff. Nobody needs to sign in to read them.

Built with [Fumadocs](https://fumadocs.dev) on Next.js. Every page is an MDX file in `content/docs/`. Search is built into the site. `/llms.txt`, `/llms-full.txt` and a Markdown copy of each page (add `.md` to its address) let any AI tool read the docs.

## Run it

You need Node 22 or newer and pnpm (the version is in `package.json`, `packageManager`).

```sh
pnpm install
pnpm dev
```

Then open http://localhost:3000.

Before you open a pull request, run what CI runs:

```sh
node scripts/check-words.mjs
pnpm types:check
pnpm build
node scripts/check-site.mjs
node scripts/check-mcp.mjs
```

## The MCP server

`docs.frankquotes.com/mcp` lets any AI assistant read these docs (F-369). The tools are in `lib/docs-mcp.ts`, with comments, and the route is `app/mcp/route.ts`. It is read-only and public, and it never logs what people ask. `scripts/check-mcp.mjs` calls every tool against a local build. `content/docs/release-notes.mdx` has one section per week, newest first, with New, Improved and Fixed lines for work that has merged and is switched on for workshops. Add a line to the right week in each batch. Never list an open bug, anything switched off, a card or issue number, or a name.

## Add a page

1. Add an `.mdx` file in the right folder of `content/docs/`. The file name is the address: `content/docs/quotes/sending.mdx` is `docs.frankquotes.com/quotes/sending`.
2. Start it with a title and a one-line description:

   ```mdx
   ---
   title: Sending a quote
   description: How the customer gets their quote.
   ---
   ```

3. Add the file name, without `.mdx`, to the folder's `meta.json`, where you want it in the menu. A new folder needs its own `meta.json` with a `title` and `pages`, and its name in the parent's `meta.json`.
4. Link to other pages by their address, like `/getting-started/signing-in`. The site check fails on a link to a page or heading that isn't there.

## Writing rules

- Write what Frank does today on app.frankquotes.com, not what is coming.
- Plain, short sentences. No em dashes and no semicolons. The check fails on either.
- Australian spelling.
- Use the app's words exactly. A button is named the way the app shows it, in bold: **Send me a code**.
- Made-up examples only: Test Garage, Muffler Co, a 2015 Toyota Corolla. Never a real workshop, person, customer or rego. A check compares every file with a private list of real names.
- Nothing sensitive: no prices, no security details, no internals. `AGENTS.md` has the full list.

## Analytics

Page views are counted with PostHog, in the same project as www.frankquotes.com, so the two read as one journey. It runs only on docs.frankquotes.com, never on previews. It sets no cookies and records no sessions. The set-up is in `components/analytics.tsx` and `lib/analytics.ts`.

## Licence

The code and the words are under the [MIT licence](LICENSE).

The licence does not cover the Frank name or the Frank logo. Don't use them for your own product, or in a way that suggests Frank made or backs it.
