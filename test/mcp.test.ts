import { exports } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import { callTool, listTools } from "./mcp-helpers";

describe("MCP tools", () => {
  it("tools/list exposes exactly create_essay and get_essay", async () => {
    const names = (await listTools()).map((t) => t.name).sort();
    expect(names).toEqual(["create_essay", "get_essay"]);
  });

  it("create_essay returns id, url on request origin, and expiry", async () => {
    const r = await callTool("create_essay", { prompt: "Describe a storm.", title: "Storm" });
    expect(r.isError).toBeFalsy();
    expect(r.structuredContent.essay_id).toMatch(/^[a-z2-7]{26}$/);
    expect(r.structuredContent.url).toBe(`https://x/e/${r.structuredContent.essay_id}`);
    expect(Date.parse(r.structuredContent.expires_at)).toBeGreaterThan(Date.now());
    expect(JSON.parse(r.content[0]?.text ?? "{}")).toEqual(r.structuredContent);
  });

  it("create_essay rejects empty and oversized prompts", async () => {
    expect((await callTool("create_essay", { prompt: "" })).isError).toBe(true);
    expect((await callTool("create_essay", { prompt: "x".repeat(5001) })).isError).toBe(true);
  });

  it("get_essay before submit is waiting with null text", async () => {
    const { essay_id } = (await callTool("create_essay", { prompt: "P" })).structuredContent;
    const g = (await callTool("get_essay", { essay_id })).structuredContent;
    expect(g).toMatchObject({
      status: "waiting",
      text: null,
      word_count: null,
      writing_duration_seconds: null,
      submitted_at: null,
      prompt: "P",
      title: "Essay",
    });
  });

  it("get_essay after submit returns exact text, word count, duration; accepts full URL", async () => {
    const { essay_id, url } = (await callTool("create_essay", { prompt: "P" })).structuredContent;
    const text = "<p>One two</p>\r\nthree 🎉\n";
    const startedAt = new Date().toISOString(); // must not precede created_at
    await exports.default.fetch(`${url}/submit`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ text, started_at: startedAt }),
    });
    const g = (await callTool("get_essay", { essay_id: `${url.toUpperCase()}/?ref=chat` }))
      .structuredContent;
    expect(g.status).toBe("submitted");
    expect(g.text).toBe(text);
    expect(g.word_count).toBe(4);
    expect(g.started_at).toBe(startedAt);
    expect(g.writing_duration_seconds).toBeTypeOf("number");
    expect(g.writing_duration_seconds).toBeGreaterThanOrEqual(0);
    expect(essay_id).toMatch(/^[a-z2-7]{26}$/);
  });

  it("get_essay on unknown or expired id is a tool error", async () => {
    const r = await callTool("get_essay", { essay_id: "a".repeat(26) });
    expect(r.isError).toBe(true);
    expect(r.content[0]?.text).toContain("may have expired");
  });
});

describe("MCP transport", () => {
  const mcp = (init: RequestInit) => exports.default.fetch("https://x/mcp", init);
  const headers = {
    "content-type": "application/json",
    accept: "application/json, text/event-stream",
  };

  it("initialize handshake returns server info", async () => {
    const res = await mcp({
      method: "POST",
      headers,
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "initialize",
        params: {
          protocolVersion: "2025-06-18",
          capabilities: {},
          clientInfo: { name: "test", version: "0" },
        },
      }),
    });
    expect(res.status).toBe(200);
    const body = await res.json<{ result: { serverInfo: { name: string } } }>();
    expect(body.result.serverInfo.name).toBe("blue-book");
  });

  it("notifications/initialized is accepted with 202", async () => {
    const res = await mcp({
      method: "POST",
      headers,
      body: JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" }),
    });
    expect(res.status).toBe(202);
  });

  it.each(["GET", "DELETE"])("%s is 405 (stateless server has no stream or session)", async (m) => {
    const res = await mcp({ method: m, headers: { accept: "text/event-stream" } });
    expect(res.status).toBe(405);
    expect(res.headers.get("allow")).toBe("POST");
  });
});
