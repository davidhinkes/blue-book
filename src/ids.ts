const ALPHABET = "abcdefghijklmnopqrstuvwxyz234567";
const ID_PATTERN = /^[a-z2-7]{26}$/;

/** 128 random bits as 26 lowercase RFC 4648 base32 characters (no padding). */
export function newEssayId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  let bits = 0;
  let value = 0;
  let out = "";
  for (const byte of bytes) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += ALPHABET[(value << (5 - bits)) & 31];
  return out;
}

/** Accepts a bare essay ID or any URL containing `/e/<id>`. */
export function parseEssayId(input: string): string | null {
  let candidate = input.trim();
  const match = /\/e\/([^/?#]*)/i.exec(candidate);
  if (match) {
    candidate = match[1] ?? "";
  } else if (candidate.includes("/")) {
    return null;
  }
  candidate = candidate.toLowerCase();
  return ID_PATTERN.test(candidate) ? candidate : null;
}
