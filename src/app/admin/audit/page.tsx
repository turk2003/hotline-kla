import { db } from "@/lib/db";

type Row = { id: number; at: string; actor_name: string; action: string; entity: string; detail: Record<string, unknown> };

const LABEL: Record<string, string> = {
  "job.create": "ลงงานใหม่",
  "job.delete": "ลบงาน",
  "worker.add": "เพิ่มคนในชุด",
  "worker.update": "แก้ข้อมูลคนในชุด",
  "worker.move_out": "ย้ายคนออกจากชุด",
  "worker.restore": "นำคนกลับเข้าชุด",
  "worker.reorder": "เรียงลำดับคนในชุด",
  "settings.update": "แก้การตั้งค่า",
  "admin.login": "เข้าโหมดผู้ดูแล",
  "documents.generate": "สร้างชุดเอกสารรายเดือน",
  "leave.set": "บันทึกวันลา",
  "leave.clear": "ยกเลิกวันลา",
};

const fmt = new Intl.DateTimeFormat("th-TH-u-ca-buddhist", {
  timeZone: "Asia/Bangkok", dateStyle: "medium", timeStyle: "short",
});

export default async function Audit() {
  const { data } = await db().from("audit_log").select("*").order("at", { ascending: false }).limit(100);
  const rows = (data as Row[]) ?? [];
  return (
    <div className="narrow">
      <h1 className="text-xl font-bold mb-1">ประวัติการแก้ไข</h1>
      <p className="mb-3 text-[var(--muted)]">100 รายการล่าสุด</p>
      <ul className="grid gap-2">
        {rows.map((r) => (
          <li key={r.id} className="card p-3">
            <p className="font-semibold">{r.actor_name || "ไม่ระบุชื่อ"} · {LABEL[r.action] ?? r.action}</p>
            <p className="text-sm text-[var(--muted)]">{fmt.format(new Date(r.at))}</p>
            {typeof r.detail?.description === "string" && <p>{r.detail.description}</p>}
          </li>
        ))}
        {rows.length === 0 && <li>ยังไม่มีประวัติ</li>}
      </ul>
    </div>
  );
}
