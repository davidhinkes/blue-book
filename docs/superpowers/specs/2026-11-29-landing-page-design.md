# Landing page — short design

Status: approved by owner, 2026-11-29. Extends [`docs/design.md`](../../design.md).

## Intent

The owner wants to share Blue Book with a couple of friends to try. Anyone who
opens the site's root (`/`), rather than an essay link, should get a page that
looks nice, explains Blue Book in a few lines, and gets them set up in Claude
with very simple instructions. **[owner]**

## Goals

- `/` is a polished landing page in the existing visual style (calm, readable,
  light and dark mode).
- It explains Blue Book in plain words: essay practice with Claude, with no
  spell check or autocorrect.
- It shows the three-step flow: ask Claude for a prompt, then write on the
  aid-free page, then ask Claude to review.
- It gets a friend connected:
  - a button that opens Claude's connector settings;
  - the connector URL with a **Copy** button;
  - the manual steps (Customize → Connectors → Add custom connector → paste
    URL, no authentication);
  - a first message to try.
- A short "good to know" section:
  - use a computer with a keyboard, and turn off the device's own autocorrect;
  - no account is needed;
  - essays are deleted after 30 days;
  - anyone with an essay link can read that essay.

## Non-goals

Sign-up, accounts, analytics, an essay list, marketing copy, a separate site.

## Anti-goals

- A connector URL that's wrong on the page. It must match the origin actually
  serving the page.
- Instructions that a non-technical friend can't follow without asking the
  owner.

## Approaches

| Approach | Verdict |
|---|---|
| Expand the server-rendered `/` route in the existing Worker (`src/page.ts` pattern), with the connector URL derived from the request origin | **Chosen.** Consistent with the essay page, and correct on any host. |
| Static `public/index.html` served by assets | Rejected. It has to hardcode the URL or compute it in JavaScript. |
| Separate marketing site | Rejected. A second deploy for a three-person audience. |

## Decisions

- **Install button:** links to Claude's connector settings
  (`https://claude.ai/settings/connectors`). A pre-filled "add connector" deep
  link was reported by a third party but not confirmed in Anthropic's docs. If
  the owner confirms one, swapping the button's href is a one-line follow-up.
  **[design call]**
- **Copy button:** `public/home.js`, a plain script. The CSP forbids inline
  scripts. Without JavaScript, the URL is still visible and selectable.
  **[design call]**
- **Unknown paths:** the generic 404 page links back to `/`. Missing or expired
  essays keep their own not-found page, which also links home. **[design call]**
- **Audience:** the owner plus a few friends. The design's "wide open, no login"
  decision stands. **[owner]**

## Verification

- Unit tests check that:
  - `/` returns 200 with the security headers;
  - the connector URL equals the request origin plus `/mcp`;
  - the manual steps and the privacy note are present;
  - 404 pages link to `/`.
- A Playwright test checks that the copy button puts the URL on the clipboard.
- The page is checked locally in a real browser in light and dark mode.
