import Link from "next/link";
import { notFound } from "next/navigation";
import "../print.css";
import { loadMonth, parseMonthParam } from "@/lib/month-data";
import { bahtText } from "@/lib/baht-text";
import { formatThaiDate, thaiMonthName, todayBangkok } from "@/lib/date";
import { positionLong } from "@/lib/xlsx/context";
import { PrintButton } from "@/components/PrintButton";
import type { MonthReport } from "@/lib/month";
import type { Settings } from "@/lib/db";

const SHORT = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];
const nf = new Intl.NumberFormat("th-TH");
const dash = (n: number) => (n === 0 ? "-" : String(n));

function LeaveDoc({ r, s }: { r: MonthReport; s: Settings }) {
  const range = `1-${r.daysInMonth} ${SHORT[r.month - 1]} ${r.year + 543}`;
  return (
    <section className="sheet">
      <h1>รายงานการปฏิบัติงานประจำเดือน {thaiMonthName(r.month)} {r.year + 543}</h1>
      <p className="sub">{s.org_name}</p>
      <table className="tbl-fixed">
        <colgroup>
          <col style={{ width: "8mm" }} /><col style={{ width: "46mm" }} /><col style={{ width: "25mm" }} />
          <col style={{ width: "13mm" }} /><col style={{ width: "13mm" }} /><col style={{ width: "13mm" }} /><col style={{ width: "13mm" }} />
          <col style={{ width: "27mm" }} /><col />
        </colgroup>
        <thead>
          <tr>
            <th>ที่</th><th>ชื่อผู้ปฏิบัติงาน</th><th>ตำแหน่ง</th><th>วันลาป่วย</th><th>วันลากิจ</th>
            <th>วันลาพักผ่อน</th><th>วันลาราชการ</th><th>วันปฏิบัติงาน</th><th>หมายเหตุ</th>
          </tr>
        </thead>
        <tbody>
          {r.workers.map((w, i) => (
            <tr key={w.worker.id}>
              <td className="c">{i + 1}.</td>
              <td>{w.worker.name}</td>
              <td className="c">{positionLong(w.worker.position)}</td>
              <td className="c">{dash(w.leave.sick)}</td>
              <td className="c">{dash(w.leave.personal)}</td>
              <td className="c">{dash(w.leave.vacation)}</td>
              <td className="c">{dash(w.leave.official)}</td>
              <td className="c">{range}</td>
              <td />
            </tr>
          ))}
        </tbody>
      </table>
      <div className="sign">
        <p>(ลงชื่อ)............................................ผู้บังคับบัญชาชั้นต้น</p>
        <p>({s.signer_lead || "............................................"})</p>
        <p>........../............../..........</p>
      </div>
    </section>
  );
}


function DailyDoc({ r, s }: { r: MonthReport; s: Settings }) {
  return (
    <section className="sheet">
      <h1>รายละเอียดงานประจำวัน เดือน {thaiMonthName(r.month)} {r.year + 543}</h1>
      <p className="sub">{s.org_name}</p>
      <table className="tbl-fixed daily">
        <colgroup><col style={{ width: "14mm" }} /><col /><col style={{ width: "34mm" }} /><col style={{ width: "26mm" }} /></colgroup>
        <thead>
          <tr><th>วันที่</th><th>รายการปฏิบัติงาน</th><th>สถานที่ปฏิบัติงาน</th><th>จำนวนผู้ปฏิบัติงาน</th></tr>
        </thead>
        <tbody>
          {r.days.map((d) => (
            <tr key={d.date}>
              <td className="c">{Number(d.date.slice(8))}</td>
              <td>{d.text}</td>
              <td className="c">{d.place}</td>
              <td className="c">{d.crewCount}คน</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

function MemoDoc({ r, s }: { r: MonthReport; s: Settings }) {
  const issued = formatThaiDate(todayBangkok());
  return (
    <section className="sheet memo">
      <div className="row"><p>จาก {s.org_name}</p><p>ถึง {s.fea_name}</p></div>
      <div className="row"><p>เลขที่ ………………</p><p>วันที่ {issued}</p></div>
      <p>เรื่อง ขออนุมัติเบิกจ่ายเงินเพิ่มพิเศษสำหรับฮอทไลน์ ฮอทสติ๊ก 22 เควี</p>
      <p>เรียน ผจก.{s.fea_name}</p>
      <p className="indent">
        ด้วย ฮอทไลน์{s.fea_name} ขออนุมัติเบิกจ่ายเงินเพิ่มพิเศษ สำหรับฮอทไลน์ ฮอทสติ๊ก 22 เควี
        ประจำเดือน {thaiMonthName(r.month)} {r.year + 543} จำนวน {r.workers.length} คน
        จำนวนเงินที่ขออนุมัติเพิ่มพิเศษสำหรับฮอทไลน์ รวม {nf.format(r.totalAmount)} บาท โดยมีรายละเอียดดังนี้
      </p>
      <ul>
        {r.workers.map((w) => (
          <li key={w.worker.id}>
            {w.worker.name} เลขประจำตัว {w.worker.employee_no} {w.worker.position} {s.org_name} เป็นเงิน {nf.format(w.amount)} บาท
          </li>
        ))}
      </ul>
      <p>รวมเป็นจำนวนเงินทั้งสิ้น {nf.format(r.totalAmount)} บาท</p>
      <p className="indent">จึงเรียนมาเพื่อโปรดพิจารณาอนุมัติต่อไป</p>
      <div className="sign">
        <p>&nbsp;</p>
        <p>({s.signer_head || "............................................"})</p>
        <p>หผ.ปบ.{s.fea_name}</p>
      </div>
      <p style={{ marginTop: "10mm" }}>
        อนุมัติเบิกจ่ายเงินเพิ่มพิเศษสำหรับฮอทไลน์ ฮอทสติ๊ก 22 เควี จำนวนเงิน {nf.format(r.totalAmount)} บาท
      </p>
      <p>({bahtText(r.totalAmount)})</p>
      <div className="sign">
        <p>&nbsp;</p>
        <p>({s.signer_manager || "............................................"})</p>
        <p>ผจก.{s.fea_name}</p>
      </div>
    </section>
  );
}

const TITLES = { leave: "รายละเอียดการลาประจำเดือน", daily: "รายละเอียดงานประจำวัน", memo: "บันทึกขออนุมัติเบิกเงินเพิ่มพิเศษ" } as const;

export default async function PrintPage({ params, searchParams }: PageProps<"/print/[doc]">) {
  const { doc } = await params;
  if (!(doc in TITLES)) notFound();
  const sp = await searchParams;
  const { year, month } = parseMonthParam(typeof sp.m === "string" ? sp.m : undefined, todayBangkok());
  const { report, settings } = await loadMonth(year, month);
  const key = `${year}-${String(month).padStart(2, "0")}`;

  return (
    <>
      <div className="no-print flex items-center gap-2 mb-3 flex-wrap">
        <Link className="btn" href={`/month?m=${key}`}>‹ กลับ</Link>
        <PrintButton />
        <p className="text-[var(--muted)]">{TITLES[doc as keyof typeof TITLES]}</p>
      </div>
      <div className="doc-wrap doc">
        {doc === "leave" && <LeaveDoc r={report} s={settings} />}
        {doc === "daily" && <DailyDoc r={report} s={settings} />}
        {doc === "memo" && <MemoDoc r={report} s={settings} />}
      </div>
    </>
  );
}
