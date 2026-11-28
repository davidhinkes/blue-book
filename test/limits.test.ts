import { describe, expect, it } from "vitest";
import { countWords, validateCreate, validateText } from "../src/limits";

describe("validateCreate", () => {
  it("enforces prompt 1–5000 and title ≤200, defaults title", () => {
    expect(validateCreate({ prompt: "" }).ok).toBe(false);
    expect(validateCreate({ prompt: "x".repeat(5001) }).ok).toBe(false);
    expect(validateCreate({ prompt: "p", title: "t".repeat(201) }).ok).toBe(
      false,
    );
    expect(validateCreate({ prompt: "p" })).toEqual({
      ok: true,
      prompt: "p",
      title: "Essay",
    });
    expect(validateCreate({ prompt: "p", title: "" })).toEqual({
      ok: true,
      prompt: "p",
      title: "Essay",
    });
  });
});

describe("validateText", () => {
  it("rejects non-strings, whitespace-only, and >100000", () => {
    expect(validateText(42).ok).toBe(false);
    expect(validateText(" \n\t ").ok).toBe(false);
    expect(validateText("x".repeat(100_001)).ok).toBe(false);
    expect(validateText(" hi \r\n")).toEqual({ ok: true, text: " hi \r\n" });
  });
});

describe("countWords", () => {
  it("counts whitespace-delimited tokens", () => {
    expect(countWords("")).toBe(0);
    expect(countWords("  one two\n\nthree  ")).toBe(3);
  });
});
