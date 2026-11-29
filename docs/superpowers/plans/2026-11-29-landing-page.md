# Landing Page Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn `/` into a polished landing page that explains Blue Book and gets a friend connected in Claude with simple instructions.

**Architecture:** Server-rendered HTML from `src/page.ts`, the same pattern as the essay page. The connector URL is the request origin plus `/mcp`. A small static `public/home.js` handles the copy button, and new styles go in `public/essay.css`.

**Tech Stack:** TypeScript Worker, Vitest (`@cloudflare/vitest-plugin`), Playwright, Biome.

**Spec:** [`docs/superpowers/specs/2026-11-29-landing-page-design.md`](../specs/2026-11-29-landing-page-design.md), extending [`docs/design.md`](../../design.md). Working rules: [`AGENTS.md`](../../../AGENTS.md).

## Global Constraints

- No inline scripts or styles. The CSP stays as it is (`script-src 'self'; style-src 'self'`).
- All text is escaped. The origin is escaped too, even though it comes from the request URL.
- The connector URL shown is `${new URL(request.url).origin}/mcp`, never hardcoded.
- The install button is labeled "Add to Claude". Its href is `https://claude.ai/customize/connectors?modal=add-custom-connector&connectorName=Blue%20Book&connectorUrl=${encodeURIComponent(origin + "/mcp")}`, HTML-escaped in the attribute (`&` → `&amp;`). It opens in a new tab with `rel="noopener noreferrer"`.
- The hint under the button reads "Opens Claude with Blue Book filled in. Sign in if asked, check the details, and confirm."
- The manual fallback is a `<details class="manual">` with the summary "Button not working? Add it by hand". It contains the URL input, Copy, and the manual-steps text.
- Exact copy for the manual steps: "In Claude, open **Customize → Connectors**, choose **Add custom connector**, name it Blue Book, paste the URL above, and leave authentication empty." Exact first message to try: "I want to practice essay writing."
- The good-to-know section includes, verbatim, "Essays are deleted after 30 days." and "Anyone with an essay's link can read it, so only share links you mean to."
- Light and dark mode must both read well, using the existing CSS variables.

## Review Focus

1. **Page served on another host** (localhost, a custom domain later): the shown URL must follow the host. Test: render with `https://x` and assert `https://x/mcp`.
2. **Copy without clipboard permission or JavaScript:** the URL stays visible and selectable, it's an `<input readonly>`, and a failed copy selects the text instead of throwing. Test: e2e stubs `navigator.clipboard.writeText` to reject, and asserts the input is selected and no page error occurs.
3. **Mistyped path or expired essay link:** the user can still find their way home. Test: the 404 and not-found pages contain `href="/"`.
4. **Narrow window** (a small laptop or tablet): no horizontal scroll. Test: an e2e test at 600 px width asserts `scrollWidth <= clientWidth`.
5. **Dark mode** contrast on the new elements (button, code box). Checked by hand, from screenshots in both schemes.

---

### Task 1: Landing page

PR title: `feat: landing page with Claude setup instructions`

**Files:**
- Modify: `src/page.ts` (add `renderLandingPage`; add a home link to `renderNotFoundPage`)
- Modify: `src/index.ts` (`/` uses `renderLandingPage`; the generic 404 uses a page with a home link)
- Create: `public/home.js`
- Modify: `public/essay.css` (landing styles)
- Test: `test/home.test.ts` (replaces the old home test), `e2e/landing.spec.ts`

**Interfaces:**
- Produces: `renderLandingPage(origin: string): string` in `src/page.ts`.
- The DOM contract for `home.js`:
  - `<input id="connector-url" readonly value="{origin}/mcp">`
  - `<button id="copy-url" type="button">Copy</button>`
  - `<span id="copy-status" aria-live="polite">`
  - The script loads with `<script src="/home.js" defer></script>`.

- [ ] **Step 1: Write the failing tests** in `test/home.test.ts`:

