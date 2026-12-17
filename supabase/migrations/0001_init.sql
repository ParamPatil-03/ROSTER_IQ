-- ROSTER-IQ PostgreSQL / Supabase Schema (Per-Visitor Workspaces)
-- Safe to paste directly into the Supabase SQL Editor.

create table if not exists public.workspaces (
  id uuid primary key,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  version integer not null default 1 check (version >= 1)
);

create table if not exists public.pods (
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  id text not null,
  name text not null,
  lead_employee_id text not null default '',
  description text not null default '',
  primary key (workspace_id, id)
);

create table if not exists public.employees (
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  id text not null,
  name text not null,
  email text not null,
  pod_id text not null,
  is_pod_lead boolean not null default false,
  active boolean not null default true,
  weekly_off_days integer[] not null default '{}'::integer[] check (weekly_off_days <@ array[0,1,2,3,4,5,6]),
  preferred_off_days integer[] not null default '{}'::integer[] check (preferred_off_days <@ array[0,1,2,3,4,5,6]),
  max_working_days_per_week integer not null default 6 check (max_working_days_per_week between 1 and 7),
  max_daily_workload integer not null default 3 check (max_daily_workload >= 1),
  weekly_off_mode text not null default 'FIXED' check (weekly_off_mode in ('FIXED', 'FLEXIBLE')),
  primary key (workspace_id, id),
  foreign key (workspace_id, pod_id) references public.pods(workspace_id, id) on delete cascade
);

create table if not exists public.processes (
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  id text not null,
  code text not null,
  name text not null,
  description text not null default '',
  primary key (workspace_id, id)
);

create table if not exists public.brands (
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  id text not null,
  name text not null,
  pod_id text not null,
  active boolean not null default true,
  owner_model text not null check (owner_model in ('SINGLE_OWNER', 'MULTI_OWNER')),
  primary key (workspace_id, id),
  foreign key (workspace_id, pod_id) references public.pods(workspace_id, id) on delete cascade
);

create table if not exists public.calendars (
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  id text not null,
  name text not null,
  working_weekdays integer[] not null check (working_weekdays <@ array[0,1,2,3,4,5,6]),
  exclude_public_holidays boolean not null default true,
  description text not null default '',
  primary key (workspace_id, id)
);

create table if not exists public.brand_process_rules (
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  id text not null,
  brand_id text not null,
  process_id text not null,
  calendar_id text not null,
  min_headcount integer not null check (min_headcount >= 0),
  is_active boolean not null default true,
  workload_units integer not null default 1 check (workload_units >= 1),
  primary key (workspace_id, id),
  foreign key (workspace_id, brand_id) references public.brands(workspace_id, id) on delete cascade,
  foreign key (workspace_id, process_id) references public.processes(workspace_id, id) on delete cascade,
  foreign key (workspace_id, calendar_id) references public.calendars(workspace_id, id) on delete restrict
);

create table if not exists public.coverage_overrides (
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  id text not null,
  brand_process_rule_id text not null,
  override_type text not null check (override_type in ('WEEKDAY', 'SPECIFIC_DATE')),
  weekday integer check (weekday is null or (weekday between 0 and 6)),
  specific_date text check (specific_date is null or specific_date ~ '^\d{4}-\d{2}-\d{2}$'),
  min_headcount integer not null check (min_headcount >= 0),
  note text,
  primary key (workspace_id, id),
  foreign key (workspace_id, brand_process_rule_id) references public.brand_process_rules(workspace_id, id) on delete cascade
);

create table if not exists public.assignments (
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  id text not null,
  employee_id text not null,
  brand_id text not null,
  process_id text not null,
  is_primary boolean not null default true,
  primary key (workspace_id, id),
  foreign key (workspace_id, employee_id) references public.employees(workspace_id, id) on delete cascade,
  foreign key (workspace_id, brand_id) references public.brands(workspace_id, id) on delete cascade,
  foreign key (workspace_id, process_id) references public.processes(workspace_id, id) on delete cascade
);

