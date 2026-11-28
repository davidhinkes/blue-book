import type { APIRequestContext } from "@playwright/test";

/** Creates an essay through the MCP endpoint, exactly as Claude would, and returns its ID. */
export async function createEssay(
  request: APIRequestContext,
  prompt = "Describe a storm.",
): Promise<string> {
  const res = await request.post("/mcp", {
    headers: { accept: "application/json, text/event-stream" },
    data: {
      jsonrpc: "2.0",
      id: 1,
      method: "tools/call",
      params: { name: "create_essay", arguments: { prompt } },
    },
  });
  const body = await res.json();
  return body.result.structuredContent.essay_id;
}
