// Pure helpers for the WeSafe bot (no browser, no network) so they can be unit-tested.
import { webcrypto } from "node:crypto";

// Matches src/lib/secret.ts: base64(iv[12] + AES-GCM ciphertext+tag)
export async function decryptSecret(enc, keyB64) {
  const raw = Buffer.from(keyB64 ?? "", "base64");
  if (raw.length !== 32) throw new Error("WESAFE_KEY must be base64 of 32 bytes");
  const key = await webcrypto.subtle.importKey("raw", raw, "AES-GCM", false, ["decrypt"]);
  const buf = Buffer.from(enc, "base64");
  const plain = await webcrypto.subtle.decrypt({ name: "AES-GCM", iv: buf.subarray(0, 12) }, key, buf.subarray(12));
  return new TextDecoder().decode(plain);
}

// ASP.NET Calendar day links post back the number of days since 2000-01-01.
export function daysSince2000(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  return Math.round((Date.UTC(y, m - 1, d) - Date.UTC(2000, 0, 1)) / 86400000);
}

export const squash = (s) => String(s ?? "").replace(/[\s ​]+/g, "");

// Does a search-results page already contain this job? Compared with all whitespace removed,
// because WeSafe re-wraps text and Thai has no spaces to anchor on.
export function pageHasJob(pageText, description) {
  const needle = squash(description);
  return needle.length > 0 && squash(pageText).includes(needle);
}

export function splitTime(hhmmss) {
  const [h, m] = hhmmss.split(":").map(Number);
  return { hour: h, minute: m };
}
