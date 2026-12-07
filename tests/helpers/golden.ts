/* eslint-disable @typescript-eslint/no-explicit-any */
import { existsSync, readFileSync } from "node:fs";
import { buildMonthReport, type MonthInput, type MonthReport } from "../../src/lib/month.ts";

const path = new URL("../../fixtures/nov-2569.json", import.meta.url);
export const fixturePresent = existsSync(path);
export const ORDER = ["กฤษดากร", "ปนพัฒน์", "อัศวิน", "พีรภัทร์", "ชัชพล", "ทนพล", "สิรภัทร"];

export const ctx = {
  orgName: "ผปบ.กฟส.แกลง", feaName: "กฟส.แกลง",
  signerLead: "นายกฤษดากร ใจเที่ยง", signerHead: "", signerManager: "",
};

export function novemberInput(): MonthInput {
  const fx = JSON.parse(readFileSync(path, "utf8"));
  const workers = fx.people.map((p: any, i: number) => ({
    id: "w" + i, name: p.name, employee_no: p.employee_no, position: p.position,
    sort: ORDER.findIndex((o) => p.name.includes(o)) + 1, active: true,
  }));
  const id = (n: string) => workers.find((w: any) => w.name === n).id;
  const jobs = fx.days.filter((d: any) => d.workers.length).map((d: any, i: number) => ({
    id: "j" + i, job_date: d.date, description: d.text, fea: d.place, worker_ids: d.workers.map(id),
  }));
  return { year: 2026, month: 11, workers, jobs, leaves: [], rate: 150, defaultFea: "กฟส.แกลง" };
}

export function novemberReport(mutate?: (i: MonthInput) => void): MonthReport {
  const input = novemberInput();
  mutate?.(input);
  return buildMonthReport(input);
}
