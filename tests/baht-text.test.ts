import test from "node:test";
import assert from "node:assert/strict";
import { bahtText } from "../src/lib/baht-text.ts";

test("bahtText matches Excel BAHTTEXT", () => {
  assert.equal(bahtText(21600), "สองหมื่นหนึ่งพันหกร้อยบาทถ้วน");
  assert.equal(bahtText(3300), "สามพันสามร้อยบาทถ้วน");
  assert.equal(bahtText(150), "หนึ่งร้อยห้าสิบบาทถ้วน");
  assert.equal(bahtText(21), "ยี่สิบเอ็ดบาทถ้วน");
  assert.equal(bahtText(11), "สิบเอ็ดบาทถ้วน");
  assert.equal(bahtText(1), "หนึ่งบาทถ้วน");
  assert.equal(bahtText(1_000_000), "หนึ่งล้านบาทถ้วน");
  assert.equal(bahtText(1_250_000), "หนึ่งล้านสองแสนห้าหมื่นบาทถ้วน");
  assert.equal(bahtText(101.5), "หนึ่งร้อยเอ็ดบาทห้าสิบสตางค์");
  assert.equal(bahtText(0), "ศูนย์บาทถ้วน");
});
