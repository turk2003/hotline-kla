// Golden test: the November 2569 files must be reproduced exactly.
// fixtures/nov-2569.json holds real names, is git-ignored, and is built by scripts/build-golden-fixture.py.
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { buildMonthReport, type MonthInput, type MonthJob, type MonthLeave, type MonthWorker } from "../src/lib/month.ts";
import { bahtText } from "../src/lib/baht-text.ts";

type Fixture = {
  year: number; month: number; rate: number;
  people: { name: string; position: string; employee_no: string; claimed_days: number; leave: Record<string, number> }[];
  days: { date: string; place: string; text: string; workers: string[] }[];
};

const path = new URL("../fixtures/nov-2569.json", import.meta.url);
const present = existsSync(path);
const fx: Fixture | null = present ? JSON.parse(readFileSync(path, "utf8")) : null;

// Order used in the approval memo (file 3 / file 6)
const ORDER = ["กฤษดากร", "ปนพัฒน์", "อัศวิน", "พีรภัทร์", "ชัชพล", "ทนพล", "สิรภัทร"];

function build(f: Fixture, mutate?: (i: MonthInput) => void) {
  const workers: MonthWorker[] = f.people.map((p, i) => ({
    id: "w" + i, name: p.name, employee_no: p.employee_no, position: p.position,
    sort: ORDER.findIndex((o) => p.name.includes(o)) + 1, active: true,
  }));
  const id = (name: string) => workers.find((w) => w.name === name)!.id;
  const jobs: MonthJob[] = f.days.filter((d) => d.workers.length).map((d, i) => ({
    id: "j" + i, job_date: d.date, description: d.text, fea: d.place, worker_ids: d.workers.map(id),
  }));
  const input: MonthInput = { year: f.year, month: f.month, workers, jobs, leaves: [], rate: f.rate, defaultFea: "กฟส.แกลง" };
  mutate?.(input);
  return { input, report: buildMonthReport(input), workers };
}

test("November 2569 reproduces the reports", { skip: !present }, () => {
  const { report } = build(fx!);
  const days = Object.fromEntries(report.workers.map((w) => [w.worker.name, w.workDays]));
  assert.deepEqual(
    ORDER.map((o) => days[Object.keys(days).find((k) => k.includes(o))!]),
    [25, 22, 25, 19, 15, 21, 17],
  );
  assert.equal(report.totalDays, 144);
  assert.equal(report.totalAmount, 21600);
  assert.equal(report.teamOffDays, 5);
  assert.deepEqual(report.days.filter((d) => d.teamOff).map((d) => d.date.slice(8)), ["01", "07", "08", "28", "29"]);
  // memo said 2,300; 22 days x 150 is 3,300
  assert.equal(report.workers.find((w) => w.worker.name.includes("ปนพัฒน์"))!.amount, 3300);
  assert.equal(bahtText(report.totalAmount), "สองหมื่นหนึ่งพันหกร้อยบาทถ้วน");
  // report rows follow the roster order, not the order of the source sheets
  assert.deepEqual(report.workers.map((w) => ORDER.findIndex((o) => w.worker.name.includes(o))), [0, 1, 2, 3, 4, 5, 6]);
});

test("leave is never guessed: no marks means no leave", { skip: !present }, () => {
  const { report } = build(fx!);
  for (const w of report.workers) assert.deepEqual(w.leave, { sick: 0, personal: 0, vacation: 0, official: 0 });
  // พีรภัทร์ was absent on 6 team days yet the leave report shows 7 vacation days, so absence != leave
  assert.equal(report.workers.find((w) => w.worker.name.includes("พีรภัทร์"))!.absentOnTeamDays.length, 6);
});

test("explicit leave marks are counted per type", { skip: !present }, () => {
  const { report } = build(fx!, (input) => {
    const w = input.workers.find((x) => x.name.includes("ทนพล"))!;
    const jobs = input.jobs.filter((j) => !j.worker_ids.includes(w.id));
    const leaves: MonthLeave[] = [
      { worker_id: w.id, date: jobs[0].job_date, type: "sick" },
      { worker_id: w.id, date: jobs[1].job_date, type: "vacation" },
    ];
    input.leaves = leaves;
  });
  assert.deepEqual(report.workers.find((w) => w.worker.name.includes("ทนพล"))!.leave,
    { sick: 1, personal: 0, vacation: 1, official: 0 });
});

test("moved-out workers appear only if they worked; team size is not fixed", { skip: !present }, () => {
  const six = build(fx!, (input) => {
    const gone = input.workers.find((w) => w.name.includes("ชัชพล"))!;
    gone.active = false;
    input.jobs.forEach((j) => (j.worker_ids = j.worker_ids.filter((id) => id !== gone.id)));
  });
  assert.equal(six.report.workers.length, 6);

  const stillWorked = build(fx!, (input) => {
    input.workers.find((w) => w.name.includes("ชัชพล"))!.active = false;
  });
  assert.equal(stillWorked.report.workers.length, 7, "moved-out but worked this month: stays in the report");

  const eight = build(fx!, (input) => {
    input.workers.push({ id: "new", name: "นายใหม่ ทดสอบ", employee_no: "1", position: "พชง.1", sort: 8, active: true });
  });
  assert.equal(eight.report.workers.length, 8);
  assert.equal(eight.report.workers[7].workDays, 0);
  assert.equal(eight.report.totalAmount, 21600);
});

test("jobs outside the month are ignored", () => {
  const w: MonthWorker = { id: "a", name: "ก", employee_no: "1", position: "p", sort: 1, active: true };
  const r = buildMonthReport({
    year: 2026, month: 12, workers: [w], rate: 150, defaultFea: "กฟส.แกลง", leaves: [],
    jobs: [
      { id: "1", job_date: "2026-11-30", description: "x", fea: "f", worker_ids: ["a"] },
      { id: "2", job_date: "2026-12-01", description: "y", fea: "f", worker_ids: ["a"] },
      { id: "3", job_date: "2026-12-01", description: "z", fea: "f", worker_ids: ["a"] },
    ],
  });
  assert.equal(r.workers[0].workDays, 1, "two jobs on one day still count as one day");
  assert.equal(r.days[0].text, "y z");
  assert.equal(r.daysInMonth, 31);
});
