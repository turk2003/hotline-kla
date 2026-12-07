import "server-only";

// AES-256-GCM with the key in WESAFE_KEY (base64 of 32 random bytes: `openssl rand -base64 32`).
// Format: base64(iv[12] + ciphertext+tag). bot/wesafe-bot.mjs decrypts the same format.
async function key(): Promise<CryptoKey> {
  const raw = Buffer.from(process.env.WESAFE_KEY ?? "", "base64");
  if (raw.length !== 32) throw new Error("WESAFE_KEY ต้องเป็น base64 ของ 32 bytes");
  return crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["encrypt", "decrypt"]);
}

export async function encryptSecret(plain: string): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await key(), new TextEncoder().encode(plain)));
  return Buffer.concat([iv, ct]).toString("base64");
}
