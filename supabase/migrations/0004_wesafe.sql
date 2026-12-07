-- Phase 3: WeSafe sending.
-- Status flow on jobs.wesafe_status:
--   pending -> (user presses send) sending -> (bot) sent
--   sending -> review  when the bot is not sure (duplicate suspected, save not confirmed, error)
--   review  -> sending (retry) | sent (user confirmed by hand) | pending (user gave up)

alter table jobs
  add column wesafe_note text not null default '',
  add column wesafe_sent_at timestamptz,
  add column wesafe_attempts int not null default 0,
  add column wesafe_queued_at timestamptz;

-- One WeSafe account for the team. The password is encrypted by the app (AES-GCM, key in WESAFE_KEY),
-- so a database dump alone does not reveal it.
create table wesafe_credentials (
  id int primary key default 1 check (id = 1),
  username text not null,
  password_enc text not null,
  updated_at timestamptz not null default now()
);
alter table wesafe_credentials enable row level security;

-- One row per bot run, for the history shown on /admin/wesafe.
create table wesafe_runs (
  id bigserial primary key,
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  mode text not null default 'dry',
  sent int not null default 0,
  review int not null default 0,
  note text not null default ''
);
alter table wesafe_runs enable row level security;

-- Claim a batch of queued jobs atomically so two runs never take the same job.
create or replace function claim_wesafe_jobs(max_jobs int default 20)
returns setof jobs language sql as $$
  update jobs set wesafe_attempts = wesafe_attempts + 1, updated_at = now()
  where id in (
    select id from jobs
    where wesafe_status = 'sending' and deleted_at is null
    order by job_date, start_time
    limit max_jobs
    for update skip locked
  )
  returning *;
$$;
revoke all on function claim_wesafe_jobs(int) from public, anon, authenticated;
