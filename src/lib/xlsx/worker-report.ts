import ExcelJS from "exceljs";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { MonthReport, WorkerRow } from "../month.ts";
import { thaiMonthName } from "../date.ts";
import { finalizeXlsx, injectDrawing } from "./common.ts";
import { asNumberIfDigits, buddhistDate, type DocContext } from "./context.ts";

const FIRST_DAY_ROW = 10; // 31 slots: rows 10..40

function sheetName(w: WorkerRow, used: Set<string>): string {
  const base = w.worker.name.replace(/^(นางสาว|นาง|นาย)/, "").split(" ")[0].replace(/[\\/?*[\]:]/g, "").slice(0, 28) || "ช่าง";
  let name = base;
  for (let i = 2; used.has(name); i++) name = `${base} ${i}`;
  used.add(name);
  return name;
}

// Document 4: รายงานการปฏิบัติงานด้านฮอทไลน์ (one sheet per worker)
export async function buildWorkerReportXlsx(r: MonthReport, ctx: DocContext, dir = join(process.cwd(), "templates")): Promise<Buffer> {
  const tpl = readFileSync(join(dir, "4-worker-report.xlsx"));
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(tpl as never);
  const base = wb.worksheets[0];
  const used = new Set<string>();
  // The original logo is an embedded picture that the .xls conversion dropped: add it back on every sheet.
  const logoId = wb.addImage({ buffer: readFileSync(join(dir, "logo.png")) as never, extension: "png" });

  for (const w of r.workers) {
    // exceljs cannot copy a sheet: clone the model (keeps merges, widths, styles)
    const ws = wb.addWorksheet(sheetName(w, used));
    const model = JSON.parse(JSON.stringify(base.model));
    ws.model = Object.assign(model, { mergeCells: model.merges, name: ws.name, id: ws.id });
    ws.name = [...used].at(-1)!;

    ws.pageSetup = { ...ws.pageSetup, paperSize: 9, orientation: "portrait", fitToPage: false, scale: 79, printArea: "A1:AG47" };
    ws.addImage(logoId, { tl: { col: 0.6, row: 0.1 }, ext: { width: 62, height: 50 } });
    ws.getCell("Q2").value = ` ${thaiMonthName(r.month)} ${r.year + 543}`;
    ws.getCell("G6").value = w.worker.name;
    ws.getCell("S6").value = w.worker.position;
    ws.getCell("AB6").value = asNumberIfDigits(w.worker.employee_no);
    ws.getCell("C7").value = ctx.feaName;

    r.days.forEach((d, i) => {
      const row = FIRST_DAY_ROW + i;
      const worked = w.workDates.includes(d.date);
      ws.getCell(`A${row}`).value = buddhistDate(d.date);
      ws.getCell(`D${row}`).value = worked ? d.place : ctx.feaName;
      ws.getCell(`H${row}`).value = worked ? d.text : "หยุดพักผ่อน";
      ws.getCell(`Y${row}`).value = worked ? "/" : "-";
    });
    ws.getCell("Y41").value = w.workDays;
    ws.getCell("Y42").value = w.amount;
    ws.getCell("AD42").value = w.amount;
    ws.getCell("B46").value = ctx.signerLead;
    ws.getCell("W46").value = w.worker.name;
  }
  wb.removeWorksheet(base.id);
  wb.calcProperties.fullCalcOnLoad = true;
  const fixed = await finalizeXlsx(tpl, Buffer.from(await wb.xlsx.writeBuffer()), { scale: 79 });
  return injectDrawing(fixed, readFileSync(join(dir, "4-drawing.xml"), "utf8"));
}