create table if not exists public.leaves (
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  id text not null,
  employee_id text not null,
  type text not null check (type in ('PLANNED_LEAVE', 'COMP_OFF', 'UNAVAILABLE')),
  start_date text not null check (start_date ~ '^\d{4}-\d{2}-\d{2}$'),
  end_date text not null check (end_date ~ '^\d{4}-\d{2}-\d{2}$' and end_date >= start_date),
  status text not null check (status in ('APPROVED', 'PENDING', 'REJECTED')),
  reason text not null default '',
  primary key (workspace_id, id),
  foreign key (workspace_id, employee_id) references public.employees(workspace_id, id) on delete cascade
);

create table if not exists public.holidays (
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  id text not null,
  date text not null check (date ~ '^\d{4}-\d{2}-\d{2}$'),
  name text not null,
  is_active boolean not null default true,
  primary key (workspace_id, id)
);

create table if not exists public.workspace_settings (
  workspace_id uuid primary key references public.workspaces(id) on delete cascade,
  engine_settings jsonb not null,
  org_settings jsonb not null,
  assumptions jsonb not null,
  schema_version integer not null default 1
);

create table if not exists public.roster_months (
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  month text not null check (month ~ '^\d{4}-\d{2}$'),
  status text not null check (status in ('NONE', 'DRAFT', 'PUBLISHED')),
  entries jsonb not null default '[]'::jsonb,
  generated_with text not null,
  generated_at_counter integer not null default 1,
  changed_since_publish boolean not null default false,
  publish_note text,
  primary key (workspace_id, month)
);

create table if not exists public.activity_log (
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  id text not null,
  seq integer not null,
  action_type text not null,
  role_label text not null,
  summary text not null,
  raised_count integer not null default 0,
  resolved_count integer not null default 0,
  primary key (workspace_id, id)
);

-- Indexes
create index if not exists idx_employees_workspace_pod on public.employees (workspace_id, pod_id);
create index if not exists idx_assignments_workspace_emp on public.assignments (workspace_id, employee_id);
create index if not exists idx_assignments_workspace_brand on public.assignments (workspace_id, brand_id);
create index if not exists idx_leaves_workspace_emp on public.leaves (workspace_id, employee_id);
create index if not exists idx_activity_workspace_seq on public.activity_log (workspace_id, seq desc);
create index if not exists idx_workspaces_updated on public.workspaces (updated_at);

-- Deny-by-default RLS on every table (service role bypasses RLS)
alter table public.workspaces enable row level security;
alter table public.pods enable row level security;
alter table public.employees enable row level security;
alter table public.processes enable row level security;
alter table public.brands enable row level security;
alter table public.calendars enable row level security;
alter table public.brand_process_rules enable row level security;
alter table public.coverage_overrides enable row level security;
alter table public.assignments enable row level security;
alter table public.leaves enable row level security;
alter table public.holidays enable row level security;
alter table public.workspace_settings enable row level security;
alter table public.roster_months enable row level security;
alter table public.activity_log enable row level security;

-- Transactional atomic workspace save with optimistic locking
create or replace function public.save_workspace(
  p_workspace uuid,
  p_expected_version integer,
  p_payload jsonb
) returns integer
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare
  v_current_version integer;
  v_new_version integer;
