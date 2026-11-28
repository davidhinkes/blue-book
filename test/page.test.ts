import { env, exports } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import { createEssay, submitEssay } from "../src/store";

const REQUIRED_ATTRS = {
  spellcheck: "false",
  autocorrect: "off",
  autocapitalize: "off",
  autocomplete: "off",
  writingsuggestions: "false",
  "data-gramm": "false",
  "data-gramm_editor": "false",
  "data-enable-grammarly": "false",
  "data-lt-active": "false",
};

const page = (path: string) => exports.default.fetch(`https://x${path}`);
const newEssay = (prompt = "Describe a storm.", title = "Storm", now = new Date()) =>
  createEssay(env.DB, { title, prompt }, now);

describe("essay page", () => {
  it("textarea carries every aid-suppression attribute (design §8; core promise)", async () => {
    const { id } = await newEssay();
    const html = await (await page(`/e/${id}`)).text();
    const tag = html.match(/<textarea\b[^>]*>/)?.[0] ?? "";
    for (const [k, v] of Object.entries(REQUIRED_ATTRS)) expect(tag).toContain(`${k}="${v}"`);
    expect(html).toMatch(/<body\b[^>]*spellcheck="false"/);
    expect(html).toMatch(/<form\b[^>]*spellcheck="false"/);
    expect(html).not.toContain("contenteditable");
  });

  it("exposes the DOM contract the page script relies on", async () => {
    const { id } = await newEssay();
    const html = await (await page(`/e/${id}`)).text();
    expect(html).toContain(`id="essay-form" data-essay-id="${id}"`);
    for (const el of [
      'id="essay-text"',
      'id="word-count"',
      'id="save-status"',
      'id="submit-btn"',
      'id="error"',
      'id="touch-warning"',
      'id="before-you-start"',
    ]) {
      expect(html).toContain(el);
    }
    expect(html).toContain('<script src="/essay.js" defer></script>');
  });

  it("prompt and title render escaped with line breaks preserved", async () => {
    const { id } = await newEssay("Line 1\n<script>x</script>", "<b>T</b>");
    const html = await (await page(`/e/${id}`)).text();
    expect(html).toContain("&lt;b&gt;T&lt;/b&gt;");
    expect(html).toContain("&lt;script&gt;x&lt;/script&gt;");
    expect(html).not.toContain("<script>x</script>");
    expect(html).toMatch(/Line 1\n&lt;script&gt;/);
  });

  it("unknown, malformed, and expired IDs render not-found with 404", async () => {
    const expired = await newEssay("P", "T", new Date(Date.now() - 31 * 86_400_000));
    for (const p of ["/e/aaaaaaaaaaaaaaaaaaaaaaaaaa", "/e/BAD!", `/e/${expired.id}`]) {
      const res = await page(p);
      expect(res.status).toBe(404);
      expect(await res.text()).toContain("expired");
    }
  });

  it("submitted essay renders read-only with escaped text and no textarea", async () => {
    const { id } = await newEssay();
    await submitEssay(env.DB, id, "<i>hi</i>\n", null, new Date());
    const html = await (await page(`/e/${id}`)).text();
    expect(html).toContain("Go back to your Claude chat");
    expect(html).toContain("&lt;i&gt;hi&lt;/i&gt;");
    expect(html).not.toMatch(/<textarea\b/);
  });

  it("essay page sends the security headers", async () => {
    const { id } = await newEssay();
    const res = await page(`/e/${id}`);
    expect(res.headers.get("x-robots-tag")).toBe("noindex");
    expect(res.headers.get("content-security-policy")).toContain("script-src 'self'");
  });
});
