import { newEssayId } from "./ids";
import { RETENTION_DAYS } from "./limits";

export interface Essay {
  id: string;
  title: string;
  prompt: string;
  text: string | null;
  createdAt: string;
  startedAt: string | null;
  submittedAt: string | null;
  expiresAt: string;
}

export type SubmitResult =
  | { status: "ok"; essay: Essay }
  | { status: "not_found" }
  | { status: "already_submitted" };

interface EssayRow {
  id: string;
  title: string;
  prompt: string;
  text: string | null;
  created_at: string;
  started_at: string | null;
  submitted_at: string | null;
  expires_at: string;
}

const DAY_MS = 86_400_000;

function fromRow(row: EssayRow): Essay {
  return {
    id: row.id,
    title: row.title,
    prompt: row.prompt,
    text: row.text,
    createdAt: row.created_at,
    startedAt: row.started_at,
    submittedAt: row.submitted_at,
    expiresAt: row.expires_at,
  };
}

async function readRow(db: D1Database, id: string): Promise<EssayRow | null> {
  return db
    .prepare("SELECT * FROM essays WHERE id = ?")
    .bind(id)
    .first<EssayRow>();
}

export async function createEssay(
  db: D1Database,
  input: { title: string; prompt: string },
  now: Date,
): Promise<Essay> {
  const essay: Essay = {
    id: newEssayId(),
    title: input.title,
    prompt: input.prompt,
    text: null,
    createdAt: now.toISOString(),
    startedAt: null,
    submittedAt: null,
    expiresAt: new Date(now.getTime() + RETENTION_DAYS * DAY_MS).toISOString(),
  };
  await db
    .prepare(
      "INSERT INTO essays (id, title, prompt, created_at, expires_at) VALUES (?, ?, ?, ?, ?)",
    )
    .bind(essay.id, essay.title, essay.prompt, essay.createdAt, essay.expiresAt)
    .run();
  return essay;
}

/** Returns null when the essay is missing or expired. */
export async function getEssay(
  db: D1Database,
  id: string,
  now: Date,
): Promise<Essay | null> {
  const row = await readRow(db, id);
  if (!row || row.expires_at <= now.toISOString()) return null;
  return fromRow(row);
}

function validStartedAt(
  startedAt: string | null,
  createdAt: string,
  now: Date,
): string | null {
  if (startedAt === null) return null;
  const t = Date.parse(startedAt);
  if (Number.isNaN(t) || t < Date.parse(createdAt) || t > now.getTime())
    return null;
  return new Date(t).toISOString();
}

export async function submitEssay(
  db: D1Database,
  id: string,
  text: string,
  startedAt: string | null,
  now: Date,
): Promise<SubmitResult> {
  const row = await readRow(db, id);
  const nowIso = now.toISOString();
  if (!row || row.expires_at <= nowIso) return { status: "not_found" };

  const started = validStartedAt(startedAt, row.created_at, now);
  const result = await db
    .prepare(
      "UPDATE essays SET text = ?, started_at = ?, submitted_at = ? WHERE id = ? AND text IS NULL AND expires_at > ?",
    )
    .bind(text, started, nowIso, id, nowIso)
    .run();

  if (result.meta.changes === 0) {
    const current = await getEssay(db, id, now);
    return current ? { status: "already_submitted" } : { status: "not_found" };
  }
  return {
    status: "ok",
    essay: fromRow({ ...row, text, started_at: started, submitted_at: nowIso }),
  };
}

export async function deleteExpired(
  db: D1Database,
  now: Date,
): Promise<number> {
  const result = await db
    .prepare("DELETE FROM essays WHERE expires_at <= ?")
    .bind(now.toISOString())
    .run();
  return result.meta.changes;
}
