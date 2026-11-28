import { htmlResponse, layout } from "./html";
import { parseEssayId } from "./ids";
import { handleMcp } from "./mcp";
import { renderNotFoundPage, renderSubmittedPage, renderWritePage } from "./page";
import { deleteExpired, getEssay } from "./store";
import { handleSubmit } from "./submit";

export async function route(request: Request, env: Env, now: Date): Promise<Response> {
  const url = new URL(request.url);

  if (url.pathname === "/" && request.method === "GET") {
    return htmlResponse(
      layout(
        "Welcome",
        "<p>Blue Book is a distraction-free, aid-free essay page that Claude creates for you. Ask Claude for an essay prompt to get a link.</p>",
      ),
    );
  }

  if (url.pathname === "/mcp") return handleMcp(request, env, now);

  const pageMatch = /^\/e\/([^/]+)\/?$/.exec(url.pathname);
  if (pageMatch && request.method === "GET") {
    const id = parseEssayId(pageMatch[1] ?? "");
    const essay = id ? await getEssay(env.DB, id, now) : null;
    if (!essay) return htmlResponse(renderNotFoundPage(), 404);
    return htmlResponse(essay.text === null ? renderWritePage(essay) : renderSubmittedPage(essay));
  }

  const submitMatch = /^\/e\/([^/]+)\/submit\/?$/.exec(url.pathname);
  if (submitMatch) {
    return handleSubmit(request, env, parseEssayId(submitMatch[1] ?? ""), now);
  }

  return htmlResponse(layout("Not found", "<p>Not found.</p>"), 404);
}

export default {
  async fetch(request, env, _ctx): Promise<Response> {
    return route(request, env, new Date());
  },

  async scheduled(_controller, env, ctx): Promise<void> {
    ctx.waitUntil(deleteExpired(env.DB, new Date()));
  },
} satisfies ExportedHandler<Env>;
