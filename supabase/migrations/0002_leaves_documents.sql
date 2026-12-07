-- Phase 2: leave marks and generated-document archive.

-- Leave is explicit. The old reports show absence on team workdays does not equal leave.
create table leaves (
  worker_id uuid not null references workers(id),
  leave_date date not null,
  type text not null check (type in ('sick','personal','vacation','official')),
  created_by uuid references workers(id),
  created_at timestamptz not null default now(),
  primary key (worker_id, leave_date)
);

-- One row per "generate documents" run. Files live in Storage under path.
create table document_runs (
  id uuid primary key default gen_random_uuid(),
  year int not null,
  month int not null check (month between 1 and 12),
  created_at timestamptz not null default now(),
  created_by uuid references workers(id),
  data_hash text not null,          -- hash of the month's jobs, crews and leave at generation time
  snapshot jsonb not null,          -- roster, signers and rate as they were on that day
  storage_path text not null        -- zip in the documents bucket
);
create index document_runs_month_idx on document_runs (year, month, created_at desc);

alter table leaves enable row level security;
alter table document_runs enable row level security;
