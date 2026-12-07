"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db, type Worker } from "./db";
import { ACTOR_COOKIE, audit, getActor, requireAdmin } from "./auth";
import { ADMIN_COOKIE, adminCookieValue, safeEqual } from "./token";
import { isIsoDate } from "./date";
import { buildDescription, norm } from "./job-text";

const secure = process.env.NODE_ENV === "production";

function str(fd: FormData, key: string, max = 200): string {
  return String(fd.get(key) ?? "").trim().slice(0, max);
}

// ---------- who am I ----------

export async function chooseActor(fd: FormData) {
  const id = str(fd, "worker_id", 40);
  const { data } = await db().from("workers").select("id").eq("id", id).eq("active", true).maybeSingle();
  if (!data) throw new Error("ไม่พบชื่อนี้ในชุด");
  (await cookies()).set(ACTOR_COOKIE, id, {
    httpOnly: true, secure, sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 365,
  });
  revalidatePath("/", "layout");
}

export async function forgetActor() {
  (await cookies()).delete(ACTOR_COOKIE);
  revalidatePath("/", "layout");
}

// ---------- admin PIN ----------

export async function adminLogin(_prev: { error?: string } | undefined, fd: FormData) {
  const pin = str(fd, "pin", 64);
  const expected = process.env.ADMIN_PIN ?? "";
  if (!expected || !safeEqual(pin, expected)) return { error: "PIN ไม่ถูกต้อง" };
  (await cookies()).set(ADMIN_COOKIE, await adminCookieValue(), {
    httpOnly: true, secure, sameSite: "lax", path: "/", maxAge: 60 * 60 * 12,
  });
  await audit(await getActor(), "admin.login", "admin", "");
  redirect("/admin");
}

export async function adminLogout() {
  (await cookies()).delete(ADMIN_COOKIE);
  redirect("/");
}

// ---------- jobs ----------

export type CreateJobInput = {
  job_date: string;
  start_time: string;
  job_type: string;
  circuit: string;
  substation: string;
  fea: string;
  worker_ids: string[];
  force?: boolean;
};
export type CreateJobResult =
  | { ok: true; date: string }
  | { ok: false; duplicate: true }
  | { ok: false; error: string };

export async function createJob(input: CreateJobInput): Promise<CreateJobResult> {
  const actor = await getActor();
  if (!actor) return { ok: false, error: "เลือกชื่อของคุณก่อน" };

  const job_type = norm(input.job_type).slice(0, 200);
  const circuit = norm(input.circuit).slice(0, 30);
  const substation = norm(input.substation).slice(0, 60);
  const fea = norm(input.fea).slice(0, 60);
  if (!isIsoDate(input.job_date)) return { ok: false, error: "วันที่ไม่ถูกต้อง" };
  if (!/^\d{2}:\d{2}$/.test(input.start_time)) return { ok: false, error: "เวลาไม่ถูกต้อง" };
  if (!job_type) return { ok: false, error: "เลือกชนิดงาน" };
  if (!fea) return { ok: false, error: "ใส่ กฟส." };
  const worker_ids = [...new Set(input.worker_ids)];
  if (worker_ids.length === 0) return { ok: false, error: "เลือกช่างอย่างน้อย 1 คน" };

  if (!input.force) {
    const { data: dup } = await db()
      .from("jobs").select("id")
      .eq("job_date", input.job_date).eq("job_type", job_type)
      .eq("circuit", circuit).eq("substation", substation)
      .is("deleted_at", null).limit(1);
    if (dup && dup.length > 0) return { ok: false, duplicate: true };
  }

  const description = buildDescription({ job_type, circuit, substation });
  const { data: job, error } = await db().from("jobs").insert({
    job_date: input.job_date, start_time: input.start_time, job_type, circuit, substation,
    fea, description, created_by: actor.id,
  }).select("id").single();
  if (error || !job) return { ok: false, error: "บันทึกงานไม่สำเร็จ" };

  const { error: wErr } = await db().from("job_workers")
    .insert(worker_ids.map((worker_id) => ({ job_id: job.id, worker_id })));
  if (wErr) {
    await db().from("jobs").delete().eq("id", job.id);
    return { ok: false, error: "บันทึกรายชื่อช่างไม่สำเร็จ" };
  }

  await audit(actor, "job.create", "job", job.id, { description, date: input.job_date, workers: worker_ids.length });
  revalidatePath("/");
  return { ok: true, date: input.job_date };
}

export async function deleteJob(fd: FormData) {
  const actor = await getActor();
  const id = str(fd, "id", 40);
  const { data } = await db().from("jobs")
    .update({ deleted_at: new Date().toISOString(), updated_at: new Date().toISOString() })
    .eq("id", id).is("deleted_at", null).select("job_date, description, wesafe_status").maybeSingle();
  if (!data) return;
  await audit(actor, "job.delete", "job", id, { ...data });
  revalidatePath("/");
}

// ---------- roster (admin) ----------

