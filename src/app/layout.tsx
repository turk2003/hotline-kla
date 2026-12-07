import type { Metadata, Viewport } from "next";
import { Sarabun } from "next/font/google";
import Link from "next/link";
import "./globals.css";
import { db, type Settings, type Worker } from "@/lib/db";
import { getActor } from "@/lib/auth";
import { chooseActor, forgetActor } from "@/lib/actions";
import { BottomNav } from "@/components/BottomNav";

const sarabun = Sarabun({
  variable: "--font-sarabun",
  subsets: ["thai", "latin"],
  weight: ["400", "600", "700"],
});

export const metadata: Metadata = {
  title: "Hotline กฟส.แกลง",
  description: "ลงงาน Hotline ส่ง WeSafe และออกรายงานรายเดือน",
};
export const viewport: Viewport = { width: "device-width", initialScale: 1 };

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const actor = await getActor();
  const [{ data: workers }, { data: settings }] = await Promise.all([
    db().from("workers").select("*").eq("active", true).order("sort").order("created_at"),
    db().from("settings").select("*").eq("id", 1).maybeSingle(),
  ]);
  const title = (settings as Settings | null)?.org_name ?? "Hotline";

  return (
    <html lang="th" className={sarabun.variable}>
      <body className="min-h-screen">
        <header className="no-print sticky top-0 z-10 bg-[var(--primary)] text-white">
          <div className="mx-auto max-w-5xl px-3 py-2 flex items-center justify-between gap-2">
            <Link href="/" className="font-bold min-w-0 truncate min-h-[44px] flex items-center">{title}</Link>
            {actor && (
              <form action={forgetActor} className="shrink-0">
                <button
                  className="inline-flex items-center gap-1 min-h-[44px] px-3 rounded-full bg-white/15 hover:bg-white/25 font-semibold whitespace-nowrap"
                  aria-label={`ผู้ใช้ ${actor.name} กดเพื่อเปลี่ยนชื่อ`}
                >
                  {actor.name.replace(/^(นางสาว|นาง|นาย)/, "").split(" ")[0]} <span aria-hidden="true">⇄</span>
                </button>
              </form>
            )}
          </div>
        </header>
        <main className="mx-auto max-w-5xl px-4 py-4 pb-28">
          {actor || !(workers as Worker[] | null)?.length ? (
            children
          ) : (
            <section aria-labelledby="who">
              <h1 id="who" className="text-2xl font-bold mb-1">คุณคือใคร</h1>
              <p className="mb-4 text-[var(--muted)]">แตะชื่อของคุณ ระบบจะจำไว้ในเครื่องนี้ ไม่ต้องใช้รหัสผ่าน</p>
              {(workers as Worker[] | null)?.length ? (
                <ul className="grid gap-3">
                  {(workers as Worker[]).map((w) => (
                    <li key={w.id}>
                      <form action={chooseActor}>
                        <input type="hidden" name="worker_id" value={w.id} />
                        <button className="btn btn-primary w-full justify-start text-lg">{w.name}</button>
                      </form>
                    </li>
                  ))}
                </ul>
              ) : (
                <p>ยังไม่มีรายชื่อช่าง ให้ผู้ดูแลเพิ่มที่ <Link className="underline" href="/admin/roster">หน้าจัดการคนในชุด</Link></p>
              )}
            </section>
          )}
        </main>
        <BottomNav />
      </body>
    </html>
  );
}
