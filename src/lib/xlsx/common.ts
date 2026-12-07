import JSZip from "jszip";

// exceljs rewrites xl/styles.xml and replaces the workbook's default font (e.g. Cordia New 14)
// with Calibri 11. Column widths are measured in that font, so the layout drifts and tables spill
// off the page. Copy the template's default font back into the output.
const FIRST_FONT = /(<fonts[^>]*>\s*)(<font>[\s\S]*?<\/font>|<font\/>)/;

export async function finalizeXlsx(
  templateBuf: Buffer | Uint8Array,
  outBuf: Buffer | Uint8Array,
  opts: { scale?: number } = {},
): Promise<Buffer> {
  const tpl = await JSZip.loadAsync(templateBuf);
  const tplStyles = await tpl.file("xl/styles.xml")!.async("string");
  const first = FIRST_FONT.exec(tplStyles)?.[2];
  const out = await JSZip.loadAsync(outBuf);
  if (opts.scale) {
    // exceljs writes horizontalDpi="4294967295" and its own defaults; use a clean A4 portrait setup.
    for (const f of Object.keys(out.files).filter((n) => /^xl\/worksheets\/sheet\d+\.xml$/.test(n))) {
      const xml = await out.file(f)!.async("string");
      out.file(f, xml.replace(/<pageSetup[^>]*\/>/, `<pageSetup paperSize="9" scale="${opts.scale}" orientation="portrait"/>`));
    }
    // exceljs also mangles print areas into $$A$1 / $A1 forms: write plain absolute references.
    const wbXml = await out.file("xl/workbook.xml")!.async("string");
    out.file("xl/workbook.xml", wbXml.replace(
      /(<definedName name="_xlnm\.Print_Area"[^>]*>)([^<]*)(<)/g,
      (_m, open, ref: string, close) =>
        open + ref.replace(/\$+/g, "").replace(/([A-Z]+)(\d+)/g, "$$$1$$$2") + close,
    ));
  }
  if (first) {
    const styles = await out.file("xl/styles.xml")!.async("string");
    out.file("xl/styles.xml", styles.replace(FIRST_FONT, (_m, head) => head + first));
  }
  return Buffer.from(await out.generateAsync({ type: "nodebuffer", compression: "DEFLATE" }));
}

const REL_NS = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";

// Put the same drawing (shapes exceljs cannot round-trip) on every worksheet of the package.
export async function injectDrawing(buf: Buffer | Uint8Array, drawingXml: string): Promise<Buffer> {
  const zip = await JSZip.loadAsync(buf);
  let types = await zip.file("[Content_Types].xml")!.async("string");
  const sheets = Object.keys(zip.files).filter((f) => /^xl\/worksheets\/sheet\d+\.xml$/.test(f));
  for (const f of sheets) {
    const n = /sheet(\d+)\.xml$/.exec(f)![1];
    let xml = await zip.file(f)!.async("string");
    if (!/xmlns:r=/.test(xml)) xml = xml.replace(/<worksheet /, `<worksheet xmlns:r="${REL_NS}" `);
    const tag = '<drawing r:id="rIdHotlineDrawing"/>';
    // schema order: ... pageSetup, headerFooter, ..., drawing, legacyDrawing, tableParts
    if (/<\/headerFooter>|<headerFooter[^>]*\/>/.test(xml)) xml = xml.replace(/(<\/headerFooter>|<headerFooter[^>]*\/>)/, `$1${tag}`);
    else if (/<pageSetup[^>]*\/>/.test(xml)) xml = xml.replace(/(<pageSetup[^>]*\/>)/, `$1${tag}`);
    else xml = xml.replace(/<\/worksheet>/, `${tag}</worksheet>`);
    zip.file(f, xml);

    const relsPath = `xl/worksheets/_rels/sheet${n}.xml.rels`;
    const rel = `<Relationship Id="rIdHotlineDrawing" Type="${REL_NS}/drawing" Target="../drawings/drawingHotline${n}.xml"/>`;
    const existing = zip.file(relsPath);
    zip.file(relsPath, existing
      ? (await existing.async("string")).replace("</Relationships>", rel + "</Relationships>")
      : `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${rel}</Relationships>`);
    zip.file(`xl/drawings/drawingHotline${n}.xml`, drawingXml);
    types = types.replace("</Types>", `<Override PartName="/xl/drawings/drawingHotline${n}.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/></Types>`);
  }
  zip.file("[Content_Types].xml", types);
  return Buffer.from(await zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" }));
}
