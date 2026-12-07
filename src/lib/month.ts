// Pure monthly calculation. No database, no Date objects in local time: ISO strings only.
// Every document and the summary page render from the MonthReport this produces.

export type LeaveType = "sick" | "personal" | "vacation" | "official";

export type MonthWorker = {
  id: string;
  name: string;
  employee_no: string;
  position: string;
  sort: number;
  active: boolean;
};
export type MonthJob = {
  id: string;
  job_date: string; // YYYY-MM-DD
  description: string;
  fea: string;
  worker_ids: string[];
};
export type MonthLeave = { worker_id: string; date: string; type: LeaveType };

export type MonthInput = {
  year: number; // Gregorian
  month: number; // 1-12
  workers: MonthWorker[];
  jobs: MonthJob[];
  leaves: MonthLeave[]; // explicit marks only: leave is never guessed
  rate: number;
  defaultFea: string;
};

export type DayRow = {
  date: string;
  teamOff: boolean;
  text: string; // all jobs of the day joined; "หยุดพักผ่อน" on a team-off day
  place: string;
  crewCount: number; // people who worked; whole roster on a team-off day (as in the old reports)
  worker_ids: string[];
};

export type WorkerRow = {
  worker: MonthWorker;
  workDates: string[];
  workDays: number;
  amount: number;
  leave: Record<LeaveType, number>;
  absentOnTeamDays: string[]; // informational: team worked, this person did not
};

export type MonthReport = {
  year: number;
  month: number;
  daysInMonth: number;
  rate: number;
  days: DayRow[];
  workers: WorkerRow[];
  totalDays: number;
  totalAmount: number;
  teamOffDays: number;
};

export function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export function isoDay(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

export function monthRange(year: number, month: number): { from: string; to: string } {
  return { from: isoDay(year, month, 1), to: isoDay(year, month, daysInMonth(year, month)) };
}

export function buildMonthReport(input: MonthInput): MonthReport {
  const { year, month, rate } = input;
  const n = daysInMonth(year, month);
  const prefix = `${year}-${String(month).padStart(2, "0")}-`;
  const jobs = input.jobs.filter((j) => j.job_date.startsWith(prefix));

  const byDate = new Map<string, MonthJob[]>();
  for (const j of jobs) byDate.set(j.job_date, [...(byDate.get(j.job_date) ?? []), j]);

  const workedBy = new Map<string, Set<string>>(); // worker id -> dates
  for (const j of jobs) {
    for (const w of j.worker_ids) {
      if (!workedBy.has(w)) workedBy.set(w, new Set());
      workedBy.get(w)!.add(j.job_date);
    }
  }

  // Moved-out people appear only if they actually worked this month.
  const roster = input.workers
    .filter((w) => w.active || (workedBy.get(w.id)?.size ?? 0) > 0)
    .sort((a, b) => a.sort - b.sort || a.name.localeCompare(b.name, "th"));

  const days: DayRow[] = [];
  for (let d = 1; d <= n; d++) {
    const date = isoDay(year, month, d);
    const dayJobs = byDate.get(date) ?? [];
    if (dayJobs.length === 0) {
      days.push({
        date, teamOff: true, text: "หยุดพักผ่อน", place: input.defaultFea,
        crewCount: roster.length, worker_ids: [],
      });
      continue;
    }
    const ids = [...new Set(dayJobs.flatMap((j) => j.worker_ids))];
    const places = [...new Set(dayJobs.map((j) => j.fea))];
    days.push({
      date, teamOff: false,
      text: dayJobs.map((j) => j.description).join(" "),
      place: places.join(", "),
      crewCount: ids.length, worker_ids: ids,
    });
  }

  const teamDays = days.filter((d) => !d.teamOff).map((d) => d.date);
  const workers: WorkerRow[] = roster.map((worker) => {
    const dates = [...(workedBy.get(worker.id) ?? [])].sort();
    const leave: Record<LeaveType, number> = { sick: 0, personal: 0, vacation: 0, official: 0 };
    for (const l of input.leaves) {
      if (l.worker_id === worker.id && l.date.startsWith(prefix)) leave[l.type]++;
    }
    return {
      worker,
      workDates: dates,
      workDays: dates.length,
      amount: dates.length * rate,
      leave,
      absentOnTeamDays: teamDays.filter((d) => !dates.includes(d)),
    };
  });

  return {
    year, month, daysInMonth: n, rate, days, workers,
    totalDays: workers.reduce((s, w) => s + w.workDays, 0),
    totalAmount: workers.reduce((s, w) => s + w.amount, 0),
    teamOffDays: days.filter((d) => d.teamOff).length,
  };
}
