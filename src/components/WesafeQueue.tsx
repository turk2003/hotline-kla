"use client";

import { useState, useTransition } from "react";
import { queueWesafe } from "@/lib/actions";

export type QueueJob = { id: string; date: string; time: string; description: string; crew: number };

export function WesafeQueue({ jobs, hasCredentials }: { jobs: QueueJob[]; hasCredentials: boolean }) {
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const all = picked.size === jobs.length && jobs.length > 0;

  function toggle(id: string) {
    setPicked((p) => { const n = new Set(p); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  }
  function send() {
    setMsg(null);
    start(async () => {
      try {
        const r = await queueWesafe([...picked]);
        if (r.ok) {
          setPicked(new Set());
          setMsg({ ok: true, text: `ส่งเข้าคิว ${r.queued} งานแล้ว ${r.started ? "บอทเริ่มทำงานแล้ว" : "บอทจะรับงานภายใน 10 นาที"}` });
        } else setMsg({ ok: false, text: r.error });
      } catch { setMsg({ ok: false, text: "ส่งเข้าคิวไม่สำเร็จ ลองใหม่" }); }
    });
  }

  if (jobs.length === 0) return <p className="card p-4 text-[var(--muted)]">ไม่มีงานที่รอส่ง</p>;
  return (
    <div>
      <label className="flex items-center gap-3 min-h-[44px] font-semibold">
        <input type="checkbox" className="size-6 accent-[var(--primary)]" checked={all}
          onChange={() => setPicked(all ? new Set() : new Set(jobs.map((j) => j.id)))} />
        เลือกทั้งหมด ({jobs.length} งาน)
      </label>
      <ul className="grid gap-2 mb-4">
        {jobs.map((j) => (
          <li key={j.id} className="card">
            <label className="flex items-start gap-3 p-3 min-h-[44px]">
              <input type="checkbox" className="size-6 mt-0.5 accent-[var(--primary)] shrink-0"
                checked={picked.has(j.id)} onChange={() => toggle(j.id)} />
              <span>
                <span className="block font-bold">{j.description}</span>
                <span className="text-[var(--muted)]">{j.date} · {j.time} น. · {j.crew} คน</span>
              </span>
            </label>
          </li>
        ))}
      </ul>
      <div className="sticky bottom-24 grid gap-2">
        <button className="btn btn-primary w-full" disabled={pending || picked.size === 0 || !hasCredentials} onClick={send}>
          {pending ? "กำลังส่งเข้าคิว…" : `ส่ง WeSafe (${picked.size} งาน)`}
        </button>
        {!hasCredentials && <p className="text-[var(--warn-ink)] font-semibold">⚠ ผู้ดูแลยังไม่ได้ตั้งรหัส WeSafe</p>}
        <p role="status" aria-live="polite" className={`font-semibold ${msg?.ok ? "text-[var(--ok-ink)]" : "text-[var(--danger)]"}`}>
          {msg && `${msg.ok ? "✓" : "✕"} ${msg.text}`}
        </p>
      </div>
    </div>
  );
}
