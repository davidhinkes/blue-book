# blue-book
An aid-free essay page that Claude creates on demand. See
[`docs/design.md`](docs/design.md) for the design and
[`AGENTS.md`](AGENTS.md) for how to work on it.

## Local development

```sh
npm ci          # install (Node version in .nvmrc)
npm run dev     # run the Worker locally at http://localhost:8787
npm test        # unit and integration tests
npm run e2e     # browser tests (Playwright; starts wrangler dev itself)
npm run check   # lint and format check (Biome)
npm run typecheck
```

## Deploying

Blue Book runs on Cloudflare Workers with a D1 database, deployed by
[Workers Builds](https://developers.cloudflare.com/workers/ci-cd/builds/).
Agents never handle Cloudflare credentials. The owner does this setup once:

1. **Create the database:** done (`blue-book`, ID in `wrangler.jsonc`). To recreate: `npx wrangler d1 create blue-book` (or in the
   dashboard: Storage & Databases → D1 → Create). Put its ID in
   `wrangler.jsonc` under `d1_databases[0].database_id`. The ID is not a
   secret.
2. **Connect the repo:** done. Production is `https://blue-book.david-hinkes.workers.dev`. To redo it,
   in the Cloudflare dashboard, go to Workers & Pages →
   Create → Import a repository, choose `davidhinkes/blue-book`, and use:
   - Production branch: `main`
   - Build command: `npm ci`
   - Deploy command: `npx wrangler d1 migrations apply DB --remote && npx wrangler deploy`
   - Non-production branch deploy command: `npx wrangler versions upload`

After that, every merge to `main` deploys to production, and every other
branch gets a preview URL. Previews share the production database and never
run migrations (see `docs/design.md` §10a).

## Using with Claude

In claude.ai: Settings → Connectors → Add custom connector.

- **URL:** `https://blue-book.david-hinkes.workers.dev/mcp`
- **Authentication:** none

Then, in any chat, say "I want to practice essay writing". Claude will offer
a prompt, create a page, and give you the link. When you've submitted, say
"review it".
