import { exports } from "cloudflare:workers";

export interface ToolResult {
  isError?: boolean;
  // biome-ignore lint/suspicious/noExplicitAny: test helper reads arbitrary tool output
  structuredContent?: any;
  content: { type: string; text: string }[];
}

let nextId = 1;

async function rpc(method: string, params: object): Promise<unknown> {
  const res = await exports.default.fetch("https://x/mcp", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      accept: "application/json, text/event-stream",
    },
    body: JSON.stringify({ jsonrpc: "2.0", id: nextId++, method, params }),
  });
  const body = await res.json<{ result?: unknown; error?: { message: string } }>();
  if (body.error) throw new Error(`MCP error: ${body.error.message}`);
  return body.result;
}

export async function listTools(): Promise<{ name: string }[]> {
  const result = (await rpc("tools/list", {})) as { tools: { name: string }[] };
  return result.tools;
}

export async function callTool(name: string, args: object): Promise<ToolResult> {
  return (await rpc("tools/call", { name, arguments: args })) as ToolResult;
}
