-- TraceLab Persistent Workspace Schema & Row-Level Security
-- Run this in the Supabase SQL Editor after 001_profiles.sql

create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  name text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.workspace_nodes (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  parent_id uuid references public.workspace_nodes (id) on delete cascade,
  node_type text not null check (node_type in ('folder', 'file')),
  name text not null,
  language text check (language in ('c', 'python')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Prevent duplicate names inside the same folder (including root where parent_id is null)
create unique index if not exists idx_workspace_nodes_unique_name
  on public.workspace_nodes (
    project_id,
    coalesce(parent_id, '00000000-0000-0000-0000-000000000000'::uuid),
    lower(name)
  );

create table if not exists public.file_contents (
  file_id uuid primary key references public.workspace_nodes (id) on delete cascade,
  content text not null default '',
  revision integer not null default 1,
  updated_at timestamptz not null default now()
);

-- Keep updated_at current
create or replace function public.handle_workspace_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists on_projects_updated on public.projects;
create trigger on_projects_updated
  before update on public.projects
  for each row execute function public.handle_workspace_updated_at();

drop trigger if exists on_workspace_nodes_updated on public.workspace_nodes;
create trigger on_workspace_nodes_updated
  before update on public.workspace_nodes
  for each row execute function public.handle_workspace_updated_at();

drop trigger if exists on_file_contents_updated on public.file_contents;
create trigger on_file_contents_updated
  before update on public.file_contents
  for each row execute function public.handle_workspace_updated_at();

-- Enable RLS
alter table public.projects enable row level security;
alter table public.workspace_nodes enable row level security;
alter table public.file_contents enable row level security;

-- Projects RLS
drop policy if exists "Users manage own projects" on public.projects;
create policy "Users manage own projects"
  on public.projects
  for all
  to authenticated
  using (auth.uid() = owner_id)
  with check (auth.uid() = owner_id);

-- Workspace nodes RLS (via parent project ownership)
drop policy if exists "Users manage own workspace nodes" on public.workspace_nodes;
create policy "Users manage own workspace nodes"
  on public.workspace_nodes
  for all
  to authenticated
  using (
    exists (
      select 1 from public.projects p
      where p.id = project_id and p.owner_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.projects p
      where p.id = project_id and p.owner_id = auth.uid()
    )
  );

-- File contents RLS (via workspace_nodes -> projects ownership)
drop policy if exists "Users manage own file contents" on public.file_contents;
create policy "Users manage own file contents"
  on public.file_contents
  for all
  to authenticated
  using (
    exists (
      select 1
      from public.workspace_nodes n
      join public.projects p on p.id = n.project_id
      where n.id = file_id and p.owner_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1
      from public.workspace_nodes n
      join public.projects p on p.id = n.project_id
      where n.id = file_id and p.owner_id = auth.uid()
    )
  );
