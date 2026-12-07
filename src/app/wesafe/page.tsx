import { db, type Job } from "@/lib/db";
import { formatThaiShort } from "@/lib/date";
import { resolveReview } from "@/lib/actions";
import { WesafeQueue } from "@/components/WesafeQueue";

export const dynamic = "force-dynamic";

type Row = Job & { wesafe_note: string; wesafe_sent_at: string | null };

export default async function WesafePage() {
  const [{ data }, { data: creds }] = await Promise.all([
    db().from("jobs").select("*, job_workers(worker_id)").is("deleted_at", null)
      .order("job_date", { ascending: false }).order("start_time", { ascending: false }).limit(300),
    db().from("wesafe_credentials").select("id").maybeSingle(),
  ]);
  const rows = (data ?? []) as Row[];
  const pending = rows.filter((j) => j.wesafe_status === "pending").reverse();
  const sending = rows.filter((j) => j.wesafe_status === "sending");
  const review = rows.filter((j) => j.wesafe_status === "review");
  const sent = rows.filter((j) => j.wesafe_status === "sent").slice(0, 10);

  return (
    <div className="narrow grid gap-6">
      <div>
        <h1 className="text-xl font-bold">ส่ง WeSafe</h1>
        <p className="text-[var(--muted)]">เลือกงานที่ยังไม่ส่ง แล้วกดส่ง บอทจะกรอกลง WeSafe ให้และตรวจก่อนว่าไม่มีงานซ้ำ</p>
      </div>

      {review.length > 0 && (
        <section aria-label="ต้องตรวจสอบ">
          <h2 className="text-lg font-bold mb-2">⚠ ต้องตรวจสอบ ({review.length})</h2>
          <ul className="grid gap-3">
            {review.map((j) => (
              <li key={j.id} className="card p-4">
                <p className="font-bold">{j.description}</p>
                <p className="text-[var(--muted)]">{formatThaiShort(j.job_date)} · {j.start_time.slice(0, 5)} น.</p>
                <p className="bg-[var(--warn-bg)] text-[var(--warn-ink)] rounded-lg p-2 my-2 font-semibold">{j.wesafe_note || "บอทไม่แน่ใจ ให้ตรวจใน WeSafe"}</p>
                <p className="text-sm text-[var(--muted)] mb-2">เปิด WeSafe → ค้นหารายละเอียด ว่ามีงานนี้แล้วหรือยัง แล้วเลือก</p>
                <div className="grid gap-2">
                  <form action={resolveReview}><input type="hidden" name="id" value={j.id} /><input type="hidden" name="outcome" value="sent" />
                    <button className="btn w-full">มีใน WeSafe แล้ว (ทำเครื่องหมายว่าส่งแล้ว)</button></form>
                  <form action={resolveReview}><input type="hidden" name="id" value={j.id} /><input type="hidden" name="outcome" value="pending" />
                    <button className="btn w-full">ยังไม่มี (กลับไปรอส่ง)</button></form>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {sending.length > 0 && (
        <section aria-label="กำลังส่ง">
          <h2 className="text-lg font-bold mb-2">◔ อยู่ในคิว ({sending.length})</h2>
          <ul className="grid gap-2">
            {sending.map((j) => (
              <li key={j.id} className="card p-3">
                <p className="font-bold">{j.description}</p>
                <p className="text-[var(--muted)]">{formatThaiShort(j.job_date)} · บอทกำลังส่ง รอสักครู่แล้วรีเฟรชหน้านี้</p>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-label="รอส่ง">
        <h2 className="text-lg font-bold mb-2">○ รอส่ง ({pending.length})</h2>
        <WesafeQueue hasCredentials={!!creds}
          jobs={pending.map((j) => ({ id: j.id, date: formatThaiShort(j.job_date), time: j.start_time.slice(0, 5), description: j.description, crew: j.job_workers.length }))} />
      </section>

      {sent.length > 0 && (
        <section aria-label="ส่งแล้ว">
          <h2 className="text-lg font-bold mb-2">✓ ส่งแล้วล่าสุด</h2>
          <ul className="grid gap-2">
            {sent.map((j) => (
              <li key={j.id} className="card p-3">
                <p className="font-semibold">{j.description}</p>
                <p className="text-[var(--muted)]">{formatThaiShort(j.job_date)}{j.wesafe_note ? ` · ${j.wesafe_note}` : ""}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
