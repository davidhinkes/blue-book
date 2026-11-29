# Blue Book — Design

Status: **Approved by owner, 2026-11-28**
Last updated: 2026-11-28

This is the canonical design document for Blue Book. Every agent working on
this repo reads it before starting work. If you change a decision recorded
here, change it in this file in the same pull request (see §11).

Decisions are marked by who made them:

- **[owner]** — decided by the project owner. Do not change without asking them.
- **[design call]** — proposed during design and not objected to. May be
  revisited with a good reason, recorded in §12.
- **[builder]** — explicitly left to whoever implements it.

---

## 1. What Blue Book is

Blue Book lets a person practice essay writing with Claude in an environment
with **no writing aids**: no spell check, no grammar check, no autocorrect, no
suggestions. Claude then evaluates the essay, including spelling and grammar,
which is why the writing must be unaided.

It has two faces:

- **An MCP server** that Claude (the agent) uses to create essay pages and
  retrieve submitted essays. **[owner]**
- **A website** where the writer opens an essay page, sees the prompt, types
  the essay into a plain, aid-free text area, and submits it. **[owner]**

Essay pages are **throwaway**: one per essay, created on demand by the agent,
used once, then deleted. **[owner]** They are pages inside one running
service, not separate deployments. **[design call]**

### Why it exists

The owner wants to practice unaided essay writing and have Claude review it.
The main risk is not cheating. It is the browser or device quietly turning on
spell check or autocorrect and defeating the purpose. **[owner]** Google Docs
was considered and rejected for exactly this reason: its aids are per-account
settings that can't be enforced or verified, and new ones (e.g. Gemini
features) appear over time. **[owner]**

### Who it's for

The owner, personally. The person asking Claude for a prompt and the person
writing the essay are the same person. **[owner]**

## 2. User flow

All of this happens in a normal Claude chat (claude.ai or the Claude app),
with Blue Book added as a custom connector. **[owner]**

1. User: "I want to practice essay writing."
2. Claude proposes an essay prompt; they iterate until the user likes it.
3. Claude calls the Blue Book `create_essay` tool with the prompt. It gets back
   an essay ID and a URL, and gives the user the link.
4. The user opens the link on a computer. They see the prompt, a short
   "before you start" note, and an aid-free writing area. They write and press
   **Submit**.
5. Back in chat: "I'm done, review it." Claude calls `get_essay` with the ID
   from earlier in the conversation and evaluates the text.

Evaluation is Claude's job in the chat. Blue Book never evaluates, scores, or
comments on essays. **[design call]**

## 3. Goals, non-goals, anti-goals

### Goals

- An essay page that suppresses every writing aid the page itself can control.
- Clear guidance to the writer about aids the page *can't* control.
- An end-to-end loop that works from a plain Claude chat:
  create → write → submit → retrieve.
- Near-zero running cost and near-zero maintenance.

### Non-goals

- **Anti-cheating.** No paste blocking, keystroke logging, tab-switch
  detection, or lockdown. The writer is trusted. **[owner]**
- **Mobile phones.** The target is a computer with a physical keyboard. A
  tablet with a physical keyboard should work, but it is not optimized
  for. **[owner]**
- **Accounts, logins, or authentication.** **[owner]**
- **Evaluation, grading, or feedback inside Blue Book.** **[design call]**
- **Multiple users, classrooms, teacher/student roles.** **[design call]**
- **Long-term storage or an essay archive.** **[design call]**
- **Rich text** (bold, headings, lists). Plain text only. **[design call]**

### Anti-goals (would make this a failure even if it "works")

- Any writing aid appears on the essay page on a supported browser. That
  includes red squiggles, autocorrect, autocapitalization, word suggestions,
  and grammar-extension overlays.
- The writer loses their essay (closed tab, crash, failed submit) with no
  way to recover it.
- Claude retrieves something different from what the writer saw and typed,
  e.g. altered whitespace or a stale or empty read right after submit.

## 4. Constraints

