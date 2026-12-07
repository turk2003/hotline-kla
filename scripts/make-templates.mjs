// Builds templates/*.xlsx from the user's original report files, keeping only the sheet we use
// and blanking every personal cell. Run once; the output is committed.
// Usage: node scripts/make-templates.mjs "<folder with the original files>"
import ExcelJS from "exceljs";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readdirSync, writeFileSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { finalizeXlsx } from "../src/lib/xlsx/common.ts";

const folder = process.argv[2];
if (!folder) throw new Error("pass the folder with the original files");
const find = (prefix) => join(folder, readdirSync(folder).find((f) => f.startsWith(prefix) && !f.startsWith("~")));

async function keepOnly(srcPath, sheetName, blank, outName, setup = {}) {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(srcPath);
  for (const ws of [...wb.worksheets]) if (ws.name !== sheetName) wb.removeWorksheet(ws.id);
  const ws = wb.getWorksheet(sheetName);
  ws.name = "template";
  for (const addr of blank) ws.getCell(addr).value = null;
  ws.pageSetup = { ...ws.pageSetup, paperSize: 9, fitToPage: true, fitToWidth: 1, fitToHeight: 0, scale: undefined, horizontalDpi: undefined, ...setup };
  const buf = Buffer.from(await wb.xlsx.writeBuffer());
  writeFileSync(join("templates", outName), await finalizeXlsx(readFileSync(srcPath), buf));
  console.log("wrote templates/" + outName);
}

const range = (col, a, b) => Array.from({ length: b - a + 1 }, (_, i) => `${col}${a + i}`);

// 6) summary of payments: data rows 12..18 (A..F), month/unit text is rewritten at generation time
await keepOnly(find("6)"), "Sheet1",
  ["A", "B", "C", "D", "E", "F"].flatMap((c) => range(c, 12, 18)),
  "6-summary.xlsx");

// 1) payment voucher: first sheet of the vendor workbook; clear payee fields
await keepOnly(find("1)"), (await (async () => { const w = new ExcelJS.Workbook(); await w.xlsx.readFile(find("1)")); return w.worksheets[0].name; })()),
  ["E2", "E3", "C12", "L12", "K1", "D1", "G1"], "1-voucher.xlsx");

// 4) per-worker report: legacy .xls, converted once with LibreOffice, one sheet kept
const tmp = mkdtempSync(join(tmpdir(), "tpl-"));
execFileSync("/Applications/LibreOffice.app/Contents/MacOS/soffice",
  ["--headless", "--convert-to", "xlsx", "--outdir", tmp, find("4)")], { stdio: "ignore" });
const converted = join(tmp, readdirSync(tmp).find((f) => f.endsWith(".xlsx")));
const cell = (r, c) => { let s = ""; c += 1; while (c > 0) { s = String.fromCharCode(65 + ((c - 1) % 26)) + s; c = Math.floor((c - 1) / 26); } return s + (r + 1); };
const blank4 = [cell(1, 16), cell(5, 6), cell(5, 18), cell(5, 27), cell(40, 24), cell(41, 24), cell(41, 29), cell(45, 1), cell(45, 22)];
for (let r = 9; r <= 39; r++) for (const c of [0, 3, 7, 24, 28]) blank4.push(cell(r, c));
await keepOnly(converted, "พี่ต้อง", blank4, "4-worker-report.xlsx");

// 4b) exceljs drops DrawingML shapes (logo, underlines under the fields). Keep the sheet's drawing part
// from the LibreOffice-converted file; worker-report.ts injects it into every generated sheet.
import JSZip from "jszip";
{
  const z = await JSZip.loadAsync(readFileSync(converted));
  const wbXml = await z.file("xl/workbook.xml").async("string");
  const relsXml = await z.file("xl/_rels/workbook.xml.rels").async("string");
  const rid = new RegExp('<sheet name="พี่ต้อง"[^>]*r:id="([^"]+)"').exec(wbXml)[1];
  const target = new RegExp(`<Relationship [^>]*Id="${rid}"[^>]*Target="([^"]+)"|<Relationship [^>]*Target="([^"]+)"[^>]*Id="${rid}"`).exec(relsXml);
  const sheetFile = (target[1] ?? target[2]).split("/").pop();
  const sheetRels = await z.file(`xl/worksheets/_rels/${sheetFile}.rels`).async("string");
  const drawing = /Target="\.\.\/drawings\/([^"]+)"/.exec(sheetRels)[1];
  writeFileSync("templates/4-drawing.xml", await z.file(`xl/drawings/${drawing}`).async("string"));
  console.log("wrote templates/4-drawing.xml");
}
