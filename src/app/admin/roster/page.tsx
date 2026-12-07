import { db, type Worker } from "@/lib/db";
import { addWorker, moveWorker, setWorkerActive, updateWorker } from "@/lib/actions";

export default async function Roster() {
  const { data } = await db().from("workers").select("*").order("sort").order("created_at");
  const all = (data as Worker[]) ?? [];
  const active = all.filter((w) => w.active);
  const out = all.filter((w) => !w.active);

  return (
    <div className="narrow">
      <h1 className="text-xl font-bold mb-1">คนในชุด</h1>
      <p className="mb-4 text-[var(--muted)]">
        “ย้ายออก” ไม่ลบข้อมูล งานและรายงานเดือนเก่ายังแสดงชื่อเดิม แต่จะไม่ขึ้นในรายชื่อลงงานใหม่
      </p>

      <ul className="grid gap-3">
        {active.map((w, i) => (
          <li key={w.id} className="card p-3">
            <form action={updateWorker} className="grid gap-2">
              <input type="hidden" name="id" value={w.id} />
              <div>
                <label className="label" htmlFor={`n-${w.id}`}>{i + 1}. ชื่อ-สกุล</label>
                <input id={`n-${w.id}`} name="name" defaultValue={w.name} required className="field" />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="label" htmlFor={`e-${w.id}`}>เลขประจำตัว</label>
                  <input id={`e-${w.id}`} name="employee_no" defaultValue={w.employee_no} inputMode="numeric" className="field" />
                </div>
                <div>
                  <label className="label" htmlFor={`p-${w.id}`}>ตำแหน่ง</label>
                  <input id={`p-${w.id}`} name="position" defaultValue={w.position} placeholder="พชง.4" className="field" />
                </div>
              </div>
              <button className="btn btn-primary">บันทึก</button>
            </form>
            <div className="flex gap-2 mt-2 flex-wrap">
              <form action={moveWorker}>
                <input type="hidden" name="id" value={w.id} /><input type="hidden" name="dir" value="up" />
                <button className="btn" disabled={i === 0} aria-label={`เลื่อน ${w.name} ขึ้น`}>↑ ขึ้น</button>
              </form>
              <form action={moveWorker}>
                <input type="hidden" name="id" value={w.id} /><input type="hidden" name="dir" value="down" />
                <button className="btn" disabled={i === active.length - 1} aria-label={`เลื่อน ${w.name} ลง`}>↓ ลง</button>
              </form>
              <form action={setWorkerActive}>
                <input type="hidden" name="id" value={w.id} /><input type="hidden" name="active" value="false" />
                <button className="btn btn-danger">ย้ายออกจากชุด</button>
              </form>
            </div>
          </li>
        ))}
      </ul>

      <h2 className="text-lg font-bold mt-6 mb-2">เพิ่มคนใหม่</h2>
      <form action={addWorker} className="grid gap-2 card p-3">
        <div>
          <label className="label" htmlFor="new-name">ชื่อ-สกุล</label>
          <input id="new-name" name="name" required className="field" placeholder="นายสมชาย ใจดี" />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="label" htmlFor="new-emp">เลขประจำตัว</label>
            <input id="new-emp" name="employee_no" inputMode="numeric" className="field" />
          </div>
          <div>
            <label className="label" htmlFor="new-pos">ตำแหน่ง</label>
            <input id="new-pos" name="position" className="field" placeholder="พชง.3" />
          </div>
        </div>
        <button className="btn btn-primary">+ เพิ่มเข้าชุด</button>
      </form>

      {out.length > 0 && (
        <>
          <h2 className="text-lg font-bold mt-6 mb-2">ย้ายออกแล้ว</h2>
          <ul className="grid gap-2">
            {out.map((w) => (
              <li key={w.id} className="flex items-center justify-between gap-2 card p-3">
                <span>{w.name} <span className="text-[var(--muted)]">{w.position}</span></span>
                <form action={setWorkerActive}>
                  <input type="hidden" name="id" value={w.id} /><input type="hidden" name="active" value="true" />
                  <button className="btn">นำกลับเข้าชุด</button>
                </form>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
