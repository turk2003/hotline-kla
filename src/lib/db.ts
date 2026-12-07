import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let client: SupabaseClient | null = null;

// Service-role client. Only ever imported from server code.
export function db(): SupabaseClient {
  if (!client) {
    const url = process.env.SUPABASE_URL;
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !key) throw new Error("Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY");
    client = createClient(url, key, { auth: { persistSession: false } });
  }
  return client;
}

export type Worker = {
  id: string;
  name: string;
  employee_no: string;
  position: string;
  sort: number;
  active: boolean;
};

export type Job = {
  id: string;
  job_date: string;
  start_time: string;
  job_type: string;
  circuit: string;
  substation: string;
  fea: string;
  description: string;
  wesafe_status: "pending" | "sending" | "sent" | "review";
  created_by: string | null;
  job_workers: { worker_id: string }[];
};

export type Settings = {
  org_name: string;
  fea_name: string;
  rate_per_day: number;
  signer_lead: string;
  signer_head: string;
  signer_manager: string;
};
