import "server-only";
import { cookies } from "next/headers";
import { db, type Worker } from "./db";
import { ADMIN_COOKIE, adminCookieValue, safeEqual } from "./token";

export const ACTOR_COOKIE = "hl_actor";

export async function isAdmin(): Promise<boolean> {
  const jar = await cookies();
  const v = jar.get(ADMIN_COOKIE)?.value ?? "";
  return safeEqual(v, await adminCookieValue());
}

export async function requireAdmin() {
  if (!(await isAdmin())) throw new Error("ต้องใส่ PIN ผู้ดูแลก่อน");
}

// The crew member this device chose as "me". Not a login: it only labels the audit log.
export async function getActor(): Promise<Worker | null> {
  const jar = await cookies();
  const id = jar.get(ACTOR_COOKIE)?.value;
  if (!id || !/^[0-9a-f-]{36}$/.test(id)) return null;
  const { data } = await db().from("workers").select("*").eq("id", id).maybeSingle();
  return (data as Worker | null) ?? null;
}

export async function audit(
  actor: Worker | null,
  action: string,
  entity: string,
  entityId: string,
  detail: Record<string, unknown> = {},
) {
  const { error } = await db().from("audit_log").insert({
    actor_worker_id: actor?.id ?? null,
    actor_name: actor?.name ?? "",
    action,
    entity,
    entity_id: entityId,
    detail,
  });
  if (error) throw new Error("บันทึก audit log ไม่สำเร็จ: " + error.message);
}
