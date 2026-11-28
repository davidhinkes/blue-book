import { validateText } from "./limits";
import { submitEssay } from "./store";

function json(body: unknown, status: number): Response {
  return Response.json(body, { status });
}

/** POST /e/:id/submit. `id` is an already-parsed essay ID, or null if the path was malformed. */
export async function handleSubmit(
  request: Request,
  env: Env,
  id: string | null,
  now: Date,
): Promise<Response> {
  if (request.method !== "POST") {
    return new Response("Method Not Allowed", { status: 405, headers: { Allow: "POST" } });
  }
  if (!id) return json({ error: "No essay here; it may have expired." }, 404);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json({ error: "The request was not valid JSON." }, 400);
  }
  const record = (typeof body === "object" && body !== null ? body : {}) as Record<string, unknown>;

  const valid = validateText(record.text);
  if (!valid.ok) return json({ error: valid.error }, 400);
  const startedAt = typeof record.started_at === "string" ? record.started_at : null;

  const result = await submitEssay(env.DB, id, valid.text, startedAt, now);
  switch (result.status) {
    case "ok":
      return json({ ok: true, submitted_at: result.essay.submittedAt }, 200);
    case "already_submitted":
      return json({ error: "This essay was already submitted." }, 409);
    case "not_found":
      return json({ error: "No essay here; it may have expired." }, 404);
  }
}
