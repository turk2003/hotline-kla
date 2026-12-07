"use client";

import { useActionState } from "react";
import { saveWesafeCredentials } from "@/lib/actions";

export function WesafeCredentialsForm({ username, hasPassword }: { username: string; hasPassword: boolean }) {
  const [state, action, pending] = useActionState(saveWesafeCredentials, undefined);
  return (
    <form action={action} className="grid gap-3">
      <div>
        <label className="label" htmlFor="username">รหัสพนักงาน (ชื่อผู้ใช้ WeSafe)</label>
        <input id="username" name="username" defaultValue={username} className="field" autoComplete="off" required />
      </div>
      <div>
        <label className="label" htmlFor="password">รหัสผ่าน {hasPassword && <span className="text-[var(--muted)]">(เว้นว่าง = ใช้รหัสเดิม)</span>}</label>
        <input id="password" name="password" type="password" className="field" autoComplete="new-password" />
      </div>
      <button className="btn btn-primary" disabled={pending}>{pending ? "กำลังบันทึก…" : "บันทึก"}</button>
      <p role="status" aria-live="polite" className={`font-semibold ${state?.error ? "text-[var(--danger)]" : "text-[var(--ok-ink)]"}`}>
        {state?.error ? `✕ ${state.error}` : state?.ok ? "✓ บันทึกแล้ว" : ""}
      </p>
    </form>
  );
}
