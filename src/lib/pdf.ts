import PDFDocument from "pdfkit";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { MonthReport } from "./month.ts";
import { thaiMonthName, formatThaiDate } from "./date.ts";
import { bahtText } from "./baht-text.ts";
import { positionLong, type DocContext } from "./xlsx/context.ts";

// PDF documents 3 (leave), 5 (daily) and the memo, drawn directly with pdfkit and TH Sarabun New.
// No browser is needed, so this runs the same on a laptop, on Vercel and in CI.

const SHORT = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];
const MM = 72 / 25.4;
const mm = (n: number) => n * MM;
const nf = new Intl.NumberFormat("th-TH");
const dash = (n: number) => (n === 0 ? "-" : String(n));

function fonts(dir: string) {
  return {
    regular: readFileSync(join(dir, "THSarabunNew.ttf")),
    bold: readFileSync(join(dir, "THSarabunNew-Bold.ttf")),
  };
}

type Col = { w: number; align?: "left" | "center" | "right" }; // w in mm; 0 = fill

function newDoc(dir: string) {
  const f = fonts(dir);
  const doc = new PDFDocument({ size: "A4", margins: { top: mm(14), bottom: mm(14), left: mm(16), right: mm(16) }, font: f.regular as never });
  doc.registerFont("R", f.regular as never);
  doc.registerFont("B", f.bold as never);
  const chunks: Buffer[] = [];
  doc.on("data", (c: Buffer) => chunks.push(c));
  const done = new Promise<Buffer>((res) => doc.on("end", () => res(Buffer.concat(chunks))));
  return { doc, done };
}

function widths(cols: Col[], total: number): number[] {
  const fixed = cols.reduce((s, c) => s + c.w, 0);
  return cols.map((c) => (c.w || total - fixed));
}

// Draws one bordered table row; returns the new y. Breaks to a new page (redrawing the header) when needed.
function drawRow(doc: PDFKit.PDFDocument, y: number, cols: Col[], cells: string[], opts: { bold?: boolean; size?: number; header?: () => number } = {}): number {
  const left = doc.page.margins.left;
  const total = doc.page.width - left - doc.page.margins.right;
  const ws = widths(cols, total / MM).map(mm);
  doc.font(opts.bold ? "B" : "R").fontSize(opts.size ?? 16);
  const pad = mm(1.5);
  const h = Math.max(mm(8), ...cells.map((c, i) => doc.heightOfString(c, { width: ws[i] - pad * 2 }) + mm(1)));
  if (y + h > doc.page.height - doc.page.margins.bottom) {
    doc.addPage();
    y = doc.page.margins.top;
    if (opts.header) y = opts.header();
    doc.font(opts.bold ? "B" : "R").fontSize(opts.size ?? 16);
  }
  let x = left;
  cells.forEach((c, i) => {
    doc.rect(x, y, ws[i], h).lineWidth(0.6).stroke("#000");
    doc.fillColor("#000").text(c, x + pad, y + mm(0.5), { width: ws[i] - pad * 2, align: cols[i].align ?? "left", lineBreak: true });
    x += ws[i];
  });
  return y + h;
}

function title(doc: PDFKit.PDFDocument, line1: string, line2: string): number {
  doc.font("B").fontSize(18).text(line1, { align: "center" });
  doc.font("R").fontSize(16).text(line2, { align: "center" });
  return doc.y + mm(3);
}

export async function buildLeavePdf(r: MonthReport, ctx: DocContext, dir: string): Promise<Buffer> {
  const { doc, done } = newDoc(dir);
  const cols: Col[] = [
    { w: 8, align: "center" }, { w: 40 }, { w: 26, align: "center" },
    { w: 15, align: "center" }, { w: 15, align: "center" }, { w: 15, align: "center" }, { w: 15, align: "center" },
    { w: 28, align: "center" }, { w: 0 },
  ];
  const head = ["ที่", "ชื่อผู้ปฏิบัติงาน", "ตำแหน่ง", "วันลา\nป่วย", "วันลา\nกิจ", "วันลา\nพักผ่อน", "วันลา\nราชการ", "วันปฏิบัติงาน", "หมายเหตุ"];
  const range = `1-${r.daysInMonth} ${SHORT[r.month - 1]} ${r.year + 543}`.replace(/ /g, "\u00a0");
  let y = title(doc, `รายงานการปฏิบัติงานประจำเดือน ${thaiMonthName(r.month)} ${r.year + 543}`, ctx.orgName);
  y = drawRow(doc, y, cols, head, { bold: true, size: 14 });
  r.workers.forEach((w, i) => {
    y = drawRow(doc, y, cols, [
      `${i + 1}.`, w.worker.name, positionLong(w.worker.position),
      dash(w.leave.sick), dash(w.leave.personal), dash(w.leave.vacation), dash(w.leave.official), range, "",
    ], { size: 14 });
  });
  y += mm(12);
  const sx = mm(16 + 90);
  doc.font("R").fontSize(16);
  for (const line of ["(ลงชื่อ)............................................ผู้บังคับบัญชาชั้นต้น", `(${ctx.signerLead || "............................................"})`, "........../............../.........."]) {
    doc.text(line, sx, y, { width: doc.page.width - sx - mm(16), align: "center" });
    y = doc.y;
  }
  doc.end();
  return done;
}

