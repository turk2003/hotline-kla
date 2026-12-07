"use client";

import { useActionState } from "react";
import { adminLogin } from "@/lib/actions";

export default function AdminLogin() {
  const [state, action, pending] = useActionState(adminLogin, undefined);
  return (
    <form action={action} className="grid gap-3 max-w-sm">
      <h1 className="text-xl font-bold">PIN ผู้ดูแล</h1>
      <div>
        <label className="label" htmlFor="pin">ใส่ PIN</label>
        <input id="pin" name="pin" type="password" inputMode="numeric" autoComplete="off" required className="field" />
      </div>
      <div role="status" aria-live="polite">
        {state?.error && <p className="font-semibold text-[var(--danger)]">✕ {state.error}</p>}
      </div>
      <button className="btn btn-primary" disabled={pending}>เข้าสู่หน้าผู้ดูแล</button>
    </form>
  );
}
