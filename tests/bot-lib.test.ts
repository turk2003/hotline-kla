import { test } from "node:test";
import assert from "node:assert/strict";
import { webcrypto } from "node:crypto";
import { daysSince2000, decryptSecret, pageHasJob, splitTime } from "../bot/lib.mjs";

test("decryptSecret reads what src/lib/secret.ts writes", async () => {
  const keyB64 = Buffer.from(webcrypto.getRandomValues(new Uint8Array(32))).toString("base64");
  const key = await webcrypto.subtle.importKey("raw", Buffer.from(keyB64, "base64"), "AES-GCM", false, ["encrypt"]);
  const iv = webcrypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await webcrypto.subtle.encrypt({ name: "AES-GCM", iv }, key, new TextEncoder().encode("รหัส p@ss")));
  const enc = Buffer.concat([iv, ct]).toString("base64");
  assert.equal(await decryptSecret(enc, keyB64), "รหัส p@ss");
  await assert.rejects(decryptSecret(enc, Buffer.alloc(32, 1).toString("base64")));
});

test("daysSince2000", () => {
  assert.equal(daysSince2000("2000-01-01"), 0);
  assert.equal(daysSince2000("2000-03-01"), 60);
  assert.equal(daysSince2000("2026-12-07") - daysSince2000("2026-12-01"), 6);
});

test("pageHasJob ignores whitespace but not content", () => {
  const d = "ปอกเชื่อมสายแรงสูง วงจร 10 สฟฟ.แกลง 1";
  assert.ok(pageHasJob("xx ปอกเชื่อมสายแรงสูง\n วงจร  10  สฟฟ.แกลง 1 yy", d));
  assert.ok(!pageHasJob("ปอกเชื่อมสายแรงสูง วงจร 9 สฟฟ.แกลง 1", d));
  assert.ok(!pageHasJob("anything", ""));
});

test("splitTime", () => assert.deepEqual(splitTime("09:30:00"), { hour: 9, minute: 30 }));