export async function addWorker(fd: FormData) {
  await requireAdmin();
  const name = str(fd, "name", 100);
  if (!name) return;
  const { data: last } = await db().from("workers").select("sort").order("sort", { ascending: false }).limit(1);
  const sort = (last?.[0]?.sort ?? 0) + 1;
  const { data, error } = await db().from("workers").insert({
    name, employee_no: str(fd, "employee_no", 20), position: str(fd, "position", 30), sort,
  }).select("id").single();
  if (error || !data) throw new Error("เพิ่มคนไม่สำเร็จ");
  await audit(await getActor(), "worker.add", "worker", data.id, { name });
  revalidatePath("/", "layout");
}

export async function updateWorker(fd: FormData) {
  await requireAdmin();
  const id = str(fd, "id", 40);
  const patch = {
    name: str(fd, "name", 100),
    employee_no: str(fd, "employee_no", 20),
    position: str(fd, "position", 30),
  };
  if (!patch.name) return;
  const { data: before } = await db().from("workers").select("name, employee_no, position").eq("id", id).maybeSingle();
  const { error } = await db().from("workers").update(patch).eq("id", id);
  if (error) throw new Error("แก้ข้อมูลไม่สำเร็จ");
  await audit(await getActor(), "worker.update", "worker", id, { before, after: patch });
  revalidatePath("/", "layout");
}

export async function setWorkerActive(fd: FormData) {
  await requireAdmin();
  const id = str(fd, "id", 40);
  const active = str(fd, "active", 5) === "true";
  await db().from("workers").update({ active }).eq("id", id);
  await audit(await getActor(), active ? "worker.restore" : "worker.move_out", "worker", id);
  revalidatePath("/", "layout");
}

export async function moveWorker(fd: FormData) {
  await requireAdmin();
  const id = str(fd, "id", 40);
  const dir = str(fd, "dir", 4) === "up" ? -1 : 1;
  const { data } = await db().from("workers").select("id").eq("active", true).order("sort").order("created_at");
  const ids = (data ?? []).map((w: Pick<Worker, "id">) => w.id);
  const i = ids.indexOf(id);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= ids.length) return;
  [ids[i], ids[j]] = [ids[j], ids[i]];
  await Promise.all(ids.map((wid, idx) => db().from("workers").update({ sort: idx + 1 }).eq("id", wid)));
  await audit(await getActor(), "worker.reorder", "worker", id, { dir });
  revalidatePath("/", "layout");
}

// ---------- settings (admin) ----------

export async function saveSettings(fd: FormData) {
  await requireAdmin();
  const rate = Number(str(fd, "rate_per_day", 8));
  if (!Number.isInteger(rate) || rate < 0) throw new Error("อัตราเงินต้องเป็นจำนวนเต็ม");
  const patch = {
    org_name: str(fd, "org_name", 100),
    fea_name: str(fd, "fea_name", 60),
    rate_per_day: rate,
    signer_lead: str(fd, "signer_lead", 100),
    signer_head: str(fd, "signer_head", 100),
    signer_manager: str(fd, "signer_manager", 100),
  };
  const { data: before } = await db().from("settings").select("*").eq("id", 1).maybeSingle();
  const { error } = await db().from("settings").update(patch).eq("id", 1);
  if (error) throw new Error("บันทึกการตั้งค่าไม่สำเร็จ");
  await audit(await getActor(), "settings.update", "settings", "1", { before, after: patch });
  revalidatePath("/", "layout");
}

// ---------- leave marks ----------

const LEAVE_TYPES = ["sick", "personal", "vacation", "official"] as const;

export async function setLeave(workerId: string, date: string, type: string) {
  const actor = await getActor();
  if (!actor) throw new Error("เลือกชื่อของคุณก่อน");
  if (!/^[0-9a-f-]{36}$/.test(workerId) || !isIsoDate(date)) throw new Error("ข้อมูลไม่ถูกต้อง");
  if (type === "none") {
    await db().from("leaves").delete().eq("worker_id", workerId).eq("leave_date", date);
    await audit(actor, "leave.clear", "leave", workerId, { date });
  } else if ((LEAVE_TYPES as readonly string[]).includes(type)) {
    const { error } = await db().from("leaves")
      .upsert({ worker_id: workerId, leave_date: date, type, created_by: actor.id });
    if (error) throw new Error("บันทึกวันลาไม่สำเร็จ");
    await audit(actor, "leave.set", "leave", workerId, { date, type });
  } else throw new Error("ประเภทลาไม่ถูกต้อง");
  revalidatePath("/month");
}

// ---------- monthly documents ----------

