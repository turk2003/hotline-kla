// DEV ONLY: loads the November 2569 fixture into the database named by .env.local, to try the monthly flow.
// Usage: node --env-file=.env.local scripts/seed-november.mjs      (never point this at a real project)
import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";

const url = process.env.SUPABASE_URL ?? "";
if (!/127\.0\.0\.1|localhost/.test(url)) throw new Error("refusing to seed a non-local database");
const sb = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const fx = JSON.parse(readFileSync(new URL("../fixtures/nov-2569.json", import.meta.url), "utf8"));
const ORDER = ["กฤษดากร", "ปนพัฒน์", "อัศวิน", "พีรภัทร์", "ชัชพล", "ทนพล", "สิรภัทร"];

const ids = {};
for (const p of fx.people) {
  const sort = ORDER.findIndex((o) => p.name.includes(o)) + 1;
  const { data: found } = await sb.from("workers").select("id").eq("name", p.name).maybeSingle();
  if (found) {
    await sb.from("workers").update({ employee_no: p.employee_no, position: p.position, sort, active: true }).eq("id", found.id);
    ids[p.name] = found.id;
  } else {
    const { data, error } = await sb.from("workers").insert({ name: p.name, employee_no: p.employee_no, position: p.position, sort }).select("id").single();
    if (error) throw error;
    ids[p.name] = data.id;
  }
}
await sb.from("jobs").delete().gte("job_date", "2026-11-01").lte("job_date", "2026-11-30");
for (const d of fx.days.filter((x) => x.workers.length)) {
  const { data: job, error } = await sb.from("jobs").insert({
    job_date: d.date, start_time: "08:00", job_type: d.text, description: d.text, fea: d.place, created_by: ids[d.workers[0]],
  }).select("id").single();
  if (error) throw error;
  await sb.from("job_workers").insert(d.workers.map((n) => ({ job_id: job.id, worker_id: ids[n] })));
}
console.log("seeded", Object.keys(ids).length, "workers and", fx.days.filter((x) => x.workers.length).length, "days");