- **Must be reachable from claude.ai.** claude.ai custom connectors need a
  public HTTPS remote MCP server. So Blue Book is hosted on the public
  internet. **[design call, forced by the owner's flow]**
- **Wide open.** No credentials of any kind. Anyone who knows the connector
  URL can create essays. Anyone who knows an essay ID can read that essay.
  Unguessable IDs are the only protection. **[owner]**
- **Desktop browsers.** Supported: current Chrome, Edge, Firefox, Safari on
  macOS/Windows/Linux/ChromeOS. **[design call]**

## 5. Approaches considered

| Approach | Trade-offs | Verdict |
|---|---|---|
| **A. Cloudflare Worker + D1** (one TypeScript Worker serves MCP and pages; essays in D1/SQLite) | Free tier covers this; scales to zero; nothing to keep running; good remote-MCP support. Cloudflare-specific; local dev via `wrangler`. | **Chosen** [design call; owner said "do Blue Book" without picking hosting] |
| B. Railway: Node server + SQLite volume or Postgres | Conventional and portable; local = prod. About $5/mo always-on for an idle tool; more to manage. | Rejected |
| C. Serverless host (e.g. Vercel) + separate hosted DB | Two services where one suffices. | Rejected |
| D. Cloudflare Worker + KV | KV is eventually consistent, so "submit, then immediately review" can read stale data. That violates an anti-goal. | Rejected |
| E. Google Docs via Claude's Drive connector (no build) | Zero code. But aids are account settings that can't be enforced or verified, and new aids appear over time. Fails the core purpose. | Rejected [owner] |
| F. Separate deployment per essay | Slow (minutes), costly, no benefit over a page per essay. | Rejected [design call] |

## 6. Architecture

A single Cloudflare Worker written in TypeScript, with one D1 database.

```
Claude (claude.ai) ──MCP over HTTPS──▶  /mcp      ┐
                                                  │  one Worker ──▶ D1 (essays)
Writer's browser ────HTTPS──────────▶  /e/:id    ┘
                                       /e/:id/submit
                     Cron (daily) ──▶  cleanup
```

### Routes

| Method | Path | Purpose |
|---|---|---|
| POST (and GET/DELETE as the transport requires) | `/mcp` | MCP endpoint, Streamable HTTP transport |
| GET | `/e/:id` | Essay page (HTML). Shows the writing form, or a "submitted" view, or "not found / expired". |
| POST | `/e/:id/submit` | Accepts the essay text (JSON). Returns success or an error. |
| GET | `/` | One-paragraph explanation of what this is. No listing of essays. |

The MCP server should be **stateless** (no session-bound server state), so it
needs no Durable Objects. **[design call]** Library choice is **[builder]**.
Candidates: the official `@modelcontextprotocol/sdk` or Cloudflare's
`agents` package's stateless MCP handler. It must work as an authless custom
connector in claude.ai; verify this before building further on it.

## 7. MCP tools

Exactly two tools. **No list or search tool:** with no auth, listing would
expose everyone's essays. **[design call]**

### `create_essay`

Input:

| Field | Type | Required | Notes |
|---|---|---|---|
| `prompt` | string | yes | The essay prompt shown to the writer. 1–5,000 chars. Plain text; line breaks preserved. |
| `title` | string | no | Short heading for the page. ≤ 200 chars. Defaults to "Essay". |

Output: `essay_id`, `url` (full link to `/e/:id`), `expires_at` (ISO 8601).

The tool description must tell Claude to give the user the URL, and to keep
the `essay_id` for later retrieval.

### `get_essay`

Input: `essay_id` (string). Accepts either the bare ID or the full URL; the
server extracts the ID. **[design call]**

Output:

| Field | Notes |
|---|---|
| `status` | `"waiting"` (not yet submitted) or `"submitted"` |
| `title`, `prompt` | As created |
| `text` | The essay exactly as submitted, byte-for-byte; `null` if waiting |
| `word_count` | Whitespace-delimited token count; `null` if waiting |
| `created_at`, `started_at`, `submitted_at` | ISO 8601. `started_at` = first keystroke, reported by the page at submit. |
| `writing_duration_seconds` | `submitted_at − started_at`; informational only |

Unknown or expired ID → an MCP tool error with a clear message ("No essay
with that ID; it may have expired").

The tool description should tell Claude that if `status` is `"waiting"`, the
writer hasn't submitted yet, and it should say so rather than evaluate.

## 8. The essay page

### Layout

```
┌──────────────────────────────────────────────────────┐
│ Blue Book                                            │
│ <title>                                              │
│ <prompt, plain text, line breaks preserved>          │
│ ┌──────────────────────────────────────────────────┐ │
│ │ Before you start: this page turns off spell      │ │
│ │ check and autocorrect, but your device may still │ │
│ │ autocorrect. [how to turn it off ▸]              │ │
│ └──────────────────────────────────────────────────┘ │
│ ┌──────────────────────────────────────────────────┐ │
│ │                                                  │ │
│ │   (large plain textarea)                         │ │
│ │                                                  │ │
│ └──────────────────────────────────────────────────┘ │
│ 312 words                    Draft saved   [Submit]  │
└──────────────────────────────────────────────────────┘
```

Visual design details are **[builder]**. Constraints: calm, readable,
distraction-free, legible serif or sans body text at a comfortable size, and
works in light and dark mode.

### Aid suppression (the core requirement)

The writing area is a plain `<textarea>`, not `contenteditable` and not a
rich-text editor. Grammar extensions attach more readily to
`contenteditable`. **[design call]** It must carry:

```html
<textarea
  spellcheck="false"
  autocorrect="off"
  autocapitalize="off"
  autocomplete="off"
  writingsuggestions="false"
  data-gramm="false"
  data-gramm_editor="false"
  data-enable-grammarly="false"
  data-lt-active="false"
></textarea>
```

- `spellcheck` — red squiggles (all browsers).
- `autocorrect` / `autocapitalize` — Safari and iPadOS.
- `autocomplete` — browser autofill suggestions.
- `writingsuggestions` — Chrome's built-in inline writing suggestions.
- `data-gramm*`, `data-enable-grammarly` — Grammarly opt-out.
- `data-lt-active` — LanguageTool opt-out.

Also set `spellcheck="false"` on `<body>` and `<form>` as belt and braces.
Any other text inputs on the page get the same attributes.

**Aids the page cannot control.** These are covered by the "before you start"
note, which expands to short instructions:

- macOS system autocorrect (System Settings → Keyboard → Text Input →
  "Correct spelling automatically", "Capitalize words automatically").
- iPadOS keyboard autocorrect and predictive text.
- Browser extensions that ignore the opt-out attributes.

**Touch-only device warning.** If the device appears to have no fine pointer
(`(pointer: coarse)` with no `(any-pointer: fine)`), show a dismissible banner:
"Blue Book is meant for a computer with a keyboard. Your device's keyboard
may autocorrect." It is a warning only and never blocks. **[design call]**

### Behavior

- **Word count** shown live. It counts and does not judge, so it is not an
  aid. **[design call]**
- **Draft autosave to the browser's `localStorage`**, keyed by essay ID, on
  every change (debounced). On load, restore the draft. This covers the
  "lost essay" anti-goal. Drafts never go to the server; the server only ever
  holds the final submission. **[design call]**
- **First keystroke** records `started_at` locally; it is sent with the
  submission.
- **Submit** asks for confirmation ("Submit your essay? You won't be able to
  edit it after."), then POSTs. On success, clear the local draft and show the
  submitted view. On failure, keep the draft and show a retryable error.
- **One submission per essay.** After submit the essay is read-only.
  Resubmission is rejected with a clear message. Revisions mean Claude
  creates a new essay. **[design call]**
- **Submitted view:** "Submitted. Go back to your Claude chat and ask for a
  review." Show the submitted text read-only.
- **Paste is allowed.** **[owner: no anti-cheating]**
- Empty or whitespace-only submissions are rejected client- and server-side.

## 9. Data model and lifecycle

D1 table `essays`:

| Column | Type | Notes |
|---|---|---|
| `id` | TEXT PK | 128 bits of CSPRNG randomness, base32 lowercase (26 chars), URL-safe and readable |
| `title` | TEXT | |
| `prompt` | TEXT | |
| `text` | TEXT NULL | Set once on submit |
| `created_at` | TEXT | ISO 8601 UTC |
| `started_at` | TEXT NULL | Client-reported |
| `submitted_at` | TEXT NULL | Server time |
| `expires_at` | TEXT | `created_at` + 30 days |

- **Retention: 30 days from creation**, then deleted by a daily Cron Trigger.
  Expired-but-not-yet-deleted rows behave as not found. **[design call]**
- **Limits:** prompt ≤ 5,000 chars, title ≤ 200 chars, essay ≤ 100,000 chars
  (about 15k words). Enforced server-side. **[design call]**
- Store text exactly as received. No trimming, no normalization, no
  sanitizing on write. Escape on render.
- Submit is a single conditional `UPDATE … WHERE id = ? AND text IS NULL AND
  expires_at > now`, so double submits can't overwrite.

Schema changes go through numbered D1 migrations checked into the repo.

## 10. Security and abuse

Accepted risk: it's open. **[owner]** Mitigations that cost almost nothing:

- Unguessable 128-bit IDs. No enumeration or listing endpoints.
- Size limits (above).
- All user and agent text is HTML-escaped on render. The prompt is rendered
  as plain text, never as HTML or Markdown.
- Strict Content-Security-Policy (no third-party scripts; inline only via
  hashes or nonces, or serve the JS as a static asset).
- `X-Robots-Tag: noindex` and `<meta name="robots" content="noindex">` on
  essay pages. `Referrer-Policy: no-referrer`.
- No analytics, no third-party fonts or CDNs on the essay page.
- Rate limiting is **[builder]**: add Cloudflare's rate-limiting binding on
  `create_essay` and submit if it's simple, otherwise skip for v1.

## 10a. Deployment and environments

- **One production environment** on the owner's Cloudflare account, served
  at the default `*.workers.dev` hostname. No custom domain for v1.
  **[design call]**
- **Local development** uses `wrangler dev` with a local D1. There is no
  separate staging environment. **[design call]**
- **Deploys use Cloudflare Workers Builds** (Cloudflare's built-in Git
  integration), not GitHub Actions. **[owner]** The owner connects this repo
  to the Worker once in the Cloudflare dashboard. No Cloudflare token lives in
  GitHub, and agents never handle Cloudflare credentials.
  - **Production:** every push to `main` (i.e. every merged PR) builds and
    deploys automatically. Deploy command:
    `npx wrangler d1 migrations apply DB --remote && npx wrangler deploy`
    (the binding name `DB` is illustrative). **[owner: auto-deploy on merge]**
  - **No preview builds.** Builds for non-production branches are turned
    off. Agents check page changes locally with `wrangler dev` and the
    Playwright browser tests before merging. **[owner]**
  - **Migrations stay backward-compatible:** the deploy command applies
    migrations a moment before the new code goes live, so the code currently
    on `main` must keep working against the new schema (add columns and
    tables; don't rename or drop them in the same PR that stops using them).
    **[design call]**
- **Rollback:** `wrangler rollback` or the dashboard restores the previous
  version. D1 migrations are not rolled back automatically.
- **GitHub Actions runs checks only** (typecheck, lint, tests; §11). It never
  deploys. **[design call]**
- The connector URL (`https://<worker>.workers.dev/mcp`) is recorded in the
  README once it exists.

## 11. Project logistics (multi-agent working model)

Several agents will work on this repo, often in parallel and without shared
memory. These rules are the shared memory.

### Branches and pull requests **[owner]**

- **Never commit directly to `main`.** All work happens on a branch and lands
  through a pull request.
- **Agents may merge their own PRs** without human approval once the
  pre-submit checks pass.
- One topic per branch. Keep PRs small enough to review on their own.
  **[design call]**
- Before merging, bring the branch up to date with `main` so checks run
  against current code. **[design call]**
- A PR that changes `docs/design.md` must say so in its title (prefix
  `design:`) and summarize the change in the description. **[design call]**

### Pre-submit checks

- **Until CI exists:** a PR may merge when (a) its description says what
  changed and why, (b) any doc it touches is still internally consistent with
  the rest of this file, and (c) it merges cleanly with `main`. **[design call]**
- **Once code exists:** the first code PR adds a GitHub Actions workflow that
  runs typecheck, lint, and tests on every PR. From then on, that workflow
  passing is the merge gate. **[design call]**

### Decisions

- Decisions live in this file, marked [owner] / [design call] / [builder].
- When an implementer makes a [builder] call that other agents need to know
  about (a library choice, a file layout), record it in §12 in the same PR.
- Never silently change an [owner] decision. Ask the owner.

### Development rules

General development rules (workflow, code, testing, migrations, when to ask
the owner) live in [`AGENTS.md`](../AGENTS.md) at the repo root.
`CLAUDE.md` imports it so Claude Code loads it automatically.

## 12. Decision log

| Date | Decision | By |
|---|---|---|
| 2026-11-28 | Initial design (this document) approved | owner + design |
| 2026-11-28 | Hosting: Cloudflare Workers + D1 (owner has Cloudflare and Railway accounts; Railway is the fallback) | owner |
| 2026-11-28 | Auto-deploy to production on merge to `main` | owner |
| 2026-11-28 | Deploy via Cloudflare Workers Builds (per-branch previews); GitHub Actions for checks only | owner |
| 2026-11-28 | Preview builds dropped: production-only Workers Builds; agents verify page changes locally | owner |
| 2026-11-29 | Audience widened to the owner plus a few friends; `/` becomes a landing page with install instructions (see `docs/superpowers/specs/2026-11-29-landing-page-design.md`). Access stays wide open. | owner |
| 2026-11-28 | Language: idiomatic TypeScript. Go was considered (owner's preference) but is only reachable on Workers via WebAssembly or paid Containers; staying on Workers won. | owner |
| 2026-11-28 | Development rules adopted in `AGENTS.md` | owner + design |
| 2026-11-28 | MCP library: official `@modelcontextprotocol/sdk` with `WebStandardStreamableHTTPServerTransport`, stateless (fresh server per request), JSON responses. Chosen over Cloudflare's `agents` package to keep dependencies minimal. | builder |
| 2026-11-28 | Browser tests: Playwright (Chromium) in `e2e/`, run in CI. The page script is plain JS with `// @ts-check` and no build step. | builder |

## 13. Left to the builder

- MCP library (§6), subject to working as an authless claude.ai connector.
- Visual design of the page, within §8's constraints.
- Rate limiting (§10).
- Repo layout. Tooling is set in `AGENTS.md`. Record layout choices in §12.
- Exact wording of the "before you start" instructions and error messages.
