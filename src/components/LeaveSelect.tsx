"use client";

import { useState, useTransition } from "react";
import { setLeave } from "@/lib/actions";

const OPTIONS = [
  ["none", "ไม่ใช่วันลา"],
  ["sick", "ลาป่วย"],
  ["personal", "ลากิจ"],
  ["vacation", "ลาพักผ่อน"],
  ["official", "ลาราชการ"],
] as const;

export function LeaveSelect(props: { workerId: string; date: string; label: string; value: string }) {
  const [pending, start] = useTransition();
  const [value, setValue] = useState(props.value);
  const [error, setError] = useState("");

  return (
    <div>
      <label className="flex items-center gap-2">
        <span className="w-16 shrink-0">{props.label}</span>
        <select
          className="field"
          value={value}
          disabled={pending}
          aria-label={`วันที่ ${props.label} ประเภทวันลา`}
          onChange={(e) => {
            const prev = value;
            const next = e.target.value;
            setValue(next);
            setError("");
            start(async () => {
              try { await setLeave(props.workerId, props.date, next); }
              catch { setValue(prev); setError("บันทึกไม่สำเร็จ ลองใหม่"); }
            });
          }}
        >
          {OPTIONS.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
        </select>
      </label>
      <p role="status" aria-live="polite" className="text-sm text-[var(--danger)]">{error}</p>
    </div>
  );
}
