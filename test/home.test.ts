import { exports } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import { escapeHtml } from "../src/html";

const get = (path: string) => exports.default.fetch(`https://x${path}`);

describe("landing page", () => {
  it("keeps the security headers", async () => {
    const res = await get("/");
    expect(res.status).toBe(200);
    expect(res.headers.get("x-robots-tag")).toBe("noindex");
    expect(res.headers.get("content-security-policy")).toContain("default-src 'none'");
    expect(res.headers.get("referrer-policy")).toBe("no-referrer");
  });

  it("shows the connector URL and install link for the serving origin", async () => {
    const html = await (await get("/")).text();
    expect(html).toContain('value="https://x/mcp"');
    expect(html).toContain(
      'href="https://claude.ai/customize/connectors?modal=add-custom-connector&amp;connectorName=Blue%20Book&amp;connectorUrl=https%3A%2F%2Fx%2Fmcp"',
    );
    expect(html).toContain(">Add to Claude<");
    expect(html).toContain('rel="noopener noreferrer"');
  });

  it("explains how to use it, with a manual fallback", async () => {
    const html = await (await get("/")).text();
    expect(html).toContain("Write without a safety net.");
    expect(html).toContain("Button not working? Add it by hand");
    expect(html).toContain("Add custom connector");
    expect(html).toContain("I want to practice essay writing.");
    expect(html).toContain("No Blue Book account needed — just your Claude account.");
    expect(html).toContain("Essays are deleted after 30 days.");
    expect(html).toContain("Anyone with an essay's link can read it");
    expect(html).toContain('<script src="/home.js" defer></script>');
  });

  it("follows the serving host", async () => {
    const html = await (await exports.default.fetch("http://localhost:8787/")).text();
    expect(html).toContain('value="http://localhost:8787/mcp"');
  });
});

describe("sample review", () => {
  it("shows a labeled example of an essay and Claude's review, between how-it-works and setup", async () => {
    const html = await (await get("/")).text();
    expect(html).toContain("What a review looks like");
    expect(html).toContain("You wrote");
    expect(html).toContain("Claude's review");
    expect(html).toContain("recieve");
    expect(html).toContain("Example");
    const howItWorks = html.indexOf("How it works");
    const example = html.indexOf("What a review looks like");
    const setup = html.indexOf("Add Blue Book to Claude");
    expect(howItWorks).toBeLessThan(example);
    expect(example).toBeLessThan(setup);
  });
});

describe("fallbacks link home", () => {
  it("unknown path is 404 with a link home", async () => {
    const res = await get("/nope");
    expect(res.status).toBe(404);
    expect(await res.text()).toContain('href="/"');
  });

  it("missing essay page links home", async () => {
    const res = await get("/e/aaaaaaaaaaaaaaaaaaaaaaaaaa");
    expect(res.status).toBe(404);
    expect(await res.text()).toContain('href="/"');
  });
});

describe("escapeHtml", () => {
  it("escapes all five characters", () => {
    expect(escapeHtml(`<a href="x">'&'</a>`)).toBe(
      "&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;",
    );
  });
});