export async function generateDocuments(year: number, month: number): Promise<{ ok: true } | { ok: false; error: string }> {
  const actor = await getActor();
  if (!actor) return { ok: false, error: "เลือกชื่อของคุณก่อน" };
  if (!Number.isInteger(year) || !Number.isInteger(month) || month < 1 || month > 12) return { ok: false, error: "เดือนไม่ถูกต้อง" };

  const { loadMonth } = await import("./month-data");
  const { buildDocumentZip, storeZip } = await import("./documents");
  const m = await loadMonth(year, month);
  if (m.report.workers.length === 0) return { ok: false, error: "เดือนนี้ยังไม่มีข้อมูล" };

  const path = `${year}-${String(month).padStart(2, "0")}/${Date.now()}.zip`;
  await storeZip(path, await buildDocumentZip(m));
  const snapshot = {
    rate: m.report.rate,
    settings: m.settings,
    workers: m.report.workers.map((w) => ({
      id: w.worker.id, name: w.worker.name, employee_no: w.worker.employee_no,
      position: w.worker.position, days: w.workDays, amount: w.amount, leave: w.leave,
    })),
    total: m.report.totalAmount,
  };
  const { data, error } = await db().from("document_runs")
    .insert({ year, month, created_by: actor.id, data_hash: m.hash, snapshot, storage_path: path })
    .select("id").single();
  if (error || !data) return { ok: false, error: "บันทึกประวัติไม่สำเร็จ" };
  await audit(actor, "documents.generate", "document_run", data.id, { description: `${month}/${year}`, total: m.report.totalAmount });
  revalidatePath("/month");
  return { ok: true };
}

// ---------- WeSafe ----------

// Starts the GitHub Actions run right away when GITHUB_REPO/GITHUB_TOKEN are set.
// Without them the 10-minute schedule in .github/workflows/wesafe.yml picks the jobs up.
async function triggerBot(): Promise<boolean> {
  const repo = process.env.GITHUB_REPO;
  const token = process.env.GITHUB_TOKEN;
  if (!repo || !token) return false;
  try {
    const res = await fetch(`https://api.github.com/repos/${repo}/actions/workflows/wesafe.yml/dispatches`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" },
      body: JSON.stringify({ ref: "main" }),
    });
    return res.status === 204;
  } catch {
    return false;
  }
}

export type QueueResult = { ok: true; queued: number; started: boolean } | { ok: false; error: string };

// pending/review -> sending. Only these two states can be queued, so a sent job can never be sent twice.
export async function queueWesafe(ids: string[]): Promise<QueueResult> {
  const actor = await getActor();
  const clean = ids.filter((i) => /^[0-9a-f-]{36}$/.test(i)).slice(0, 100);
  if (clean.length === 0) return { ok: false, error: "ยังไม่ได้เลือกงาน" };
  const { data: creds } = await db().from("wesafe_credentials").select("id").maybeSingle();
  if (!creds) return { ok: false, error: "ยังไม่ได้ตั้งรหัส WeSafe (ผู้ดูแล → รหัส WeSafe)" };
  const { data, error } = await db().from("jobs")
    .update({ wesafe_status: "sending", wesafe_queued_at: new Date().toISOString(), wesafe_note: "", updated_at: new Date().toISOString() })
    .in("id", clean).in("wesafe_status", ["pending", "review"]).is("deleted_at", null).select("id");
  if (error) return { ok: false, error: "ส่งเข้าคิวไม่สำเร็จ ลองใหม่" };
  const queued = data?.length ?? 0;
  if (queued === 0) return { ok: false, error: "งานที่เลือกไม่อยู่ในสถานะที่ส่งได้" };
  await audit(actor, "wesafe.queue", "job", "", { ids: (data ?? []).map((d) => d.id) });
  const started = await triggerBot();
  revalidatePath("/wesafe");
  revalidatePath("/");
  return { ok: true, queued, started };
}

// A person settles a job the bot flagged: it is in WeSafe (sent), or it is not and should wait (pending).
export async function resolveReview(fd: FormData) {
  const actor = await getActor();
  const id = str(fd, "id", 40);
  const outcome = str(fd, "outcome", 10);
  if (!["sent", "pending"].includes(outcome)) return;
  const { data } = await db().from("jobs")
    .update({
      wesafe_status: outcome,
      wesafe_note: outcome === "sent" ? "ยืนยันด้วยมือว่าอยู่ใน WeSafe แล้ว" : "",
      wesafe_sent_at: outcome === "sent" ? new Date().toISOString() : null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id).eq("wesafe_status", "review").is("deleted_at", null).select("id").maybeSingle();
  if (!data) return;
  await audit(actor, "wesafe.resolve", "job", id, { outcome });
  revalidatePath("/wesafe");
  revalidatePath("/");
}

export async function saveWesafeCredentials(_prev: { error?: string; ok?: boolean } | undefined, fd: FormData) {
  await requireAdmin();
  const username = str(fd, "username", 100);
  const password = String(fd.get("password") ?? "");
  if (!username) return { error: "ใส่รหัสพนักงาน" };
  const { encryptSecret } = await import("./secret");
  const { data: old } = await db().from("wesafe_credentials").select("password_enc").maybeSingle();
  if (!password && !old) return { error: "ใส่รหัสผ่าน" };
  let password_enc = old?.password_enc as string | undefined; // blank password = keep the saved one
  if (password) {
    try { password_enc = await encryptSecret(password); } catch (e) { return { error: (e as Error).message }; }
  }
  const { error } = await db().from("wesafe_credentials")
    .upsert({ id: 1, username, password_enc, updated_at: new Date().toISOString() });
  if (error) return { error: "บันทึกไม่สำเร็จ" };
  await audit(await getActor(), "wesafe.credentials", "settings", "1", { username, passwordChanged: !!password });
  revalidatePath("/admin/wesafe");
  return { ok: true };
}
