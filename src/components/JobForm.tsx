"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createJob } from "@/lib/actions";
import { buildDescription } from "@/lib/job-text";

type W = { id: string; name: string; position: string };
const OTHER = "__other__";

export function JobForm(props: {
  workers: W[];
  jobTypes: string[];
  substations: string[];
  feas: string[];
  defaultFea: string;
  defaultDate: string;
  defaultTime: string;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [date, setDate] = useState(props.defaultDate);
  const [time, setTime] = useState(props.defaultTime);
  const [type, setType] = useState(props.jobTypes[0] ?? OTHER);
  const [custom, setCustom] = useState("");
  const [circuit, setCircuit] = useState("");
  const [subSel, setSubSel] = useState(props.substations[0] ?? OTHER);
  const [subCustom, setSubCustom] = useState("");
  const [feaSel, setFeaSel] = useState(
    props.feas.includes(props.defaultFea) ? props.defaultFea : (props.feas[0] ?? OTHER),
  );
  const [feaCustom, setFeaCustom] = useState("");
  const [picked, setPicked] = useState<Set<string>>(new Set(props.workers.map((w) => w.id)));
  const [error, setError] = useState("");
  const [dup, setDup] = useState(false);

  const jobType = type === OTHER ? custom : type;
  const substation = subSel === OTHER ? subCustom : subSel;
  const fea = feaSel === OTHER ? feaCustom : feaSel;
  const preview = buildDescription({ job_type: jobType || "…", circuit, substation });

  function toggle(id: string) {
    const next = new Set(picked);
    if (next.has(id)) next.delete(id); else next.add(id);
    setPicked(next);
  }

  function submit(force: boolean) {
    setError("");
    start(async () => {
      const r = await createJob({
        job_date: date, start_time: time, job_type: jobType, circuit, substation, fea,
        worker_ids: [...picked], force,
      });
      if (r.ok) router.push(`/?d=${r.date}`);
      else if ("duplicate" in r) setDup(true);
      else setError(r.error);
    });
  }

  return (
    <form
      onSubmit={(e) => { e.preventDefault(); setDup(false); submit(false); }}
      className="grid gap-4"
    >
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="label" htmlFor="date">วันที่</label>
          <input id="date" type="date" required className="field" value={date} onChange={(e) => setDate(e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="time">เวลาเริ่ม</label>
          <input id="time" type="time" required className="field" value={time} onChange={(e) => setTime(e.target.value)} />
        </div>
      </div>

      <div>
        <label className="label" htmlFor="type">ชนิดงาน</label>
        <select id="type" className="field" value={type} onChange={(e) => setType(e.target.value)}>
          {props.jobTypes.map((t) => <option key={t} value={t}>{t}</option>)}
          <option value={OTHER}>อื่น ๆ (พิมพ์เอง)</option>
        </select>
        {type === OTHER && (
          <input aria-label="ชนิดงาน (พิมพ์เอง)" className="field mt-2" value={custom}
            onChange={(e) => setCustom(e.target.value)} placeholder="พิมพ์ชนิดงาน" required />
        )}
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="label" htmlFor="circuit">วงจร</label>
          <input id="circuit" className="field" inputMode="text" placeholder="เช่น 10 หรือ 1/6" value={circuit} onChange={(e) => setCircuit(e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="sub">สถานีไฟฟ้า (สฟฟ.)</label>
          <select id="sub" className="field" value={subSel} onChange={(e) => setSubSel(e.target.value)}>
            {props.substations.map((t) => <option key={t} value={t}>{t}</option>)}
            <option value={OTHER}>อื่น ๆ (พิมพ์เอง)</option>
          </select>
        </div>
      </div>

      {subSel === OTHER && (
        <input aria-label="สถานีไฟฟ้า (พิมพ์เอง)" className="field" value={subCustom}
          onChange={(e) => setSubCustom(e.target.value)} placeholder="พิมพ์ชื่อ สฟฟ." required />
      )}

      <div>
        <label className="label" htmlFor="fea">กฟส.</label>
        <select id="fea" className="field" value={feaSel} onChange={(e) => setFeaSel(e.target.value)}>
          {props.feas.map((t) => <option key={t} value={t}>{t}</option>)}
          <option value={OTHER}>อื่น ๆ (พิมพ์เอง)</option>
        </select>
        {feaSel === OTHER && (
          <input aria-label="กฟส. (พิมพ์เอง)" className="field mt-2" value={feaCustom}
            onChange={(e) => setFeaCustom(e.target.value)} placeholder="พิมพ์ชื่อ กฟส." required />
        )}
      </div>

      <fieldset>
        <legend className="label">ช่างที่ไป ({picked.size}/{props.workers.length} คน)</legend>
        <p className="text-sm text-[var(--muted)] mb-2">ติ๊กทุกคนไว้ให้แล้ว เอาคนที่ไม่ได้ไปออก</p>
        <ul className="grid gap-2">
          {props.workers.map((w) => (
            <li key={w.id}>
              <label className="chip card flex items-center gap-3 px-3 cursor-pointer has-[:checked]:border-[var(--primary)] has-[:checked]:bg-[var(--primary-soft)]">
                <input type="checkbox" className="size-6" checked={picked.has(w.id)} onChange={() => toggle(w.id)} />
                <span className="flex-1">{w.name}</span>
                <span className="text-sm text-[var(--muted)]">{w.position}</span>
              </label>
            </li>
          ))}
        </ul>
      </fieldset>

      <p className="card border-dashed p-3">
        <span className="text-sm text-[var(--muted)]">ข้อความที่จะบันทึก</span><br />{preview}
      </p>

      <div role="status" aria-live="polite">
        {error && <p className="font-semibold text-[var(--danger)]">✕ {error}</p>}
        {dup && (
          <div className="bg-[var(--warn-bg)] text-[var(--warn-ink)] rounded-xl p-3 border border-[var(--accent)]">
            <p className="font-semibold">⚠ มีงานแบบเดียวกันในวันนี้แล้ว</p>
            <p className="mb-2">ถ้าเป็นงานคนละรอบจริง ๆ ให้กดบันทึกซ้ำ</p>
            <button type="button" className="btn" disabled={pending} onClick={() => submit(true)}>บันทึกซ้ำอีกครั้ง</button>
          </div>
        )}
      </div>

      <button className="btn btn-primary text-lg w-full" disabled={pending || picked.size === 0}>
        {pending ? "กำลังบันทึก…" : "บันทึกงาน"}
      </button>
    </form>
  );
}
