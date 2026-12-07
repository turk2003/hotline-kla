// WeSafe spike. Run by the USER with their own credentials. Not run by Claude.
//
//   npm i -D playwright && npx playwright install chromium
//   (optional) JOB_DATE=2026-12-05 JOB_HOUR=9 JOB_MIN=30
//   WESAFE_USER=... WESAFE_PASS=... node scripts/wesafe-spike.mjs            # dry run: fills the form, does NOT save
//   WESAFE_USER=... WESAFE_PASS=... node scripts/wesafe-spike.mjs --submit   # clicks บันทึก (creates a REAL record)
//
// Goal: prove the form can be filled by a script and learn what the page does after saving.
// The page is ASP.NET WebForms: choosing a date or dropdown value may trigger a postback,
// so every step waits for the network to settle before the next one.
import { chromium } from "playwright";

const submit = process.argv.includes("--submit");
const { WESAFE_USER, WESAFE_PASS } = process.env;
if (!WESAFE_USER || !WESAFE_PASS) throw new Error("Set WESAFE_USER and WESAFE_PASS");

const BASE = "https://wesafe.pea.co.th";
const job = {
  hour: process.env.JOB_HOUR ?? "09",
  minute: process.env.JOB_MIN ?? "00",
  detail: process.env.JOB_DETAIL ?? "ทดสอบระบบ (spike) ปอกเชื่อมสายแรงสูง วงจร 10 สฟฟ.แกลง 1",
};

const browser = await chromium.launch({ headless: false, slowMo: 150 });
const page = await browser.newPage();
const settle = () => page.waitForLoadState("networkidle");

await page.goto(`${BASE}/admin/add.aspx`);
await settle();

// The login form selectors are unknown until someone looks at the real page.
// If this block fails, run with PWDEBUG=1 and fix the selectors here.
if (await page.locator('input[type="password"]').count()) {
  await page.locator('input[type="text"]').first().fill(WESAFE_USER);
  await page.locator('input[type="password"]').first().fill(WESAFE_PASS);
  await page.keyboard.press("Enter");
  await settle();
  await page.goto(`${BASE}/admin/add.aspx`);
  await settle();
}

const selects = page.locator("select");
console.log("selects on page:", await selects.count());
for (let i = 0; i < (await selects.count()); i++) {
  const opts = await selects.nth(i).locator("option").allTextContents();
  console.log(`select[${i}]`, opts.slice(0, 12));
}

// Select an <option> by its visible text (Playwright's `label` option only takes strings).
async function pick(select, test, what) {
  const opts = await select.locator("option").evaluateAll((os) => os.map((o) => ({ value: o.value, text: o.textContent.trim() })));
  const hits = opts.filter((o) => test(o));
  if (hits.length !== 1) throw new Error(`${what}: expected exactly 1 matching option, got ${hits.length}: ${JSON.stringify(opts.slice(0, 15))}`);
  await select.selectOption(hits[0].value);
  await settle();
}

// 1) การไฟฟ้า = แกลง
await pick(selects.nth(0), (o) => o.text.includes(process.env.WESAFE_FEA ?? "แกลง"), "การไฟฟ้า");

// 2) วันที่. The calendar also shows trailing days of the previous/next month (e.g. Nov 29, 30
//    above Dec 1), so matching by day number alone can pick the wrong month.
//    ASP.NET Calendar days are links like javascript:__doPostBack('...','<days since 2000-01-01>').
//    Compute that number for the intended date and require exactly one match.
const target = process.env.JOB_DATE ?? new Date().toISOString().slice(0, 10); // YYYY-MM-DD
const [ty, tm, td] = target.split("-").map(Number);
const daysSince2000 = Math.round((Date.UTC(ty, tm - 1, td) - Date.UTC(2000, 0, 1)) / 86400000);
const dayLinks = page.locator("a[href*='__doPostBack']").filter({ hasText: new RegExp(`^${td}$`) });
const hrefs = await dayLinks.evaluateAll((as) => as.map((a) => a.getAttribute("href")));
console.log(`links for day ${td}:`, hrefs);
const exact = dayLinks.and(page.locator(`[href$=",'${daysSince2000}')"]`));
if ((await exact.count()) !== 1) {
  throw new Error(`Could not uniquely identify ${target} (arg ${daysSince2000}). Check the hrefs above; the encoding may differ.`);
}
await exact.click();
await settle();

// 3) เวลา: compare numerically because option values may be "9" or "09"
const num = (o, n) => Number(o.text) === Number(n);
await pick(selects.nth(1), (o) => num(o, job.hour), "ชั่วโมง");
await pick(selects.nth(2), (o) => num(o, job.minute), "นาที");
// 4) ประเภทงาน
await pick(selects.nth(3), (o) => /hotline/i.test(o.text), "ประเภทงาน");
// 5) รายละเอียด
await page.locator("textarea").first().fill(job.detail);

await page.screenshot({ path: "wesafe-before-save.png", fullPage: true });
if (!submit) {
  console.log("Dry run done. Check wesafe-before-save.png. Re-run with --submit to save.");
} else {
  await page.getByRole("button", { name: "บันทึก" }).click();
  await settle();
  await page.screenshot({ path: "wesafe-after-save.png", fullPage: true });
  console.log("Saved. URL after save:", page.url());
  console.log("Look at wesafe-after-save.png, then open 'ค้นหารายละเอียด' to find the new record.");
}
await browser.close();