```ts
it("landing page shows connector URL for the serving origin", async () => {
  const html = await (await exports.default.fetch("https://x/")).text();
  expect(html).toContain('value="https://x/mcp"');
  expect(html).toContain('href="https://claude.ai/customize/connectors?modal=add-custom-connector&amp;connectorName=Blue%20Book&amp;connectorUrl=https%3A%2F%2Fx%2Fmcp"');
  expect(html).toContain(">Add to Claude<");
  expect(html).toContain("Button not working? Add it by hand");
  expect(html).toContain("Add custom connector");
  expect(html).toContain("I want to practice essay writing.");
  expect(html).toContain("Essays are deleted after 30 days.");
  expect(html).toContain("Anyone with an essay's link can read it");
  expect(html).toContain('<script src="/home.js" defer></script>');
});
it("landing page keeps security headers", async () => { /* x-robots-tag noindex, CSP default-src 'none' */ });
it("unknown path 404 links home", async () => {
  const res = await exports.default.fetch("https://x/nope");
  expect(res.status).toBe(404);
  expect(await res.text()).toContain('href="/"');
});
it("expired/missing essay page links home", async () => { /* /e/aaaaaaaaaaaaaaaaaaaaaaaaaa → 404 with href="/" */ });
```

Keep the existing `escapeHtml` test.

- [ ] **Step 2: Run them.** Run `npm test`. Expected: the new assertions FAIL.
- [ ] **Step 3: Implement `renderLandingPage`, the route changes and the home links.** Sections, in order:
  1. Hero: the headline "Write without a safety net.", plus the tagline "Practice essay writing with Claude — no spell check, no autocorrect, no help. Then let Claude review exactly what you wrote." Match the approved mockup: `.hero`, `.steps` with numbered circles, `.card`, `.button-link.button-big`, `.manual`, `.url-row`, `.hint`, `.facts`
  2. "How it works": three numbered steps.
  3. "Add Blue Book to Claude": the Add to Claude button with its hint, the first message to try, and the collapsed manual fallback (URL input with Copy, plus the manual steps).
  4. "Good to know": the list from the spec.

  Copy:
  - The 404 and not-found pages get "Go to the Blue Book home page", linking to `/`.
  - The `<title>` is "Blue Book".
  - The page keeps every security header, `noindex` included. There's no reason to invite search traffic for a private test.
- [ ] **Step 4: Run them.** Run `npm test && npm run check && npm run typecheck`. Expected: all pass.
- [ ] **Step 5: Write the failing browser tests** in `e2e/landing.spec.ts`:

```ts
test("copy button copies the connector URL", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/");
  await page.locator("details.manual summary").click();
  await page.locator("#copy-url").click();
  await expect(page.locator("#copy-status")).toHaveText("Copied");
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe("http://localhost:8787/mcp");
});
test("copy falls back to selecting the URL when the clipboard is unavailable", async ({ page }) => {
  const errors: string[] = []; page.on("pageerror", (e) => errors.push(e.message));
  await page.addInitScript(() => { Object.defineProperty(navigator, "clipboard", { value: { writeText: () => Promise.reject(new Error("denied")) } }); });
  await page.goto("/");
  await page.locator("details.manual summary").click();
  await page.locator("#copy-url").click();
  await expect(page.locator("#copy-status")).toHaveText("Press Ctrl/⌘+C to copy");
  expect(await page.evaluate(() => { const i = document.getElementById("connector-url") as HTMLInputElement; return [i.selectionStart, i.selectionEnd, i.value.length]; }))
    .toEqual([0, "http://localhost:8787/mcp".length, "http://localhost:8787/mcp".length]);
  expect(errors).toEqual([]);
});
test("no horizontal scroll at 600px", async ({ page }) => {
  await page.setViewportSize({ width: 600, height: 900 });
  await page.goto("/");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
});
```

- [ ] **Step 6: Run them.** Run `npm run e2e`. Expected: the copy tests FAIL, because `home.js` is missing.
- [ ] **Step 7: Implement `public/home.js`** (`// @ts-check`, plain JavaScript). On click it tries `navigator.clipboard.writeText(input.value)`, then sets `#copy-status` to "Copied". On failure or no clipboard, it calls `input.select()` and shows "Press Ctrl/⌘+C to copy". Add the landing styles to `essay.css`: a hero, numbered steps, a URL row with the input and button, and a primary button styled as a link. It must work in light and dark mode and wrap on narrow screens.
- [ ] **Step 8: Run everything.** Run `npm test && npm run e2e && npm run check && npm run typecheck`. Expected: all pass.
- [ ] **Step 9: Check it by eye.** Run `npm run dev` and take Playwright screenshots of `/` in light and dark mode at 1100 px and 600 px. Look at them and fix anything that looks off. Note this in the PR.
- [ ] **Step 10: Commit, PR, merge** per AGENTS.md, once the `checks` job is green.
