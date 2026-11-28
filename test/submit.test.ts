import { env, exports } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import { createEssay, getEssay } from "../src/store";

const post = (id: string, body: unknown) =>
  exports.default.fetch(`https://x/e/${id}/submit`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });

const freshId = async (now = new Date()) =>
  (await createEssay(env.DB, { title: "T", prompt: "P" }, now)).id;

describe("POST /e/:id/submit", () => {
  it("accepts a submission and stores exact text", async () => {
    const id = await freshId();
    const text = "<b>Hi</b>\r\n\r\n  🎉 ";
    const res = await post(id, { text, started_at: null });
    expect(res.status).toBe(200);
    const body = await res.json<{ ok: boolean; submitted_at: string }>();
    expect(body.ok).toBe(true);
    expect(typeof body.submitted_at).toBe("string");
    expect((await getEssay(env.DB, id, new Date()))?.text).toBe(text);
  });

  it("second submit is 409 and does not overwrite", async () => {
    const id = await freshId();
    await post(id, { text: "first", started_at: null });
    const res = await post(id, { text: "second", started_at: null });
    expect(res.status).toBe(409);
    expect(await res.json()).toEqual({ error: "This essay was already submitted." });
    expect((await getEssay(env.DB, id, new Date()))?.text).toBe("first");
  });

  it.each([
    ["empty text", { text: "" }],
    ["whitespace-only text", { text: "   \n" }],
    ["text over 100000 chars", { text: "x".repeat(100_001) }],
    ["missing text", {}],
    ["invalid JSON", "not json"],
  ])("rejects %s with 400", async (_label, body) => {
    const id = await freshId();
    const res = await post(id, body);
    expect(res.status).toBe(400);
    expect(typeof (await res.json<{ error: string }>()).error).toBe("string");
  });

  it("404 for missing, malformed, and expired", async () => {
    const expired = await freshId(new Date(Date.now() - 31 * 86_400_000));
    expect((await post("a".repeat(26), { text: "x" })).status).toBe(404);
    expect((await post("BAD", { text: "x" })).status).toBe(404);
    expect((await post(expired, { text: "x" })).status).toBe(404);
  });

  it("GET on submit path is 405", async () => {
    const id = await freshId();
    expect((await exports.default.fetch(`https://x/e/${id}/submit`)).status).toBe(405);
  });

  it("non-string started_at is treated as null", async () => {
    const id = await freshId();
    expect((await post(id, { text: "x", started_at: 12 })).status).toBe(200);
    expect((await getEssay(env.DB, id, new Date()))?.startedAt).toBeNull();
  });
});
