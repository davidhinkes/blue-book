export const MAX_PROMPT = 5000;
export const MAX_TITLE = 200;
export const MAX_TEXT = 100_000;
export const RETENTION_DAYS = 30;
export const DEFAULT_TITLE = "Essay";

type Invalid = { ok: false; error: string };

export function validateCreate(input: {
  prompt: string;
  title?: string;
}): { ok: true; prompt: string; title: string } | Invalid {
  const { prompt } = input;
  if (prompt.trim().length === 0)
    return { ok: false, error: "The prompt is empty." };
  if (prompt.length > MAX_PROMPT) {
    return {
      ok: false,
      error: `The prompt is longer than ${MAX_PROMPT} characters.`,
    };
  }
  const title = input.title ? input.title : DEFAULT_TITLE;
  if (title.length > MAX_TITLE) {
    return {
      ok: false,
      error: `The title is longer than ${MAX_TITLE} characters.`,
    };
  }
  return { ok: true, prompt, title };
}

export function validateText(
  text: unknown,
): { ok: true; text: string } | Invalid {
  if (typeof text !== "string")
    return { ok: false, error: "The essay is missing." };
  if (text.trim().length === 0)
    return { ok: false, error: "The essay is empty." };
  if (text.length > MAX_TEXT) {
    return {
      ok: false,
      error: `The essay is longer than ${MAX_TEXT} characters.`,
    };
  }
  return { ok: true, text };
}

export function countWords(text: string): number {
  return text.split(/\s+/).filter(Boolean).length;
}
