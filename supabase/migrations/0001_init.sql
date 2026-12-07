-- Hotline workflow: phase 1 schema
-- RLS is enabled on every table with NO policies: the anon key can do nothing.
-- All access goes through Next.js server code using the service-role key.

create extension if not exists pgcrypto;

create table workers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  employee_no text not null default '',
  position text not null default '',
  sort int not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table settings (
  id int primary key default 1 check (id = 1),
  org_name text not null default 'ผปบ.กฟส.แกลง',
  fea_name text not null default 'กฟส.แกลง',
  rate_per_day int not null default 150,
  signer_lead text not null default '',
  signer_head text not null default '',
  signer_manager text not null default ''
);
insert into settings (id) values (1);

create table job_types (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  sort int not null default 0,
  active boolean not null default true
);
insert into job_types (name, sort) values
  ('ปอกเชื่อมสายแรงสูง', 1),
  ('ปลดเชื่อมสายแรงสูง', 2),
  ('เชื่อมสายแรงสูง', 3),
  ('ปักเสาแซมไลน์', 4),
  ('เปลี่ยนอุปกรณ์แรงสูงชำรุด', 5),
  ('เปลี่ยนลูกถ้วยชำรุด', 6),
  ('เปลี่ยนลูกถ้วยแรงสูง', 7),
  ('เปลี่ยนสเปเซอร์ชำรุด', 8),
  ('แก้ไขสายแรงสูงขาด', 9),
  ('ตัดต้นไม้ใกล้สายแรงสูง', 10),
  ('ติดตั้งใบมีด', 11),
  ('ติดตั้งอุปกรณ์แรงสูง', 12);

create table lookups (
  kind text not null check (kind in ('substation','fea')),
  name text not null,
  sort int not null default 0,
  active boolean not null default true,
  primary key (kind, name)
);
-- Seeded from the November 2569 reports so spelling stays consistent.
insert into lookups (kind, name, sort) values
  ('fea','กฟส.แกลง',1),('fea','กฟส.นายายอาม',2),('fea','กฟส.ปลวกแดง',3),('fea','กฟส.บ้านค่าย',4),
  ('substation','แกลง 1',1),('substation','แกลง 3',2),('substation','แกลง 4',3),
  ('substation','นายายอาม',4),('substation','ปลวกแดง 6',5),('substation','บ้านค่าย',6),('substation','วังจันทร์',7);

create table jobs (
  id uuid primary key default gen_random_uuid(),
  job_date date not null,
  start_time time not null,
  job_type text not null,
  circuit text not null default '',
  substation text not null default '',
  fea text not null,
  description text not null,
  wesafe_status text not null default 'pending'
    check (wesafe_status in ('pending','sending','sent','review')),
  created_by uuid references workers(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index jobs_date_idx on jobs (job_date) where deleted_at is null;

create table job_workers (
  job_id uuid not null references jobs(id) on delete cascade,
  worker_id uuid not null references workers(id),
  primary key (job_id, worker_id)
);

create table audit_log (
  id bigserial primary key,
  at timestamptz not null default now(),
  actor_worker_id uuid references workers(id),
  actor_name text not null default '',
  action text not null,
  entity text not null,
  entity_id text not null default '',
  detail jsonb not null default '{}'::jsonb
);
create index audit_log_at_idx on audit_log (at desc);

alter table workers enable row level security;
alter table settings enable row level security;
alter table job_types enable row level security;
alter table lookups enable row level security;
alter table jobs enable row level security;
alter table job_workers enable row level security;
alter table audit_log enable row level security;
