import { expect, test } from "@playwright/test";
import { createEssay } from "./helpers";

test("aid attributes are live on the DOM", async ({ page, request }) => {
  const id = await createEssay(request);
  await page.goto(`/e/${id}`);
  const spellcheck = await page
    .locator("#essay-text")
    .evaluate((el) => (el as HTMLTextAreaElement).spellcheck);
  expect(spellcheck).toBe(false);
  await expect(page.locator("#essay-text")).toHaveAttribute("autocorrect", "off");
});

test("word count updates and draft survives reload", async ({ page, request }) => {
  const id = await createEssay(request);
  await page.goto(`/e/${id}`);
  await page.locator("#essay-text").fill("one two  three");
  await expect(page.locator("#word-count")).toHaveText("3 words");
  await expect(page.locator("#save-status")).toHaveText("Draft saved");
  await page.reload();
  await expect(page.locator("#essay-text")).toHaveValue("one two  three");
  await expect(page.locator("#word-count")).toHaveText("3 words");
});

test("singular word count", async ({ page, request }) => {
  const id = await createEssay(request);
  await page.goto(`/e/${id}`);
  await page.locator("#essay-text").fill("one");
  await expect(page.locator("#word-count")).toHaveText("1 word");
});

test("submit shows submitted view and clears draft", async ({ page, request }) => {
  const id = await createEssay(request);
  page.on("dialog", (d) => d.accept());
  await page.goto(`/e/${id}`);
  await page.locator("#essay-text").fill("My essay.");
  await page.locator("#submit-btn").click();
  await expect(page.getByText("Go back to your Claude chat")).toBeVisible();
  const draft = await page.evaluate((k) => localStorage.getItem(k), `bluebook:draft:${id}`);
  expect(draft).toBeNull();
});

test("failed submit keeps draft and shows error", async ({ page, request }) => {
  const id = await createEssay(request);
  page.on("dialog", (d) => d.accept());
  await page.route(`**/e/${id}/submit`, (r) => r.fulfill({ status: 500, body: "{}" }));
  await page.goto(`/e/${id}`);
  await page.locator("#essay-text").fill("Keep me.");
  await page.locator("#submit-btn").click();
  await expect(page.locator("#error")).toBeVisible();
  await expect(page.locator("#submit-btn")).toBeEnabled();
  await page.reload();
  await expect(page.locator("#essay-text")).toHaveValue("Keep me.");
});

test("empty essay is not submitted", async ({ page, request }) => {
  const id = await createEssay(request);
  let posted = false;
  page.on("request", (r) => {
    if (r.url().endsWith("/submit")) posted = true;
  });
  await page.goto(`/e/${id}`);
  await page.locator("#essay-text").fill("   ");
  await page.locator("#submit-btn").click();
  await expect(page.locator("#error")).toBeVisible();
  expect(posted).toBe(false);
});

test("cancelling the confirm does not submit", async ({ page, request }) => {
  const id = await createEssay(request);
  page.on("dialog", (d) => d.dismiss());
  await page.goto(`/e/${id}`);
  await page.locator("#essay-text").fill("Not yet.");
  await page.locator("#submit-btn").click();
  await expect(page.locator("#essay-text")).toBeVisible();
  await expect(page.locator("#essay-text")).toHaveValue("Not yet.");
});

test("touch-only device sees the warning", async ({ page, request }) => {
  const id = await createEssay(request);
  await page.addInitScript(() => {
    const real = window.matchMedia.bind(window);
    window.matchMedia = (q: string) => {
      const base = real(q);
      if (q === "(pointer: coarse)") return { ...base, media: q, matches: true };
      if (q === "(any-pointer: fine)") return { ...base, media: q, matches: false };
      return base;
    };
  });
  await page.goto(`/e/${id}`);
  await expect(page.locator("#touch-warning")).toBeVisible();
});

test("desktop does not see the touch warning", async ({ page, request }) => {
  const id = await createEssay(request);
  await page.goto(`/e/${id}`);
  await expect(page.locator("#touch-warning")).toBeHidden();
});

test("typing is saved when leaving the page before the autosave delay", async ({
  page,
  request,
}) => {
  const id = await createEssay(request);
  await page.goto(`/e/${id}`);
  await page.locator("#essay-text").fill("Last words");
  await page.goto("about:blank");
  await page.goto(`/e/${id}`);
  await expect(page.locator("#essay-text")).toHaveValue("Last words");
});
