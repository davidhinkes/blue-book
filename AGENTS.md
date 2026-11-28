# Working on Blue Book

Rules for every agent (and human) working in this repo. Several agents work
here in parallel without shared memory, so these rules and
[`docs/design.md`](docs/design.md) *are* the shared memory. If a rule here
is wrong, change it in a PR. Don't just ignore it.

## Before you start

1. Read `docs/design.md`. It is the source of truth for what we're building
   and why. Decisions marked **[owner]** are not yours to change. Ask.
2. Check open issues and pull requests for overlapping work.
3. Claim your task: comment on (or create) the GitHub issue for it, and open
   a **draft PR early** so others can see what you're touching.

## Branches and pull requests

- Never commit directly to `main`. One topic per branch.
- PR titles start with a type: `feat:`, `fix:`, `test:`, `refactor:`,
  `chore:`, `docs:`, or `design:` (any change to `docs/design.md`).
- PR descriptions say **what** changed, **why**, and **how you verified it**
  (tests run, page checked locally).
- Keep PRs small. If a PR is doing two things, split it.
- **You may merge your own PR** when:
  - all required checks are green,
  - the branch is up to date with `main`,
  - it's out of draft, and
  - it doesn't change an [owner] decision.
- Merge with **squash**. Delete the branch after merging.
- Don't merge, push to, or rewrite someone else's PR unless asked.
- If your PR conflicts with something that merged first, you rebase or merge
  `main`. First in wins.

## Code

- **TypeScript, strict mode, idiomatic.** Write normal modern TypeScript.
- **Tooling** (decided here; change it by PR):
  - Package manager: `npm`. Commit `package-lock.json`.
  - Node version pinned in `.nvmrc`.
  - Lint and format: Biome (`npm run check`).
  - Tests: Vitest with `@cloudflare/vitest-plugin` (`npm test`).
  - Browser tests: Playwright, Chromium only (`npm run e2e`). They start
    `wrangler dev` themselves and live in `e2e/`.
  - Typecheck: `tsc --noEmit` (`npm run typecheck`).
- Keep dependencies minimal. Every new runtime dependency needs a sentence in
  the PR description saying why the platform or the standard library isn't
  enough.
- No secrets in the repo, ever. Blue Book needs none. Agents never handle
  Cloudflare credentials (see design §10a).

## Testing

- Every behavior change ships with tests. Every bug fix ships with a test
  that fails without the fix.
- **The aid-suppression attributes on the essay page (design §8) are covered
  by a test that fails if any one of them is removed.** This is the product's
  core promise. Never weaken that test to make something else pass.
- For changes to the essay page, run it locally (`npm run dev`) and check it
  in a real browser before merging, in addition to `npm run e2e`. Note this in
  the PR. There are no preview deployments.
- Never skip, disable, or loosen a test to get to green.

## Database

- Schema changes are new numbered D1 migration files. Never edit a migration
  that has merged.
- Migrations must be backward-compatible with the code currently on `main`,
  because they're applied just before the new code goes live (design §10a).

## Keeping the docs true

- If you change a decision in `docs/design.md`, update it in the same PR and
  add a row to its decision log (§12).
- If you make a [builder] call others need to know about (layout, library,
  naming), record it in the design doc's decision log.
- Setup and usage instructions (connector URL, local dev) live in
  `README.md`.

## When you need the owner

If something needs an owner decision, or you're blocked on something only
the owner can do (Cloudflare dashboard, GitHub settings), don't guess.
Open an issue labeled `needs-owner` describing the question and the
options, then work on something else.
