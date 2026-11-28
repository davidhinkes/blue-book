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
