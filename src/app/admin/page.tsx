import Link from "next/link";
import { adminLogout } from "@/lib/actions";

export default function AdminHome() {
  const items = [
    ["/admin/roster", "จัดการคนในชุด", "เพิ่ม แก้ไข เรียงลำดับ ย้ายออก"],
    ["/admin/settings", "ตั้งค่า", "ชื่อหน่วยงาน ผู้ลงนาม อัตราเงินต่อวัน"],
    ["/admin/wesafe", "รหัส WeSafe", "บัญชีที่บอทใช้ส่งงาน และประวัติการรันของบอท"],
    ["/admin/audit", "ประวัติการแก้ไข", "ใคร ทำอะไร เมื่อไร"],
  ];
  return (
    <div className="narrow">
      <h1 className="text-xl font-bold mb-3">ผู้ดูแล</h1>
      <ul className="grid gap-3">
        {items.map(([href, title, sub]) => (
          <li key={href}>
            <Link href={href} className="block card p-4 min-h-[44px]">
              <span className="font-bold">{title}</span><br />
              <span className="text-[var(--muted)]">{sub}</span>
            </Link>
          </li>
        ))}
      </ul>
      <form action={adminLogout} className="mt-6"><button className="btn">ออกจากโหมดผู้ดูแล</button></form>
    </div>
  );
}
