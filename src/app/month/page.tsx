import Link from "next/link";
import { loadMonth, parseMonthParam } from "@/lib/month-data";
import { formatThaiMonth, formatThaiShort, shiftMonth, todayBangkok } from "@/lib/date";
import { LeaveSelect } from "@/components/LeaveSelect";
import { GenerateButton } from "@/components/GenerateButton";
import { db } from "@/lib/db";

const baht = new Intl.NumberFormat("th-TH");

export default async function MonthPage({ searchParams }: PageProps<"/month">) {
  const sp = await searchParams;
  const { year, month } = parseMonthParam(typeof sp.m === "string" ? sp.m : undefined, todayBangkok());
  const { input, report, hash } = await loadMonth(year, month);
  const { data: runs } = await db().from("document_runs")
    .select("id, created_at, data_hash, creator:workers(name)")
    .eq("year", year).eq("month", month).order("created_at", { ascending: false }).limit(1);
  const last = (runs?.[0] ?? null) as { id: string; created_at: string; data_hash: string; creator: { name: string } | { name: string }[] | null } | null;
  const lastBy = last ? (Array.isArray(last.creator) ? last.creator[0]?.name : last.creator?.name) : "";
  const stale = !!last && last.data_hash !== hash;
  const key = `${year}-${String(month).padStart(2, "0")}`;
  const stamp = last
    ? new Intl.DateTimeFormat("th-TH-u-ca-buddhist", { timeZone: "Asia/Bangkok", dateStyle: "medium", timeStyle: "short" }).format(new Date(last.created_at))
    : "";
  const leaveAt = new Map(input.leaves.map((l) => [`${l.worker_id}|${l.date}`, l.type]));
  const prev = shiftMonth(year, month, -1);
  const next = shiftMonth(year, month, 1);

  return (
    <div className="narrow">
      <nav aria-label="เลือกเดือน" className="flex items-center gap-2 mb-4">
        <Link className="btn px-3 shrink-0" href={`/month?m=${prev}`} aria-label="เดือนก่อนหน้า">‹</Link>
        <h1 className="flex-1 text-center text-xl font-bold">{formatThaiMonth(year, month)}</h1>
        <Link className="btn px-3 shrink-0" href={`/month?m=${next}`} aria-label="เดือนถัดไป">›</Link>
      </nav>

      <section aria-label="สรุปรวม" className="card p-4 mb-4">
        <p className="text-[var(--muted)]">เงินเพิ่มพิเศษรวม ({report.rate} บาท/วัน)</p>
        <p className="text-3xl font-bold">{baht.format(report.totalAmount)} บาท</p>
        <p className="text-[var(--muted)]">
          {report.workers.length} คน · รวม {report.totalDays} วันทำงาน · ชุดหยุดทั้งชุด {report.teamOffDays} วัน
        </p>
      </section>

      <section aria-label="เอกสารรายเดือน" className="card p-4 mb-4 grid gap-3">
        <h2 className="text-lg font-bold">เอกสารรายเดือน</h2>
        {report.workers.length > 0 && (
          <GenerateButton year={year} month={month} label={last ? "สร้างชุดเอกสารใหม่" : "สร้างชุดเอกสาร"} />
        )}
        {last && (
          <div>
            {stale && (
              <p className="bg-[var(--warn-bg)] text-[var(--warn-ink)] rounded-lg p-3 mb-2 font-semibold">
                ⚠ ข้อมูลเปลี่ยนหลังออกรายงาน ชุดเอกสารล่าสุดไม่ตรงกับข้อมูลตอนนี้ ควรสร้างใหม่
              </p>
            )}
            <a className="btn w-full" href={`/month/zip/${last.id}`}>ดาวน์โหลดชุดล่าสุด (zip)</a>
            <p className="text-[var(--muted)]">สร้างเมื่อ {stamp}{lastBy ? ` โดย ${lastBy.replace(/^นาย/, "")}` : ""}</p>
          </div>
        )}
        <p className="text-[var(--muted)]">ชุด zip มีครบ 6 ฉบับ: ใบสำคัญจ่าย รายงานปฏิบัติงาน สรุปเบิกจ่าย (XLSX) และรายละเอียดการลา งานประจำวัน บันทึกขออนุมัติ (PDF) ปุ่มด้านล่างใช้เปิดดูหรือพิมพ์ทีละฉบับ</p>
        <div className="grid gap-2">
          <Link className="btn" href={`/print/leave?m=${key}`}>พิมพ์รายละเอียดการลา (PDF)</Link>
          <Link className="btn" href={`/print/daily?m=${key}`}>พิมพ์รายละเอียดงานประจำวัน (PDF)</Link>
          <Link className="btn" href={`/print/memo?m=${key}`}>พิมพ์บันทึกขออนุมัติเบิกเงิน (PDF)</Link>
        </div>
      </section>

      {report.workers.length === 0 ? (
        <p className="card p-4">ยังไม่มีข้อมูลเดือนนี้</p>
      ) : (
        <>
          <p className="mb-2 text-[var(--muted)]">
            วันที่ชุดมีงานแต่ไม่ได้ไป ระบบไม่เดาว่าเป็นวันลา ถ้าเป็นวันลาให้เลือกประเภทในรายชื่อด้านล่าง
          </p>
          <ul className="grid gap-3">
            {report.workers.map((w) => {
              const leaveTotal = w.leave.sick + w.leave.personal + w.leave.vacation + w.leave.official;
              return (
                <li key={w.worker.id} className="card">
                  <details>
                    <summary className="cursor-pointer min-h-[44px] p-3 flex items-center justify-between gap-2">
                      <span>
                        <span className="font-bold">{w.worker.name}</span>
                        <br />
                        <span className="text-[var(--muted)]">
                          {w.workDays} วัน{leaveTotal > 0 && ` · ลา ${leaveTotal} วัน`}
                        </span>
                      </span>
                      <span className="font-bold whitespace-nowrap">{baht.format(w.amount)} บาท</span>
                    </summary>
                    <div className="border-t-2 border-[var(--line)] p-3 grid gap-2">
                      <p className="text-[var(--muted)]">
                        ลาป่วย {w.leave.sick} · ลากิจ {w.leave.personal} · ลาพักผ่อน {w.leave.vacation} · ลาราชการ {w.leave.official}
                      </p>
                      {w.absentOnTeamDays.length === 0 ? (
                        <p>ไปทำงานทุกวันที่ชุดมีงาน</p>
                      ) : (
                        <>
                          <p className="font-semibold">ไม่ได้ไป {w.absentOnTeamDays.length} วัน (ชุดมีงาน)</p>
                          {w.absentOnTeamDays.map((d) => (
                            <LeaveSelect key={d} workerId={w.worker.id} date={d} label={formatThaiShort(d)}
                              value={leaveAt.get(`${w.worker.id}|${d}`) ?? "none"} />
                          ))}
                        </>
                      )}
                    </div>
                  </details>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </div>
  );
}
