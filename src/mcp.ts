import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { z } from "zod";
import { parseEssayId } from "./ids";
import { countWords, validateCreate } from "./limits";
import { createEssay, type Essay, getEssay } from "./store";

const NOT_FOUND = "No essay with that ID; it may have expired.";

function ok(data: Record<string, unknown>): CallToolResult {
  return { content: [{ type: "text", text: JSON.stringify(data) }], structuredContent: data };
}

function fail(message: string): CallToolResult {
  return { isError: true, content: [{ type: "text", text: message }] };
}

function essayView(essay: Essay): Record<string, unknown> {
  const submitted = essay.text !== null;
  const duration =
    submitted && essay.startedAt && essay.submittedAt
      ? Math.round((Date.parse(essay.submittedAt) - Date.parse(essay.startedAt)) / 1000)
      : null;
  return {
    status: submitted ? "submitted" : "waiting",
    title: essay.title,
    prompt: essay.prompt,
    text: essay.text,
    word_count: essay.text === null ? null : countWords(essay.text),
    created_at: essay.createdAt,
    started_at: essay.startedAt,
    submitted_at: essay.submittedAt,
    writing_duration_seconds: duration,
  };
}

function buildServer(env: Env, origin: string, now: Date): McpServer {
  const server = new McpServer({ name: "blue-book", version: "1.0.0" });

  server.registerTool(
    "create_essay",
    {
      title: "Create essay page",
      description:
        "Create an aid-free essay page for the user to write on. Give the user the returned url. Keep essay_id in the conversation; call get_essay with it when the user says they are done.",
      inputSchema: {
        prompt: z.string().describe("The essay prompt shown to the writer (plain text)."),
        title: z.string().optional().describe("Short heading for the page. Defaults to 'Essay'."),
      },
    },
    async ({ prompt, title }) => {
      const valid = validateCreate({ prompt, title });
      if (!valid.ok) return fail(valid.error);
      const essay = await createEssay(env.DB, { prompt: valid.prompt, title: valid.title }, now);
      return ok({
        essay_id: essay.id,
        url: `${origin}/e/${essay.id}`,
        expires_at: essay.expiresAt,
      });
    },
  );

  server.registerTool(
    "get_essay",
    {
      title: "Get essay",
      description:
        'Fetch an essay the user wrote. If status is "waiting", the user has not submitted yet; tell them so instead of evaluating.',
      inputSchema: {
        essay_id: z.string().describe("The essay_id from create_essay, or the essay's full URL."),
      },
    },
    async ({ essay_id }) => {
      const id = parseEssayId(essay_id);
      const essay = id ? await getEssay(env.DB, id, now) : null;
      return essay ? ok(essayView(essay)) : fail(NOT_FOUND);
    },
  );

  return server;
}

/** Stateless MCP over Streamable HTTP: a fresh server and transport per request. */
export async function handleMcp(request: Request, env: Env, now: Date): Promise<Response> {
  // Stateless: there is no server-to-client stream (GET) or session to end (DELETE).
  if (request.method !== "POST") {
    return new Response("Method Not Allowed", { status: 405, headers: { Allow: "POST" } });
  }
  const server = buildServer(env, new URL(request.url).origin, now);
  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  });
  await server.connect(transport);
  return transport.handleRequest(request);
}
