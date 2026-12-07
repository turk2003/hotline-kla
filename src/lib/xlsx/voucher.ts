import ExcelJS from "exceljs";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { MonthReport } from "../month.ts";
import { bahtText } from "../baht-text.ts";
import { finalizeXlsx } from "./common.ts";
import { asNumberIfDigits, type DocContext } from "./context.ts";

// Document 1: ใบสำคัญจ่าย (payee is the team lead who files the claim)
export async function buildVoucherXlsx(r: MonthReport, ctx: DocContext, dir = join(process.cwd(), "templates")): Promise<Buffer> {
  const tpl = readFileSync(join(dir, "1-voucher.xlsx"));
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(tpl as never);
  const ws = wb.worksheets[0];

  const lead = r.workers.find((w) => w.worker.name === ctx.signerLead)?.worker;
  ws.getCell("E2").value = lead ? asNumberIfDigits(lead.employee_no) : null;
  ws.getCell("E3").value = ctx.signerLead || null;
  ws.getCell("H2").value = ctx.orgName;
  ws.getCell("C12").value =
    `เบิกจ่ายเงินเพิ่มพิเศษฮอทไลน์ในการปฏิบัติงาน ฮอทสติ๊ก 22 เควี   จำนวน ${r.workers.length} คน `;
  ws.getCell("L12").value = r.totalAmount;
  ws.getCell("L24").value = { formula: "L12", result: r.totalAmount };
  ws.getCell("D24").value = { formula: "BAHTTEXT(L24)", result: bahtText(r.totalAmount) };

  wb.calcProperties.fullCalcOnLoad = true;
  return finalizeXlsx(tpl, Buffer.from(await wb.xlsx.writeBuffer()));
}
