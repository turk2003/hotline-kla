import Link from "next/link";
import { db, type Settings, type Worker } from "@/lib/db";
import { isIsoDate, timeBangkok, todayBangkok } from "@/lib/date";
import { JobForm } from "@/components/JobForm";

export default async function NewJob({ searchParams }: PageProps<"/jobs/new">) {
  const sp = await searchParams;
  const raw = typeof sp.d === "string" ? sp.d : "";
  const [{ data: workers }, { data: types }, { data: settings }, { data: lookups }] = await Promise.all([
    db().from("workers").select("*").eq("active", true).order("sort").order("created_at"),
    db().from("job_types").select("name").eq("active", true).order("sort"),
    db().from("settings").select("*").eq("id", 1).maybeSingle(),
    db().from("lookups").select("kind, name").eq("active", true).order("sort"),
  ]);
  const opts = (kind: string) =>
    ((lookups as { kind: string; name: string }[]) ?? []).filter((l) => l.kind === kind).map((l) => l.name);
  const date = isIsoDate(raw) ? raw : todayBangkok();
  return (
    <div className="narrow">
      <Link href={`/?d=${date}`} className="text-[var(--primary)] font-semibold inline-flex items-center min-h-[44px]">‹ กลับปฏิทิน</Link>
      <h1 className="text-2xl font-bold mb-3">ลงงานใหม่</h1>
      <JobForm
        workers={(workers as Worker[]) ?? []}
        jobTypes={((types as { name: string }[]) ?? []).map((t) => t.name)}
        substations={opts("substation")}
        feas={opts("fea")}
        defaultFea={(settings as Settings | null)?.fea_name ?? ""}
        defaultDate={date}
        defaultTime={timeBangkok()}
      />
    </div>
  );
}
