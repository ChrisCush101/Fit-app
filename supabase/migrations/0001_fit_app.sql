-- Fit-app: the whole database in one paste. Run it once in the Supabase SQL Editor.
-- Safe to run more than once.

-- One row per set. Every row belongs to one signed-in user.
create table if not exists public.workout_sets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  performed_at timestamptz not null,
  workout_name text not null default '',
  duration_min int,
  exercise text not null,
  set_order int not null default 0,
  weight numeric not null default 0,
  reps numeric not null default 0,
  distance numeric,
  seconds numeric,
  rpe numeric,
  notes text,
  set_type text not null default 'normal',
  created_at timestamptz not null default now(),
  unique (user_id, performed_at, exercise, set_order, weight, reps)
);

create index if not exists workout_sets_user_time on public.workout_sets (user_id, performed_at desc);

alter table public.workout_sets enable row level security;
drop policy if exists "own rows" on public.workout_sets;
create policy "own rows" on public.workout_sets for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Saved workout templates.
create table if not exists public.workout_templates (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null,
  exercises jsonb not null default '[]'::jsonb,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

alter table public.workout_templates enable row level security;
drop policy if exists "own rows" on public.workout_templates;
create policy "own rows" on public.workout_templates for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Lets a signed-in person delete their own account (their workouts and templates go with it).
create or replace function public.delete_my_account()
returns void
language sql
security definer
set search_path = public, auth
as $$
  delete from auth.users where id = (select auth.uid());
$$;

revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

notify pgrst, 'reload schema';
