import { htmlResponse, layout } from "./html";
import { deleteExpired } from "./store";

export async function route(
  request: Request,
  _env: Env,
  _now: Date,
): Promise<Response> {
  const url = new URL(request.url);

  if (url.pathname === "/" && request.method === "GET") {
    return htmlResponse(
      layout(
        "Welcome",
        "<p>Blue Book is a distraction-free, aid-free essay page that Claude creates for you. Ask Claude for an essay prompt to get a link.</p>",
      ),
    );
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
