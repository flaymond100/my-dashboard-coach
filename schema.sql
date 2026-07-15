-- Coaching client payment tracker — schema
--
-- Run this once in the Supabase SQL editor (Project → SQL Editor → New query)
-- on a fresh project. Safe to re-run: uses "if not exists" / "or replace" where
-- possible, but policies will error on re-run if they already exist — drop them
-- first if you need to change them.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- clients
-- ---------------------------------------------------------------------------
create table if not exists clients (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name           text not null,
  contact        text,
  tier           text,
  monthly_price  numeric not null check (monthly_price >= 0),
  status         text not null default 'active' check (status in ('active', 'paused', 'archived')),
  joined_at      date not null default current_date
);

create index if not exists clients_status_idx on clients (status);

-- ---------------------------------------------------------------------------
-- payments
-- ---------------------------------------------------------------------------
-- A payment row for (client_id, period) means that client paid for that
-- month. There is no "unpaid" row — absence of a row *is* the unpaid state.
-- Nothing pre-generates rows per client per month; the dashboard derives paid
-- vs. unpaid with a left join against the selected period.
create table if not exists payments (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  client_id  uuid not null references clients (id) on delete cascade,
  period     text not null check (period ~ '^\d{4}-\d{2}$'),
  amount     numeric not null check (amount >= 0),
  paid_on    date not null default current_date,
  method     text check (method in ('transfer', 'stripe', 'cash', 'other')),
  note       text,
  unique (client_id, period)
);

create index if not exists payments_period_idx on payments (period);

-- ---------------------------------------------------------------------------
-- extra_income — one-off income for a month that isn't a client's recurring
-- fee (e.g. a private lesson). Counts toward the dashboard's "collected"
-- total but has no client_id and doesn't affect the paid/unpaid count.
-- ---------------------------------------------------------------------------
create table if not exists extra_income (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  period      text not null check (period ~ '^\d{4}-\d{2}$'),
  amount      numeric not null check (amount >= 0),
  note        text,
  received_on date not null default current_date
);

create index if not exists extra_income_period_idx on extra_income (period);

-- ---------------------------------------------------------------------------
-- Row Level Security — single-user app, every row is scoped to its owner.
-- ---------------------------------------------------------------------------
alter table clients enable row level security;
alter table payments enable row level security;
alter table extra_income enable row level security;

create policy "clients_owner_only" on clients
  for all
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

create policy "payments_owner_only" on payments
  for all
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

create policy "extra_income_owner_only" on extra_income
  for all
  using (user_id = auth.uid())
  with check (user_id = auth.uid());
