import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import {
  createEssay,
  deleteExpired,
  getEssay,
  submitEssay,
} from "../src/store";

const t0 = new Date("2026-01-01T00:00:00.000Z");
const later = (days: number) => new Date(t0.getTime() + days * 86_400_000);

describe("store", () => {
  it("create then get round-trips; expires 30 days later", async () => {
    const e = await createEssay(env.DB, { title: "T", prompt: "P\nQ" }, t0);
    expect(e.expiresAt).toBe("2026-01-31T00:00:00.000Z");
    expect(await getEssay(env.DB, e.id, t0)).toEqual(e);
    expect(e.text).toBeNull();
  });

  it("expired essay is null before cleanup", async () => {
    const e = await createEssay(env.DB, { title: "T", prompt: "P" }, t0);
    expect(await getEssay(env.DB, e.id, later(30))).toBeNull();
  });

  it("submit stores exact text once; second submit is rejected", async () => {
    const e = await createEssay(env.DB, { title: "T", prompt: "P" }, t0);
    const text = "\n<script>alert(1)</script> &amp; 🎉\r\n  ";
    const r1 = await submitEssay(
      env.DB,
      e.id,
      text,
      "2026-01-01T00:01:00.000Z",
      later(0.01),
    );
    expect(r1.status).toBe("ok");
    const r2 = await submitEssay(env.DB, e.id, "other", null, later(0.02));
    expect(r2.status).toBe("already_submitted");
    const got = await getEssay(env.DB, e.id, later(0.03));
    expect(got?.text).toBe(text);
    expect(got?.startedAt).toBe("2026-01-01T00:01:00.000Z");
  });

  it("submit to missing or expired essay is not_found", async () => {
    expect(
      (await submitEssay(env.DB, "a".repeat(26), "x", null, t0)).status,
    ).toBe("not_found");
    const e = await createEssay(env.DB, { title: "T", prompt: "P" }, t0);
    expect((await submitEssay(env.DB, e.id, "x", null, later(31))).status).toBe(
      "not_found",
    );
  });

  it("startedAt outside [createdAt, now] is stored as null", async () => {
    const e = await createEssay(env.DB, { title: "T", prompt: "P" }, t0);
    await submitEssay(env.DB, e.id, "x", "2025-12-31T00:00:00.000Z", later(1));
    expect((await getEssay(env.DB, e.id, later(1)))?.startedAt).toBeNull();
  });

  it("deleteExpired removes only expired rows", async () => {
    const a = await createEssay(env.DB, { title: "T", prompt: "P" }, t0);
    const b = await createEssay(env.DB, { title: "T", prompt: "P" }, later(10));
    expect(await deleteExpired(env.DB, later(31))).toBeGreaterThanOrEqual(1);
    expect(await getEssay(env.DB, a.id, t0)).toBeNull();
    expect(await getEssay(env.DB, b.id, later(31))).not.toBeNull();
  });
});
