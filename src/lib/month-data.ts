import "server-only";
import { createHash } from "node:crypto";
import { db, type Settings, type Worker } from "./db";
import { buildMonthReport, monthRange, type LeaveType, type MonthInput, type MonthReport } from "./month";

export function parseMonthParam(raw: string | undefined, today: string): { year: number; month: number } {
  const m = /^(\d{4})-(\d{2})$/.exec(raw ?? "");
  if (m && Number(m[2]) >= 1 && Number(m[2]) <= 12) return { year: Number(m[1]), month: Number(m[2]) };
  return { year: Number(today.slice(0, 4)), month: Number(today.slice(5, 7)) };
}

export type LoadedMonth = { input: MonthInput; report: MonthReport; settings: Settings; hash: string };

export async function loadMonth(year: number, month: number): Promise<LoadedMonth> {
  const { from, to } = monthRange(year, month);
  const [jobs, workers, leaves, settings] = await Promise.all([
    db().from("jobs").select("id, job_date, description, fea, job_workers(worker_id)")
      .gte("job_date", from).lte("job_date", to).is("deleted_at", null).order("job_date").order("created_at"),
    db().from("workers").select("*"),
    db().from("leaves").select("worker_id, leave_date, type").gte("leave_date", from).lte("leave_date", to),
    db().from("settings").select("*").eq("id", 1).single(),
  ]);
  for (const r of [jobs, workers, leaves, settings]) if (r.error) throw new Error(r.error.message);

  const s = settings.data as Settings;
  const input: MonthInput = {
    year, month, rate: s.rate_per_day, defaultFea: s.fea_name,
    workers: workers.data as Worker[],
    jobs: (jobs.data ?? []).map((j) => ({
      id: j.id, job_date: j.job_date, description: j.description, fea: j.fea,
      worker_ids: (j.job_workers as { worker_id: string }[]).map((w) => w.worker_id),
    })),
    leaves: (leaves.data ?? []).map((l) => ({ worker_id: l.worker_id, date: l.leave_date, type: l.type as LeaveType })),
  };
  // Hash only what the reports depend on, so "data changed after report" is reliable.
  const canon = JSON.stringify({
    jobs: input.jobs.map((j) => [j.id, j.job_date, j.description, j.fea, [...j.worker_ids].sort()]).sort(),
    leaves: input.leaves.map((l) => [l.worker_id, l.date, l.type]).sort(),
    rate: input.rate,
  });
  return { input, report: buildMonthReport(input), settings: s, hash: createHash("sha256").update(canon).digest("hex") };
}
