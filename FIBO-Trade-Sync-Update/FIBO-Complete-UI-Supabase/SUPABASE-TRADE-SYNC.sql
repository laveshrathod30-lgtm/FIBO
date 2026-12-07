-- FIBO: private cross-device practice-account storage
-- Run this entire script once in Supabase Dashboard > SQL Editor.
-- The browser's publishable key is safe to use with these RLS policies.

create table if not exists public.fibo_user_state (
  user_id uuid primary key references auth.users(id) on delete cascade,
  state jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.fibo_user_state enable row level security;

-- Remove/recreate only FIBO's policies so this script is safe to run again.
drop policy if exists "FIBO users can read own state" on public.fibo_user_state;
drop policy if exists "FIBO users can insert own state" on public.fibo_user_state;
drop policy if exists "FIBO users can update own state" on public.fibo_user_state;

create policy "FIBO users can read own state"
on public.fibo_user_state for select to authenticated
using (auth.uid() = user_id);

create policy "FIBO users can insert own state"
on public.fibo_user_state for insert to authenticated
with check (auth.uid() = user_id);

create policy "FIBO users can update own state"
on public.fibo_user_state for update to authenticated
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

grant select, insert, update on public.fibo_user_state to authenticated;
