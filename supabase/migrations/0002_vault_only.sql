-- lei. — the vault-only schema. On top of the applied 0001_init; the three
-- her. tables held only smoke rows and go. NO pgvector, ever: an embedding
-- of the portrait is the portrait (decision logged 2026-08-17).
--
-- After this migration the server holds exactly three things about a user:
--   vault     one ciphertext blob per user plus the wrapped key material.
--             The server can never read it — encryption happens client-side
--             with a non-extractable DEK; the wrapped copy is under a KEK
--             derived from a recovery code the server never sees.
--   consents  Art. 7(1) proof: which text, in which language, when. No content.
--   auth.users the email, if he upgraded. Anonymous users hold nothing and
--             are swept after 30 days.
-- Cycle dates are gone from the server entirely: the browser computes day,
-- phase and band and sends only those. Quota moved to the gateway's Durable
-- Object, so usage_counters goes too.

drop table public.cycles;
drop table public.usage_counters;
drop table public.vault_blobs;

-- ── The vault. One row per user, opaque to us. ───────────────────────────────

create table public.vault (
  user_id     uuid primary key references auth.users (id) on delete cascade,
  ciphertext  bytea not null,
  iv          bytea not null,
  -- Compare-and-set counter. The client writes `version = version + 1 where
  -- version = :seen`; zero rows updated means another device got there first.
  version     bigint not null default 1,
  -- DEK wrapped under the recovery-code KEK; salt for the HKDF that derives it.
  wrapped_dek bytea not null,
  kdf_salt    bytea not null,
  updated_at  timestamptz not null default now()
);

alter table public.vault enable row level security;

create policy "own vault row"
  on public.vault
  for all
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Explicit grants: the logged-out role gets nothing at all (TRUNCATE ignores
-- RLS, so a blanket default grant is not harmless); the logged-in role gets
-- exactly what sync does. Deletion is the auth.users cascade, never a client.
revoke all on public.vault from public, anon;
grant select, insert, update on public.vault to authenticated;

create trigger vault_touch before update on public.vault
  for each row execute function public.touch_updated_at();

-- ── Consent receipts. Proof, not content. ────────────────────────────────────

create table public.consents (
  user_id      uuid not null references auth.users (id) on delete cascade,
  kind         text not null check (kind in ('her-data', 'her-context-to-ai')),
  -- Which revision of the consent text he accepted; a new revision is a new row.
  text_version text not null,
  lang         text not null check (lang in ('es', 'en', 'it')),
  accepted_at  timestamptz not null default now(),
  primary key (user_id, kind, text_version)
);

alter table public.consents enable row level security;

create policy "own consent rows"
  on public.consents
  for all
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

revoke all on public.consents from public, anon;
grant select, insert on public.consents to authenticated;

-- ── Account deletion, from the client, without a service-role key. ───────────
-- Deleting the auth user cascades vault and consents. security definer so the
-- authenticated role can reach auth.users; auth.uid() so it can only reach
-- its own row.

create function public.delete_own_account()
returns void
language sql
security definer
set search_path = ''
as $$
  delete from auth.users where id = auth.uid();
$$;

revoke all on function public.delete_own_account() from public, anon;
grant execute on function public.delete_own_account() to authenticated;

-- ── The anonymous sweep. ─────────────────────────────────────────────────────
-- Anonymous sessions never sync, so an anonymous auth.users row that is a
-- month old is a phone that moved on. The vault guard is belt and braces:
-- an upgraded user is no longer anonymous, but a row with a vault is never
-- swept regardless. Guarded so a Postgres without pg_cron still migrates.

do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule(
      'lei-anon-sweep',
      '17 3 * * *',
      $job$
        delete from auth.users u
         where u.is_anonymous
           and u.created_at < now() - interval '30 days'
           and not exists (select 1 from public.vault v where v.user_id = u.id)
      $job$
    );
  else
    raise notice 'pg_cron unavailable: lei-anon-sweep not scheduled';
  end if;
end
$$;
