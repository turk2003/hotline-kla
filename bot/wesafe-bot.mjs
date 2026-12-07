// WeSafe bot: sends queued jobs (wesafe_status = 'sending') to https://wesafe.pea.co.th/admin/add.aspx.
//
//   WESAFE_MODE=dry   (default) fills the form and takes a screenshot, never presses บันทึก; the job goes back to "pending".
//   WESAFE_MODE=live  presses บันทึก. Turn it on only after a dry run looks right.
//
// Duplicate safety, in order:
//   1. the database only hands out jobs in status 'sending' (claim_wesafe_jobs, row-locked), and sent jobs can't be queued again;
//   2. BEFORE saving, the bot searches WeSafe ("ค้นหารายละเอียด") for the same text; a hit => marked sent, nothing is saved;
//   3. if that search cannot be done or the form cannot be filled as expected, the job goes to "review" (a person decides), never "sent";
//   4. AFTER saving, the bot searches again; only a confirmed hit counts as "sent", anything else is "review".
//
// The page selectors come from the user's screenshot and scripts/wesafe-spike.mjs. Whatever the real page does differently
// will show up as a job in "review" with the error text, plus a screenshot in bot/evidence/.
import { chromium } from "playwright";
import { createClient } from "@supabase/supabase-js";
import { mkdirSync } from "node:fs";
import { daysSince2000, decryptSecret, pageHasJob, splitTime } from "./lib.mjs";

const BASE = process.env.WESAFE_BASE ?? "https://wesafe.pea.co.th";
const MODE = process.env.WESAFE_MODE === "live" ? "live" : "dry";
const FEA = process.env.WESAFE_FEA ?? "แกลง";
const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, WESAFE_KEY } = process.env;
if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY || !WESAFE_KEY) throw new Error("Set SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY and WESAFE_KEY");

const sb = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
mkdirSync("bot/evidence", { recursive: true });

const { data: run } = await sb.from("wesafe_runs").insert({ mode: MODE }).select("id").single();
const stats = { sent: 0, review: 0, note: "" };
async function finishRun() {
  await sb.from("wesafe_runs").update({ finished_at: new Date().toISOString(), sent: stats.sent, review: stats.review, note: stats.note }).eq("id", run.id);
}
async function setJob(id, patch) {
  const { error } = await sb.from("jobs").update({ ...patch, updated_at: new Date().toISOString() }).eq("id", id);
  if (error) console.error("could not update job", id, error.message);
}

const { data: jobs, error: claimErr } = await sb.rpc("claim_wesafe_jobs", { max_jobs: 20 });
if (claimErr) throw new Error("claim failed: " + claimErr.message);
if (!jobs?.length) { console.log("nothing queued"); stats.note = "ไม่มีงานในคิว"; await finishRun(); process.exit(0); }
console.log(`${jobs.length} job(s) claimed, mode=${MODE}`);

