"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { generateDocuments } from "@/lib/actions";

export function GenerateButton({ year, month, label }: { year: number; month: number; label: string }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  const router = useRouter();
  return (
    <div>
      <button
        className="btn btn-primary w-full"
        disabled={pending}
        onClick={() => {
          setError("");
          start(async () => {
            try {
              const r = await generateDocuments(year, month);
              if (!r.ok) setError(r.error); else router.refresh();
            } catch { setError("สร้างเอกสารไม่สำเร็จ ลองใหม่"); }
          });
        }}
      >
        {pending ? "กำลังสร้างเอกสาร…" : label}
      </button>
      <p role="status" aria-live="polite" className="text-[var(--danger)] font-semibold">{error && `✕ ${error}`}</p>
    </div>
  );
}
