import { describe, expect, it } from "vitest";
import { newEssayId, parseEssayId } from "../src/ids";

describe("newEssayId", () => {
  it("is 26 lowercase base32 chars and unique", () => {
    const ids = new Set(Array.from({ length: 1000 }, newEssayId));
    expect(ids.size).toBe(1000);
    for (const id of ids) expect(id).toMatch(/^[a-z2-7]{26}$/);
  });
});

describe("parseEssayId", () => {
  it.each([
    ["abcdefghijklmnopqrstuvwxyz", "abcdefghijklmnopqrstuvwxyz"],
    ["  ABCDEFGHIJKLMNOPQRSTUVWXYZ ", "abcdefghijklmnopqrstuvwxyz"],
    [
      "https://blue-book.x.workers.dev/e/abcdefghijklmnopqrstuvwxyz",
      "abcdefghijklmnopqrstuvwxyz",
    ],
    [
      "https://h/e/ABCDEFGHIJKLMNOPQRSTUVWXYZ/?x=1#f",
      "abcdefghijklmnopqrstuvwxyz",
    ],
    ["HTTPS://H/E/ABCDEFGHIJKLMNOPQRSTUVWXYZ/", "abcdefghijklmnopqrstuvwxyz"],
  ])("parses %s", (input, out) => {
    expect(parseEssayId(input)).toBe(out);
  });

  it.each(["", "short", "abcdefghijklmnopqrstuvwxy1", "https://h/other/abc"])(
    "rejects %s",
    (input) => {
      expect(parseEssayId(input)).toBeNull();
    },
  );
});
