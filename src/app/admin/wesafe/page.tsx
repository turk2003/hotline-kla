import { db } from "@/lib/db";
import { WesafeCredentialsForm } from "@/components/WesafeCredentialsForm";

export const dynamic = "force-dynamic";

export default async function AdminWesafe() {
  const [{ data: cred }, { data: runs }] = await Promise.all([
    db().from("wesafe_credentials").select("username, updated_at").maybeSingle(),
    db().from("wesafe_runs").select("*").order("started_at", { ascending: false }).limit(10),
  ]);
  const fmt = new Intl.DateTimeFormat("th-TH-u-ca-buddhist", { timeZone: "Asia/Bangkok", dateStyle: "short", timeStyle: "short" });
  const keyOk = Buffer.from(process.env.WESAFE_KEY ?? "", "base64").length === 32;
  return (
    <div className="narrow grid gap-6">
      <div>
        <h1 className="text-xl font-bold mb-1">รหัส WeSafe</h1>
        <p className="text-[var(--muted)]">บอทใช้บัญชีนี้เข้า WeSafe รหัสผ่านถูกเข้ารหัสก่อนเก็บ และไม่แสดงกลับมา การไฟฟ้า = แกลง และประเภทงาน = hotline ตั้งไว้ในบอทแล้ว</p>
      </div>
      {!keyOk && <p className="bg-[var(--warn-bg)] text-[var(--warn-ink)] rounded-lg p-3 font-semibold">⚠ ยังไม่ได้ตั้ง WESAFE_KEY ในเซิร์ฟเวอร์ บันทึกรหัสผ่านไม่ได้</p>}
      <div className="card p-4"><WesafeCredentialsForm username={cred?.username ?? ""} hasPassword={!!cred} /></div>
      <section>
        <h2 className="text-lg font-bold mb-2">การทำงานของบอทล่าสุด</h2>
        {(runs ?? []).length === 0 ? <p className="text-[var(--muted)]">ยังไม่เคยรัน</p> : (
          <ul className="grid gap-2">
            {runs!.map((r) => (
              <li key={r.id} className="card p-3">
                <p className="font-semibold">{fmt.format(new Date(r.started_at))} · {r.mode === "live" ? "ส่งจริง" : "ทดลอง (ไม่กดบันทึก)"}</p>
                <p className="text-[var(--muted)]">ส่งแล้ว {r.sent} · ต้องตรวจ {r.review}{r.note ? ` · ${r.note}` : ""}</p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
