import { expect, test } from "@playwright/test";

const CONNECTOR = "http://localhost:8787/mcp";

test("Add to Claude links to the prefilled connector dialog", async ({ page }) => {
  await page.goto("/");
  const href = await page.getByRole("link", { name: "Add to Claude" }).getAttribute("href");
  const url = new URL(href ?? "");
  expect(url.origin + url.pathname).toBe("https://claude.ai/customize/connectors");
  expect(url.searchParams.get("modal")).toBe("add-custom-connector");
  expect(url.searchParams.get("connectorName")).toBe("Blue Book");
  expect(url.searchParams.get("connectorUrl")).toBe(CONNECTOR);
});

test("copy button copies the connector URL", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/");
  await page.locator("details.manual summary").click();
  await page.locator("#copy-url").click();
  await expect(page.locator("#copy-status")).toHaveText("Copied");
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(CONNECTOR);
});

test("copy falls back to selecting the URL when the clipboard is unavailable", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText: () => Promise.reject(new Error("denied")) },
    });
  });
  await page.goto("/");
  await page.locator("details.manual summary").click();
  await page.locator("#copy-url").click();
  await expect(page.locator("#copy-status")).toHaveText("Press Ctrl/⌘+C to copy");
  const sel = await page.evaluate(() => {
    const i = document.getElementById("connector-url") as HTMLInputElement;
    return [i.selectionStart, i.selectionEnd];
  });
  expect(sel).toEqual([0, CONNECTOR.length]);
  expect(errors).toEqual([]);
});

test("no horizontal scroll at 600px", async ({ page }) => {
  await page.setViewportSize({ width: 600, height: 900 });
  await page.goto("/");
  await page.locator("details.manual summary").click();
  const fits = await page.evaluate(
    () => document.documentElement.scrollWidth <= document.documentElement.clientWidth,
  );
  expect(fits).toBe(true);
});

test("each how-it-works step stays on its own line next to its number", async ({ page }) => {
  await page.goto("/");
  const misplaced = await page.evaluate(() =>
    [...document.querySelectorAll(".steps li")].some((li) => {
      const children = [...li.children];
      return children.length !== 1;
    }),
  );
  expect(misplaced).toBe(false);
  const strong = await page.locator(".steps li strong").boundingBox();
  const step = await page.locator(".steps li").nth(2).boundingBox();
  // "Submit" must sit to the right of the number circle (2rem + gap), not under it.
  expect((strong?.x ?? 0) - (step?.x ?? 0)).toBeGreaterThan(30);
});

test("links use the site's accent color, not the browser default", async ({ page }) => {
  await page.goto("/nope");
  const color = await page
    .getByRole("link", { name: "Go to the Blue Book home page" })
    .evaluate((a) => getComputedStyle(a).color);
  expect(color).not.toBe("rgb(0, 0, 238)");
});