export async function buildDailyPdf(r: MonthReport, ctx: DocContext, dir: string): Promise<Buffer> {
  const { doc, done } = newDoc(dir);
  const cols: Col[] = [{ w: 14, align: "center" }, { w: 0 }, { w: 34, align: "center" }, { w: 26, align: "center" }];
  const head = ["วันที่", "รายการปฏิบัติงาน", "สถานที่ปฏิบัติงาน", "จำนวนผู้ปฏิบัติงาน"];
  const header = () => drawRow(doc, doc.page.margins.top, cols, head, { bold: true });
  let y = title(doc, `รายละเอียดงานประจำวัน เดือน ${thaiMonthName(r.month)} ${r.year + 543}`, ctx.orgName);
  y = drawRow(doc, y, cols, head, { bold: true });
  for (const d of r.days) {
    y = drawRow(doc, y, cols, [String(Number(d.date.slice(8))), d.text, d.place, `${d.crewCount}คน`], { header });
  }
  doc.end();
  return done;
}

export async function buildMemoPdf(r: MonthReport, ctx: DocContext, dir: string, issuedIso: string): Promise<Buffer> {
  const { doc, done } = newDoc(dir);
  const L = doc.page.margins.left;
  const W = doc.page.width - L - doc.page.margins.right;
  doc.font("R").fontSize(16);
  const two = (a: string, b: string) => {
    const y = doc.y;
    doc.text(a, L, y, { width: W / 2, align: "left" });
    const y2 = doc.y;
    doc.text(b, L + W / 2, y, { width: W / 2, align: "right" });
    doc.y = Math.max(y2, doc.y);
  };
  const p = (t: string, o: { indent?: number; gap?: number } = {}) => {
    doc.text(t, L + (o.indent ?? 0), doc.y, { width: W - (o.indent ?? 0) });
    doc.moveDown(o.gap ?? 0.15);
  };
  const sign = (name: string, role: string) => {
    doc.moveDown(1.2);
    const x = L + mm(90);
    doc.text(`(${name || "............................................"})`, x, doc.y, { width: W - mm(90), align: "center" });
    doc.text(role, x, doc.y, { width: W - mm(90), align: "center" });
  };
  const total = nf.format(r.totalAmount);

  two(`จาก ${ctx.orgName}`, `ถึง ${ctx.feaName}`);
  two("เลขที่ ………………", `วันที่ ${formatThaiDate(issuedIso)}`);
  p("เรื่อง ขออนุมัติเบิกจ่ายเงินเพิ่มพิเศษสำหรับฮอทไลน์ ฮอทสติ๊ก 22 เควี");
  p(`เรียน ผจก.${ctx.feaName}`);
  p(
    `ด้วย ฮอทไลน์${ctx.feaName} ขออนุมัติเบิกจ่ายเงินเพิ่มพิเศษ สำหรับฮอทไลน์ ฮอทสติ๊ก 22 เควี ประจำเดือน ${thaiMonthName(r.month)} ${r.year + 543} จำนวน ${r.workers.length} คน จำนวนเงินที่ขออนุมัติเพิ่มพิเศษสำหรับฮอทไลน์ รวม ${total} บาท โดยมีรายละเอียดดังนี้`,
    { indent: mm(15) },
  );
  for (const w of r.workers) {
    p(`•  ${w.worker.name} เลขประจำตัว ${w.worker.employee_no} ${w.worker.position} ${ctx.orgName} เป็นเงิน ${nf.format(w.amount)} บาท`, { indent: mm(8), gap: 0 });
  }
  doc.moveDown(0.3);
  p(`รวมเป็นจำนวนเงินทั้งสิ้น ${total} บาท`);
  p("จึงเรียนมาเพื่อโปรดพิจารณาอนุมัติต่อไป", { indent: mm(15) });
  sign(ctx.signerHead, `หผ.ปบ.${ctx.feaName}`);
  doc.moveDown(1.5);
  p(`อนุมัติเบิกจ่ายเงินเพิ่มพิเศษสำหรับฮอทไลน์ ฮอทสติ๊ก 22 เควี จำนวนเงิน ${total} บาท`);
  p(`(${bahtText(r.totalAmount)})`);
  sign(ctx.signerManager, `ผจก.${ctx.feaName}`);
  doc.end();
  return done;
}
