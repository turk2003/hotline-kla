import { db, type Settings } from "@/lib/db";
import { saveSettings } from "@/lib/actions";

export default async function SettingsPage() {
  const { data } = await db().from("settings").select("*").eq("id", 1).maybeSingle();
  const s = data as Settings;
  const rows: [keyof Settings, string, string?][] = [
    ["org_name", "ชื่อหน่วยงาน (ผปบ.)"],
    ["fea_name", "กฟส. ที่ใช้เป็นค่าเริ่มต้นของงาน"],
    ["signer_lead", "หัวหน้าชุด (ผู้ควบคุมงาน)"],
    ["signer_head", "หผ.ปบ. (ผู้เสนอ)"],
    ["signer_manager", "ผจก.กฟส. (ผู้อนุมัติ)"],
  ];
  return (
    <div className="narrow">
      <h1 className="text-xl font-bold mb-3">ตั้งค่า</h1>
      <form action={saveSettings} className="grid gap-3">
        {rows.map(([k, label]) => (
          <div key={k}>
            <label className="label" htmlFor={k}>{label}</label>
            <input id={k} name={k} defaultValue={String(s?.[k] ?? "")} className="field" />
          </div>
        ))}
        <div>
          <label className="label" htmlFor="rate_per_day">อัตราเงินเพิ่มพิเศษ (บาท/วัน)</label>
          <input id="rate_per_day" name="rate_per_day" type="number" min={0} step={1} inputMode="numeric"
            defaultValue={s?.rate_per_day ?? 150} className="field" />
        </div>
        <button className="btn btn-primary">บันทึกการตั้งค่า</button>
      </form>
    </div>
  );
}
