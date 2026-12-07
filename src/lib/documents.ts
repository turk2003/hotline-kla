import "server-only";
import JSZip from "jszip";
import { db } from "./db";
import type { LoadedMonth } from "./month-data";
import { thaiMonthName } from "./date";
import { buildSummaryXlsx } from "./xlsx/summary";
import { buildVoucherXlsx } from "./xlsx/voucher";
import { buildWorkerReportXlsx } from "./xlsx/worker-report";
import type { DocContext } from "./xlsx/context";
import { buildDailyPdf, buildLeavePdf, buildMemoPdf } from "./pdf";
import { todayBangkok } from "./date";
import { join } from "node:path";

export function docContext(m: LoadedMonth): DocContext {
  const s = m.settings;
  return {
    orgName: s.org_name, feaName: s.fea_name,
    signerLead: s.signer_lead, signerHead: s.signer_head, signerManager: s.signer_manager,
  };
}

// The full monthly set: XLSX 1, 4, 6 and PDF 3, 5 and the memo.
export async function buildDocumentZip(m: LoadedMonth): Promise<Buffer> {
  const ctx = docContext(m);
  const tag = `${thaiMonthName(m.report.month)}${m.report.year + 543}`;
  const zip = new JSZip();
  zip.file(`1-ใบสำคัญจ่ายค่าเสี่ยงภัย-${tag}.xlsx`, await buildVoucherXlsx(m.report, ctx));
  zip.file(`4-รายงานปฏิบัติงาน-${tag}.xlsx`, await buildWorkerReportXlsx(m.report, ctx));
  zip.file(`6-สรุปการเบิกจ่ายเงิน-${tag}.xlsx`, await buildSummaryXlsx(m.report, ctx));
  const fontDir = join(process.cwd(), "public", "fonts");
  zip.file(`3-รายละเอียดการลา-${tag}.pdf`, await buildLeavePdf(m.report, ctx, fontDir));
  zip.file(`5-งานประจำวัน-${tag}.pdf`, await buildDailyPdf(m.report, ctx, fontDir));
  zip.file(`บันทึกขออนุมัติเบิกเงิน-${tag}.pdf`, await buildMemoPdf(m.report, ctx, fontDir, todayBangkok()));
  return Buffer.from(await zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" }));
}

export const BUCKET = "documents";

export async function storeZip(path: string, data: Buffer) {
  const { error } = await db().storage.from(BUCKET).upload(path, data, { contentType: "application/zip" });
  if (error) throw new Error("เก็บไฟล์ไม่สำเร็จ: " + error.message);
}

export async function readZip(path: string): Promise<Buffer> {
  const { data, error } = await db().storage.from(BUCKET).download(path);
  if (error || !data) throw new Error("ไม่พบไฟล์");
  return Buffer.from(await data.arrayBuffer());
}
