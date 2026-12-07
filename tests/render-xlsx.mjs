// Manual check: renders the three XLSX documents for the November fixture into /tmp for visual comparison.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { buildMonthReport } from "../src/lib/month.ts";
import { buildSummaryXlsx } from "../src/lib/xlsx/summary.ts";
import { buildVoucherXlsx } from "../src/lib/xlsx/voucher.ts";
import { buildWorkerReportXlsx } from "../src/lib/xlsx/worker-report.ts";

const fx = JSON.parse(readFileSync(new URL("../fixtures/nov-2569.json", import.meta.url), "utf8"));
const ORDER = ["กฤษดากร", "ปนพัฒน์", "อัศวิน", "พีรภัทร์", "ชัชพล", "ทนพล", "สิรภัทร"];
const workers = fx.people.map((p, i) => ({ id: "w" + i, name: p.name, employee_no: p.employee_no, position: p.position,
  sort: ORDER.findIndex((o) => p.name.includes(o)) + 1, active: true }));
const id = (n) => workers.find((w) => w.name === n).id;
const jobs = fx.days.filter((d) => d.workers.length).map((d, i) => ({ id: "j" + i, job_date: d.date, description: d.text, fea: d.place, worker_ids: d.workers.map(id) }));
const report = buildMonthReport({ year: 2026, month: 11, workers, jobs, leaves: [], rate: 150, defaultFea: "กฟส.แกลง" });
const ctx = { orgName: "ผปบ.กฟส.แกลง", feaName: "กฟส.แกลง", signerLead: "นายกฤษดากร ใจเที่ยง", signerHead: "", signerManager: "" };
const out = process.argv[2];
mkdirSync(out, { recursive: true });
writeFileSync(`${out}/6.xlsx`, await buildSummaryXlsx(report, ctx));
writeFileSync(`${out}/1.xlsx`, await buildVoucherXlsx(report, ctx));
writeFileSync(`${out}/4.xlsx`, await buildWorkerReportXlsx(report, ctx));
console.log("ok", report.totalAmount);
