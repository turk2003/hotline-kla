import ExcelJS from "exceljs";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { MonthReport } from "../month.ts";
import { thaiMonthName } from "../date.ts";
import { finalizeXlsx } from "./common.ts";
import { asNumberIfDigits, type DocContext } from "./context.ts";

const FIRST_ROW = 12;
const SLOTS = 7;

// Document 6: สรุปการเบิกจ่ายเงิน
export async function buildSummaryXlsx(r: MonthReport, ctx: DocContext, dir = join(process.cwd(), "templates")): Promise<Buffer> {
  const tpl = readFileSync(join(dir, "6-summary.xlsx"));
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(tpl as never);
  const ws = wb.worksheets[0];
  const n = r.workers.length;

  // The total row sits below the 7 template slots: move it for other team sizes.
  ws.unMergeCells("D19:E19");
  if (n > SLOTS) ws.duplicateRow(FIRST_ROW + SLOTS - 1, n - SLOTS, true);
  else if (n < SLOTS) ws.spliceRows(FIRST_ROW + n, SLOTS - n);
  const totalRow = FIRST_ROW + n;
  ws.mergeCells(`D${totalRow}:E${totalRow}`);

  ws.getCell("A6").value = `       เดือน ${thaiMonthName(r.month)} พ.ศ. ${r.year + 543}`;
  ws.getCell("A7").value = `   หน่วยงาน ฮอทไลน์ ${ctx.feaName}`;
  ws.getCell("E9").value = `${r.rate} บาท / วัน`;

  r.workers.forEach((w, i) => {
    const row = FIRST_ROW + i;
    ws.getCell(`A${row}`).value = i + 1;
    ws.getCell(`B${row}`).value = w.worker.name;
    ws.getCell(`C${row}`).value = asNumberIfDigits(w.worker.employee_no);
    ws.getCell(`D${row}`).value = w.worker.position;
    ws.getCell(`E${row}`).value = w.workDays;
    ws.getCell(`F${row}`).value = { formula: `E${row}*${r.rate}`, result: w.amount };
  });
  ws.getCell(`D${totalRow}`).value = "รวมเป็นเงินทั้งสิ้น";
  ws.getCell(`F${totalRow}`).value = { formula: `SUM(F${FIRST_ROW}:F${totalRow - 1})`, result: r.totalAmount };

  ws.pageSetup = { ...ws.pageSetup, paperSize: 9, orientation: "portrait", fitToPage: false, scale: 100, printArea: `A1:F${totalRow + 7}` };
  wb.calcProperties.fullCalcOnLoad = true;
  return finalizeXlsx(tpl, Buffer.from(await wb.xlsx.writeBuffer()), { scale: 100 });
}
