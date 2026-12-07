import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { readZip } from "@/lib/documents";

// Team cookie is enforced by proxy.ts for every route except /t/*.
export async function GET(_req: Request, ctx: { params: Promise<{ run: string }> }) {
  const { run } = await ctx.params;
  if (!/^[0-9a-f-]{36}$/.test(run)) return new NextResponse("ไม่พบ", { status: 404 });
  const { data } = await db().from("document_runs").select("year, month, storage_path").eq("id", run).maybeSingle();
  if (!data) return new NextResponse("ไม่พบ", { status: 404 });
  const file = await readZip(data.storage_path);
  return new NextResponse(new Uint8Array(file), {
    headers: {
      "content-type": "application/zip",
      "content-disposition": `attachment; filename="hotline-${data.year + 543}-${String(data.month).padStart(2, "0")}.zip"`,
      "cache-control": "private, no-store",
    },
  });
}
