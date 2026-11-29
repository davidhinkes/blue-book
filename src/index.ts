import { htmlResponse } from "./html";
import { parseEssayId } from "./ids";
import { handleMcp } from "./mcp";
import {
  renderLandingPage,
  renderNotFoundPage,
  renderPageNotFound,
  renderSubmittedPage,
  renderWritePage,
} from "./page";
import { deleteExpired, getEssay } from "./store";
import { handleSubmit } from "./submit";

export async function route(request: Request, env: Env, now: Date): Promise<Response> {
  const url = new URL(request.url);

  if (url.pathname === "/" && request.method === "GET") {
    return htmlResponse(renderLandingPage(url.origin));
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

  return htmlResponse(renderPageNotFound(), 404);
}

export default {
  async fetch(request, env, _ctx): Promise<Response> {
    return route(request, env, new Date());
  },

  async scheduled(_controller, env, ctx): Promise<void> {
    ctx.waitUntil(deleteExpired(env.DB, new Date()));
  },
} satisfies ExportedHandler<Env>;
