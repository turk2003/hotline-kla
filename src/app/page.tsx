import Link from "next/link";
import { db, type Job, type Worker } from "@/lib/db";
import { formatThaiDate, formatThaiMonth, isIsoDate, monthGrid, shiftMonth, todayBangkok } from "@/lib/date";
import { monthRange } from "@/lib/month";
import { deleteJob } from "@/lib/actions";

const STATUS: Record<Job["wesafe_status"], { label: string; cls: string }> = {
  pending: { label: "○ ยังไม่ส่ง WeSafe", cls: "text-[var(--muted)]" },
  sending: { label: "◔ กำลังส่ง WeSafe", cls: "text-[var(--primary)]" },
  sent: { label: "✓ ส่ง WeSafe แล้ว", cls: "text-[var(--ok-ink)]" },
  review: { label: "⚠ ต้องตรวจสอบ", cls: "text-[var(--warn-ink)]" },
};
const WEEKDAYS = ["อา", "จ", "อ", "พ", "พฤ", "ศ", "ส"];

export default async function Home({ searchParams }: PageProps<"/">) {
  const sp = await searchParams;
  const today = todayBangkok();
  const rawD = typeof sp.d === "string" ? sp.d : "";
  const rawM = typeof sp.m === "string" && /^\d{4}-\d{2}$/.test(sp.m) ? sp.m : "";

  // Selected day decides the month; ?m= alone picks that month (today if it is the current one).
  let selected = isIsoDate(rawD) ? rawD : "";
  const monthKey = selected ? selected.slice(0, 7) : rawM || today.slice(0, 7);
  if (!selected) selected = monthKey === today.slice(0, 7) ? today : `${monthKey}-01`;
  const [year, month] = monthKey.split("-").map(Number);
  const { from, to } = monthRange(year, month);

  const [{ data: jobs }, { data: workers }] = await Promise.all([
    db().from("jobs").select("*, job_workers(worker_id)")
      .gte("job_date", from).lte("job_date", to).is("deleted_at", null)
      .order("start_time").order("created_at"),
    db().from("workers").select("*"),
  ]);
  const names = new Map(((workers as Worker[] | null) ?? []).map((w) => [w.id, w.name.replace(/^(นางสาว|นาง|นาย)/, "")]));
  const byDate = new Map<string, Job[]>();
  for (const j of (jobs as Job[] | null) ?? []) byDate.set(j.job_date, [...(byDate.get(j.job_date) ?? []), j]);
  const dayJobs = byDate.get(selected) ?? [];

  return (
    <>
      <nav aria-label="เลือกเดือน" className="flex items-center gap-2 mb-3">
        <Link className="btn px-3 shrink-0" href={`/?m=${shiftMonth(year, month, -1)}`} aria-label="เดือนก่อนหน้า">‹</Link>
        <h1 className="flex-1 text-center text-xl font-bold">{formatThaiMonth(year, month)}</h1>
        <Link className="btn px-3 shrink-0" href={`/?m=${shiftMonth(year, month, 1)}`} aria-label="เดือนถัดไป">›</Link>
      </nav>
      {monthKey !== today.slice(0, 7) && (
        <p className="mb-2 text-center"><Link className="inline-flex items-center min-h-[44px] px-3 underline font-semibold text-[var(--primary)]" href="/">กลับไปเดือนนี้</Link></p>
      )}

      <div className="cal" role="grid" aria-label={`ปฏิทิน ${formatThaiMonth(year, month)}`}>
        {WEEKDAYS.map((w) => <div key={w} className="cal-head" role="columnheader">{w}</div>)}
        {monthGrid(year, month).flat().map((iso, i) => {
          if (!iso) return <div key={`pad-${i}`} role="gridcell" aria-hidden="true" />;
          const list = byDate.get(iso) ?? [];
          const day = Number(iso.slice(8));
          const label = `${formatThaiDate(iso)}${list.length ? ` มี ${list.length} งาน` : " ไม่มีงาน"}${iso === today ? " (วันนี้)" : ""}`;
          return (
            <Link
              key={iso}
              role="gridcell"
              href={`/?d=${iso}`}
              aria-label={label}
              aria-current={iso === selected ? "date" : undefined}
              className={`cal-cell ${iso === today ? "cal-today" : ""}`}
            >
              <span className="cal-num">{day}</span>
              {list.length > 0 && <span className="cal-count" aria-hidden="true">{list.length}</span>}
              {list.slice(0, 2).map((j) => <span key={j.id} className="cal-chip" aria-hidden="true">{j.description}</span>)}
              {list.length > 2 && <span className="cal-chip" aria-hidden="true">+{list.length - 2} งาน</span>}
            </Link>
          );
        })}
      </div>

      <section aria-labelledby="day-title" className="mt-5">
        <div className="flex items-center justify-between gap-3 mb-3">
          <div className="min-w-0">
            <h2 id="day-title" className="text-lg font-bold">{formatThaiDate(selected)}</h2>
            <p className="text-[var(--muted)]">{selected === today && <span className="badge mr-2">วันนี้</span>}{dayJobs.length} งาน</p>
          </div>
          <Link href={`/jobs/new?d=${selected}`} className="btn btn-primary shrink-0">+ ลงงานวันนี้</Link>
        </div>

        {dayJobs.length === 0 ? (
          <p className="card p-4 text-[var(--muted)]">ยังไม่มีงานในวันนี้ แตะ “+ ลงงานวันนี้” เพื่อเพิ่ม</p>
        ) : (
          <ul className="grid gap-3">
            {dayJobs.map((j) => {
              const st = STATUS[j.wesafe_status];
              const crew = j.job_workers.map((x) => names.get(x.worker_id) ?? "?");
              return (
                <li key={j.id} className="card p-4">
                  <div className="flex justify-between gap-3">
                    <p className="font-bold">{j.description}</p>
                    <p className="text-[var(--muted)] whitespace-nowrap">{j.start_time.slice(0, 5)} น.</p>
                  </div>
                  <p className="text-[var(--muted)]">{j.fea} · {crew.length} คน: {crew.join(", ")}</p>
                  <p className={`mt-1 font-semibold ${st.cls}`}>{st.label}</p>
                  {j.wesafe_status === "sent" && (
                    <p className="text-sm text-[var(--warn-ink)]">ส่ง WeSafe ไปแล้ว ถ้าแก้ต้องแก้ใน WeSafe เอง</p>
                  )}
                  <details className="mt-1">
                    <summary className="cursor-pointer min-h-[44px] flex items-center text-[var(--danger)] font-semibold">ลบงานนี้</summary>
                    <form action={deleteJob} className="mt-1">
                      <input type="hidden" name="id" value={j.id} />
                      <button className="btn btn-danger">ยืนยันลบ (ซ่อนจากรายการ ข้อมูลยังอยู่ในระบบ)</button>
                    </form>
                  </details>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </>
  );
}