let browser;
try {
  const { data: cred } = await sb.from("wesafe_credentials").select("username, password_enc").maybeSingle();
  if (!cred) throw new Error("ยังไม่ได้ตั้งรหัส WeSafe");
  const password = await decryptSecret(cred.password_enc, WESAFE_KEY);

  browser = await chromium.launch({ headless: process.env.HEADED !== "1" });
  const page = await browser.newPage({ viewport: { width: 1280, height: 1600 } });
  page.setDefaultTimeout(20000);
  const settle = () => page.waitForLoadState("networkidle");
  const shot = (name) => page.screenshot({ path: `bot/evidence/${name}.png`, fullPage: true }).catch(() => {});

  async function login() {
    await page.goto(`${BASE}/admin/add.aspx`); await settle();
    if (await page.locator('input[type="password"]').count()) {
      await page.locator('input[type="text"]:visible').first().fill(cred.username);
      await page.locator('input[type="password"]:visible').first().fill(password);
      const submit = page.locator('input[type="submit"]:visible, button:visible').first();
      await Promise.all([
        page.waitForLoadState("load"),
        (await submit.count()) ? submit.click() : page.keyboard.press("Enter"),
      ]);
      await settle(); await page.waitForTimeout(1000);
      await page.goto(`${BASE}/admin/add.aspx`); await settle();
      if (await page.locator('input[type="password"]').count()) throw new Error("เข้าสู่ระบบ WeSafe ไม่สำเร็จ (รหัสผิด หรือหน้า login ต่างจากที่คาด)");
    }
  }

  // Select an <option> by visible text; exactly one must match.
  async function pick(select, test, what) {
    const opts = await select.locator("option").evaluateAll((os) => os.map((o) => ({ value: o.value, text: o.textContent.trim() })));
    const hits = opts.filter(test);
    if (hits.length !== 1) throw new Error(`${what}: พบตัวเลือกที่ตรงกัน ${hits.length} ตัว (ต้องมี 1)`);
    await select.selectOption(hits[0].value); await settle();
  }

  // Search WeSafe for the job. Throws when the search page is not what we expect: the caller then sends the job to review.
  async function existsInWesafe(job) {
    await page.goto(`${BASE}/admin/add.aspx`); await settle();
    const entry = page.getByText("ค้นหารายละเอียด").first();
    if (!(await entry.count())) throw new Error("ไม่พบปุ่ม/ลิงก์ ‘ค้นหารายละเอียด’ จึงตรวจงานซ้ำไม่ได้");
    await entry.click(); await settle();
    const box = page.locator('input[type="text"]:visible, textarea:visible').first();
    if (await box.count()) {
      await box.fill(job.description.slice(0, 40));
      const go = page.getByRole("button", { name: /ค้นหา/ }).first();
      if (await go.count()) { await go.click(); await settle(); }
    }
    return pageHasJob(await page.locator("body").innerText(), job.description);
  }

  async function fillForm(job) {
    await page.goto(`${BASE}/admin/add.aspx`); await settle();
    const selects = page.locator("select");
    await pick(selects.nth(0), (o) => o.text.includes(FEA), "การไฟฟ้า");

    const n = daysSince2000(job.job_date);
    const day = Number(job.job_date.slice(8));
    const exact = () => page.locator("a[href*='__doPostBack']").filter({ hasText: new RegExp(`^${day}$`) }).and(page.locator(`[href$=",'${n}')"]`));
    for (let i = 0; i < 12 && (await exact().count()) === 0; i++) {
      const prev = page.locator("a[title*='previous month' i], a[title*='เดือนก่อน']").first();
      if (!(await prev.count())) break;
      await prev.click(); await settle();
    }
    if ((await exact().count()) !== 1) throw new Error(`หาวันที่ ${job.job_date} ในปฏิทินไม่เจอ (ปฏิทินอาจเปลี่ยนรูปแบบ)`);
    await exact().click(); await settle();

    const { hour, minute } = splitTime(job.start_time);
    await pick(selects.nth(1), (o) => Number(o.text) === hour, "ชั่วโมง");
    await pick(selects.nth(2), (o) => Number(o.text) === minute, "นาที");
    await pick(selects.nth(3), (o) => /hotline/i.test(o.text), "ประเภทงาน");
    await page.locator("textarea").first().fill(job.description);
  }

  await login();

  for (const job of jobs) {
    const tag = `${job.job_date}-${job.id.slice(0, 8)}`;
    try {
      // Step 2: already there? Then never save again.
      if (await existsInWesafe(job)) {
        await shot(`${tag}-already`);
        await setJob(job.id, { wesafe_status: "sent", wesafe_sent_at: new Date().toISOString(), wesafe_note: "พบงานนี้ใน WeSafe อยู่แล้ว ไม่ได้บันทึกซ้ำ" });
        stats.sent++; continue;
      }
      await fillForm(job);
      await shot(`${tag}-filled`);
      if (MODE === "dry") {
        await setJob(job.id, { wesafe_status: "pending", wesafe_note: "ทดลองกรอกผ่านแล้ว (ยังไม่ได้กดบันทึก ดูรูปในผลรันของ GitHub Actions)" });
        continue;
      }
      await page.getByRole("button", { name: "บันทึก" }).click(); await settle();
      await shot(`${tag}-saved`);
      if (await existsInWesafe(job)) {
        await setJob(job.id, { wesafe_status: "sent", wesafe_sent_at: new Date().toISOString(), wesafe_note: "ส่งแล้วและตรวจพบใน WeSafe" });
        stats.sent++;
      } else {
        await setJob(job.id, { wesafe_status: "review", wesafe_note: "กดบันทึกแล้วแต่ค้นหาไม่พบ ตรวจใน WeSafe ก่อนส่งซ้ำ" });
        stats.review++;
      }
    } catch (e) {
      await shot(`${tag}-error`);
      console.error(tag, e.message);
      // An error AFTER the save click may still have saved: the review screen tells the person to check before retrying.
      await setJob(job.id, { wesafe_status: "review", wesafe_note: `บอทผิดพลาด: ${String(e.message).split("\n")[0].slice(0, 200)}` });
      stats.review++;
    }
  }
} catch (e) {
  console.error(e);
  stats.note = String(e.message).split("\n")[0].slice(0, 200);
  // Whole-run failure (login, browser): nothing was saved, so queued jobs go back to review with the reason.
  for (const job of jobs) await setJob(job.id, { wesafe_status: "review", wesafe_note: `บอทเริ่มไม่ได้: ${stats.note}` });
  stats.review = jobs.length;
  process.exitCode = 1;
} finally {
  await browser?.close();
  await finishRun();
}
