/* eslint-disable @typescript-eslint/no-explicit-any */
// The generated workbooks must carry the same numbers as the November 2569 originals.
import test from "node:test";
import assert from "node:assert/strict";
import ExcelJS from "exceljs";
import { ctx, fixturePresent, novemberReport } from "./helpers/golden.ts";
import { buildSummaryXlsx } from "../src/lib/xlsx/summary.ts";
import { buildVoucherXlsx } from "../src/lib/xlsx/voucher.ts";
import { buildWorkerReportXlsx } from "../src/lib/xlsx/worker-report.ts";

async function open(buf: Buffer) {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buf as never);
  return wb;
}
const val = (c: ExcelJS.Cell) => {
  const v = c.value as any;
  return v && typeof v === "object" && "result" in v ? v.result : v;
};

test("6 summary: rows, amounts and total", { skip: !fixturePresent }, async () => {
  const ws = (await open(await buildSummaryXlsx(novemberReport(), ctx))).worksheets[0];
  const rows = Array.from({ length: 7 }, (_, i) => [val(ws.getCell(`E${12 + i}`)), val(ws.getCell(`F${12 + i}`))]);
  assert.deepEqual(rows, [[25, 3750], [22, 3300], [25, 3750], [19, 2850], [15, 2250], [21, 3150], [17, 2550]]);
  assert.equal(val(ws.getCell("F19")), 21600);
  assert.match(String(ws.getCell("A6").value), /พฤศจิกายน พ\.ศ\. 2569/);
  assert.equal(ws.getCell("E9").value, "150 บาท / วัน");
});

test("6 summary: total row moves with team size (6 and 8 people)", { skip: !fixturePresent }, async () => {
  for (const n of [6, 8]) {
    const report = novemberReport((input) => {
      if (n === 6) {
        const gone = input.workers.find((w) => w.name.includes("ชัชพล"))!;
        gone.active = false;
        input.jobs.forEach((j) => (j.worker_ids = j.worker_ids.filter((x) => x !== gone.id)));
      } else {
        input.workers.push({ id: "n", name: "นายใหม่ ทดสอบ", employee_no: "999", position: "พชง.1", sort: 8, active: true });
      }
    });
    const ws = (await open(await buildSummaryXlsx(report, ctx))).worksheets[0];
    const total = 12 + n;
    assert.equal(ws.getCell(`D${total}`).value, "รวมเป็นเงินทั้งสิ้น", `${n}: label row`);
    assert.equal(val(ws.getCell(`F${total}`)), report.totalAmount, `${n}: total`);
    assert.equal(ws.getCell(`B${11 + n}`).value, report.workers[n - 1].worker.name, `${n}: last worker`);
    assert.equal(ws.getCell(`D${total}`).isMerged, true);
  }
});

test("1 voucher: payee, amount and Thai amount in words", { skip: !fixturePresent }, async () => {
  const ws = (await open(await buildVoucherXlsx(novemberReport(), ctx))).worksheets[0];
  assert.equal(val(ws.getCell("L12")), 21600);
  assert.equal(val(ws.getCell("L24")), 21600);
  assert.equal(val(ws.getCell("D24")), "สองหมื่นหนึ่งพันหกร้อยบาทถ้วน");
  assert.equal(ws.getCell("E2").value, 507731);
  assert.match(String(ws.getCell("C12").value), /จำนวน 7 คน/);
  assert.doesNotMatch(String(ws.getCell("C12").value), /กาปฏิบัติ/, "typo from the old file is fixed");
});

test("4 worker report: one sheet per worker with the same merges and totals", { skip: !fixturePresent }, async () => {
  const wb = await open(await buildWorkerReportXlsx(novemberReport(), ctx));
  assert.equal(wb.worksheets.length, 7);
  const expected = [25, 22, 25, 19, 15, 21, 17];
  wb.worksheets.forEach((ws, i) => {
    assert.equal(Object.keys((ws as any)._merges).length, 186, `${ws.name}: merges survive the sheet copy`);
    assert.equal(val(ws.getCell("Y41")), expected[i], `${ws.name}: days`);
    assert.equal(val(ws.getCell("Y42")), expected[i] * 150, `${ws.name}: amount`);
    const marks = Array.from({ length: 30 }, (_, d) => ws.getCell(`Y${10 + d}`).value);
    assert.equal(marks.filter((m) => m === "/").length, expected[i], `${ws.name}: "/" marks match days`);
    assert.equal(ws.getCell("Y40").value, null, "31st-day slot stays empty in a 30-day month");
  });
  // worker 3 (อัศวิน) sits third in roster order
  assert.equal(wb.worksheets[2].getCell("G6").value, "นายอัศวิน โพธิ์แจ้ง");
  // dates follow the old files: year is written in พ.ศ.
  assert.equal((wb.worksheets[0].getCell("A10").value as Date).getUTCFullYear(), 2569);
});