begin
  select version into v_current_version
  from public.workspaces
  where id = p_workspace
  for update;

  if not found then
    insert into public.workspaces (id, version)
    values (p_workspace, 1)
    returning version into v_current_version;
  end if;

  if v_current_version <> p_expected_version then
    raise exception 'VERSION_CONFLICT:%', v_current_version using errcode = '40001';
  end if;

  -- Clear child tables in dependency-safe order
  delete from public.activity_log where workspace_id = p_workspace;
  delete from public.roster_months where workspace_id = p_workspace;
  delete from public.workspace_settings where workspace_id = p_workspace;
  delete from public.holidays where workspace_id = p_workspace;
  delete from public.leaves where workspace_id = p_workspace;
  delete from public.assignments where workspace_id = p_workspace;
  delete from public.coverage_overrides where workspace_id = p_workspace;
  delete from public.brand_process_rules where workspace_id = p_workspace;
  delete from public.calendars where workspace_id = p_workspace;
  delete from public.brands where workspace_id = p_workspace;
  delete from public.processes where workspace_id = p_workspace;
  delete from public.employees where workspace_id = p_workspace;
  delete from public.pods where workspace_id = p_workspace;

  insert into public.pods (workspace_id, id, name, lead_employee_id, description)
  select p_workspace, r.id, r.name, coalesce(r.lead_employee_id, ''), coalesce(r.description, '')
  from jsonb_to_recordset(coalesce(p_payload->'pods', '[]'::jsonb)) as r(
    id text, name text, lead_employee_id text, description text
  );

  insert into public.employees (
    workspace_id, id, name, email, pod_id, is_pod_lead, active,
    weekly_off_days, preferred_off_days, max_working_days_per_week,
    max_daily_workload, weekly_off_mode
  )
  select
    p_workspace, r.id, r.name, r.email, r.pod_id, coalesce(r.is_pod_lead, false),
    coalesce(r.active, true), coalesce(r.weekly_off_days, '{}'::integer[]),
    coalesce(r.preferred_off_days, '{}'::integer[]),
    coalesce(r.max_working_days_per_week, 6),
    coalesce(r.max_daily_workload, 3),
    coalesce(r.weekly_off_mode, 'FIXED')
  from jsonb_to_recordset(coalesce(p_payload->'employees', '[]'::jsonb)) as r(
    id text, name text, email text, pod_id text, is_pod_lead boolean, active boolean,
    weekly_off_days integer[], preferred_off_days integer[],
    max_working_days_per_week integer, max_daily_workload integer, weekly_off_mode text
  );

  insert into public.processes (workspace_id, id, code, name, description)
  select p_workspace, r.id, r.code, r.name, coalesce(r.description, '')
  from jsonb_to_recordset(coalesce(p_payload->'processes', '[]'::jsonb)) as r(
    id text, code text, name text, description text
  );

  insert into public.brands (workspace_id, id, name, pod_id, active, owner_model)
  select p_workspace, r.id, r.name, r.pod_id, coalesce(r.active, true), r.owner_model
  from jsonb_to_recordset(coalesce(p_payload->'brands', '[]'::jsonb)) as r(
    id text, name text, pod_id text, active boolean, owner_model text
  );

  insert into public.calendars (workspace_id, id, name, working_weekdays, exclude_public_holidays, description)
  select p_workspace, r.id, r.name, coalesce(r.working_weekdays, '{}'::integer[]), coalesce(r.exclude_public_holidays, true), coalesce(r.description, '')
  from jsonb_to_recordset(coalesce(p_payload->'calendars', '[]'::jsonb)) as r(
    id text, name text, working_weekdays integer[], exclude_public_holidays boolean, description text
  );

  insert into public.brand_process_rules (workspace_id, id, brand_id, process_id, calendar_id, min_headcount, is_active, workload_units)
  select p_workspace, r.id, r.brand_id, r.process_id, r.calendar_id, r.min_headcount, coalesce(r.is_active, true), coalesce(r.workload_units, 1)
  from jsonb_to_recordset(coalesce(p_payload->'brand_process_rules', '[]'::jsonb)) as r(
    id text, brand_id text, process_id text, calendar_id text, min_headcount integer, is_active boolean, workload_units integer
  );

  insert into public.coverage_overrides (workspace_id, id, brand_process_rule_id, override_type, weekday, specific_date, min_headcount, note)
  select p_workspace, r.id, r.brand_process_rule_id, r.override_type, r.weekday, r.specific_date, r.min_headcount, r.note
  from jsonb_to_recordset(coalesce(p_payload->'coverage_overrides', '[]'::jsonb)) as r(
    id text, brand_process_rule_id text, override_type text, weekday integer, specific_date text, min_headcount integer, note text
  );

  insert into public.assignments (workspace_id, id, employee_id, brand_id, process_id, is_primary)
  select p_workspace, r.id, r.employee_id, r.brand_id, r.process_id, coalesce(r.is_primary, true)
  from jsonb_to_recordset(coalesce(p_payload->'assignments', '[]'::jsonb)) as r(
    id text, employee_id text, brand_id text, process_id text, is_primary boolean
  );

  insert into public.leaves (workspace_id, id, employee_id, type, start_date, end_date, status, reason)
  select p_workspace, r.id, r.employee_id, r.type, r.start_date, r.end_date, r.status, coalesce(r.reason, '')
  from jsonb_to_recordset(coalesce(p_payload->'leaves', '[]'::jsonb)) as r(
    id text, employee_id text, type text, start_date text, end_date text, status text, reason text
  );

  insert into public.holidays (workspace_id, id, date, name, is_active)
  select p_workspace, r.id, r.date, r.name, coalesce(r.is_active, true)
  from jsonb_to_recordset(coalesce(p_payload->'holidays', '[]'::jsonb)) as r(
    id text, date text, name text, is_active boolean
  );

  insert into public.workspace_settings (workspace_id, engine_settings, org_settings, assumptions, schema_version)
  values (
    p_workspace,
    coalesce(p_payload->'settings'->'engine_settings', '{}'::jsonb),
    coalesce(p_payload->'settings'->'org_settings', '{}'::jsonb),
    coalesce(p_payload->'settings'->'assumptions', '[]'::jsonb),
    coalesce((p_payload->'settings'->>'schema_version')::integer, 1)
  );

  insert into public.roster_months (workspace_id, month, status, entries, generated_with, generated_at_counter, changed_since_publish, publish_note)
  select p_workspace, r.month, r.status, coalesce(r.entries, '[]'::jsonb), r.generated_with, coalesce(r.generated_at_counter, 1), coalesce(r.changed_since_publish, false), r.publish_note
  from jsonb_to_recordset(coalesce(p_payload->'roster_months', '[]'::jsonb)) as r(
    month text, status text, entries jsonb, generated_with text, generated_at_counter integer, changed_since_publish boolean, publish_note text
  );

  -- Cap activity_log to latest 200 rows per workspace
  insert into public.activity_log (workspace_id, id, seq, action_type, role_label, summary, raised_count, resolved_count)
  select p_workspace, r.id, r.seq, r.action_type, r.role_label, r.summary, coalesce(r.raised_count, 0), coalesce(r.resolved_count, 0)
  from jsonb_to_recordset(coalesce(p_payload->'activity_log', '[]'::jsonb)) as r(
    id text, seq integer, action_type text, role_label text, summary text, raised_count integer, resolved_count integer
  )
  order by r.seq desc
  limit 200;

  v_new_version := v_current_version + 1;
  update public.workspaces
  set version = v_new_version,
      updated_at = now()
  where id = p_workspace;

  return v_new_version;
end;
$$;

-- Documented maintenance helper (run manually or via cron if needed; not scheduled)
create or replace function public.purge_old_workspaces(p_days integer default 30)
returns integer
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare
  v_deleted integer;
begin
  delete from public.workspaces
  where updated_at < now() - make_interval(days => greatest(1, p_days));
  get diagnostics v_deleted = row_count;
  return v_deleted;
end;
$$;

revoke all on function public.save_workspace(uuid, integer, jsonb) from public, anon, authenticated;
grant execute on function public.save_workspace(uuid, integer, jsonb) to service_role;

revoke all on function public.purge_old_workspaces(integer) from public, anon, authenticated;
grant execute on function public.purge_old_workspaces(integer) to service_role;
