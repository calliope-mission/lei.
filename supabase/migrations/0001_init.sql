-- her. — initial schema. Two storage tiers plus quota, exactly as
-- docs/architecture.md draws them. NO pgvector, ever: an embedding of the
-- portrait is the portrait (decision logged 2026-08-17 in product-status.md).
--
-- Tier 1 (cycles): dates and settings, plaintext under RLS. It is a date.
-- Tier 2 (vault_blobs): ciphertext only. The server can never read these —
--   encryption happens client-side with a device-held DEK; the wrapped copy
--   is under a KEK derived from a one-time recovery code the server never sees.

-- ── Tier 1: cycle state ───────────────────────────────────────────────────────

create table public.cycles (
  user_id           uuid primary key references auth.users (id) on delete cascade,
  last_period_start date,
  avg_cycle_days    smallint not null default 28
                    check (avg_cycle_days between 21 and 40),
  settings          jsonb not null default '{}'::jsonb,
  updated_at        timestamptz not null default now()
);

alter table public.cycles enable row level security;

create policy "own cycle row"
  on public.cycles
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- ── Tier 2: the vault. Opaque to us. ─────────────────────────────────────────

create table public.vault_blobs (
  user_id     uuid not null references auth.users (id) on delete cascade,
  -- Which blob: 'portrait', 'observations', 'chat'. A short label, never content.
  name        text not null check (char_length(name) <= 32),
  ciphertext  bytea not null,
  iv          bytea not null,
  -- DEK wrapped under the recovery-code KEK. Present on the 'keyring' row only.
  wrapped_dek bytea,
  version     integer not null default 1,
  updated_at  timestamptz not null default now(),
  primary key (user_id, name)
);

alter table public.vault_blobs enable row level security;

create policy "own vault rows"
  on public.vault_blobs
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- ── Quota ─────────────────────────────────────────────────────────────────────

create table public.usage_counters (
  user_id uuid not null references auth.users (id) on delete cascade,
  day     date not null,
  count   integer not null default 0 check (count >= 0),
  primary key (user_id, day)
);

alter table public.usage_counters enable row level security;

create policy "own usage rows"
  on public.usage_counters
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- updated_at maintenance, shared trigger.

create function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger cycles_touch before update on public.cycles
  for each row execute function public.touch_updated_at();

create trigger vault_blobs_touch before update on public.vault_blobs
  for each row execute function public.touch_updated_at();
