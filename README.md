# Hotline กฟส.แกลง

ดู [SPEC.md](SPEC.md) สำหรับข้อตกลงทั้งหมด README นี้ครอบคลุมเฉพาะ phase 1

## ตั้งค่าครั้งแรก

1. สร้างโปรเจค Supabase แล้วเปิด SQL Editor รันไฟล์ `supabase/migrations/0001_init.sql`
2. `cp .env.example .env.local` แล้วกรอกค่าเอง (URL, service-role key, ADMIN_PIN, COOKIE_SECRET)
   - `COOKIE_SECRET` ใช้สตริงสุ่มยาว เช่น `openssl rand -hex 24`
   - service-role key ห้ามขึ้นต้นด้วย `NEXT_PUBLIC_`
3. `npm install && npm run dev`
4. เปิด `http://localhost:3000` ได้เลย (ไม่มีรหัสสำหรับดูและลงงาน)
5. เข้า `/admin` ใส่ PIN → เพิ่มรายชื่อช่าง → กลับหน้าแรกแล้วเลือกชื่อตัวเอง

## ความปลอดภัย

- ทุกตารางเปิด RLS และไม่มี policy: anon key ทำอะไรไม่ได้ ทุกอย่างผ่านโค้ดฝั่งเซิร์ฟเวอร์ด้วย service-role key
- แอปเปิดโล่ง: ใครที่รู้ URL ก็ดูและลงงานได้ (ตัดสินใจเมื่อ 7 ธ.ค. 2569) มีเพียง `/admin` ที่กั้นด้วย PIN ใน `src/proxy.ts` ซึ่งเป็นที่เก็บรหัส WeSafe ในอนาคต
- "เลือกชื่อ" เป็นแค่ป้ายใน audit log ไม่ใช่การยืนยันตัวตน
- ยังไม่มีการจำกัดจำนวนครั้งที่ลอง PIN (ควรเพิ่มก่อนใช้งานจริง)

## WeSafe spike

`scripts/wesafe-spike.mjs` เปิดหน้า `add.aspx` กรอกฟอร์มแล้วหยุดก่อนกดบันทึก (dry run)
ใส่ `--submit` จึงจะบันทึกรายการจริง ให้รันเองด้วยรหัสของคุณ selector หน้า login ยังเป็นการเดา

## Phase 2: เอกสารรายเดือน

- หน้า `/month` สรุปวันทำงาน/เงินรายคน, ให้เลือกประเภทวันลา (ระบบไม่เดาวันลา), สร้างชุดเอกสาร และพิมพ์ PDF
- XLSX (ฉบับ 1, 4, 6) สร้างจาก `templates/*.xlsx` ด้วย exceljs → zip เก็บใน Storage bucket `documents` พร้อมแถว `document_runs`
- PDF (ฉบับ 3, 5, บันทึกขออนุมัติ) วาดด้วย pdfkit + TH Sarabun New (`src/lib/pdf.ts`) อยู่ใน zip ด้วย ไม่ต้องใช้ Chromium; หน้า `/print/*` ยังใช้เปิดดู/พิมพ์ทีละฉบับ
- ป้าย "ข้อมูลเปลี่ยนหลังออกรายงาน" เทียบ hash ของงาน/ช่าง/วันลาตอนสร้างกับปัจจุบัน
- `npm test` รัน golden test; ต้องมี `fixtures/nov-2569.json` (สร้างด้วย `scripts/build-golden-fixture.py`, มีชื่อจริง ไม่ commit)
- `scripts/make-templates.mjs` สร้าง template ใหม่จากไฟล์ต้นฉบับ (ต้องมี LibreOffice)
- `scripts/seed-november.mjs` ใส่ข้อมูลเดือน พ.ย. ลงฐานข้อมูลเครื่อง (ปฏิเสธฐานข้อมูลที่ไม่ใช่ localhost)
- ฐานข้อมูลเครื่อง: `npx supabase start` ต้องรวม storage (ห้ามใส่ `-x storage-api`)
