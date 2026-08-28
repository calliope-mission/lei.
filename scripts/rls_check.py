"""Verify the vault-only schema the way Postgres actually evaluates it: as the
`authenticated` role with a JWT claims GUC set, which is exactly what PostgREST
does per request. Independent of whether anonymous sign-ins are enabled.

    uv run --with "psycopg[binary]" python scripts/rls_check.py

DSN from HER_DSN or LEI_DSN; default is the local stack. Everything happens
inside one transaction that is ROLLED BACK, so the database is untouched: no
leftover users, no leftover rows.
"""

import os
import sys
import uuid

import psycopg

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")

DSN = (
    os.environ.get("HER_DSN")
    or os.environ.get("LEI_DSN")
    or "postgresql://postgres:postgres@127.0.0.1:55322/postgres"
)

A = str(uuid.UUID(int=0xA1))
B = str(uuid.UUID(int=0xB2))
OLD_ANON = str(uuid.UUID(int=0xC3))  # anonymous, 31 days old, no vault -> swept
NEW_ANON = str(uuid.UUID(int=0xD4))  # anonymous, 1 day old -> kept
OLD_VAULTED = str(uuid.UUID(int=0xE5))  # anonymous, old, but holds a vault -> kept
ALL = [A, B, OLD_ANON, NEW_ANON, OLD_VAULTED]

ok = True


def check(label, condition, detail=""):
    global ok
    ok = ok and bool(condition)
    tag = "PASS" if condition else "FAIL"
    print(f"  [{tag}] {label}" + (f" -- {detail}" if detail else ""))


def as_user(cur, uid):
    """Become an ordinary logged-in user, exactly as PostgREST does."""
    cur.execute("reset role")
    cur.execute("select set_config('request.jwt.claims', %s, true)",
                ['{"sub":"%s","role":"authenticated"}' % uid])
    cur.execute("set local role authenticated")


def as_anon(cur):
    cur.execute("reset role")
    cur.execute("select set_config('request.jwt.claims', NULL, true)")
    cur.execute("set local role anon")


def as_postgres(cur):
    cur.execute("reset role")


def denied(cur, sql, params=None):
    """Run inside a savepoint; True if Postgres refused it. The rollback also
    undoes any SET LOCAL made after the savepoint, so callers re-assume a role."""
    cur.execute("savepoint probe")
    try:
        cur.execute(sql, params)
        return False
    except (psycopg.errors.InsufficientPrivilege, psycopg.errors.CheckViolation):
        cur.execute("rollback to savepoint probe")
        return True


def add_user(cur, uid, *, anonymous=False, age_days=0):
    cur.execute(
        """insert into auth.users (id, aud, role, email, is_anonymous, created_at, updated_at)
           values (%s, 'authenticated', 'authenticated', %s, %s,
                   now() - make_interval(days => %s), now())""",
        [uid, None if anonymous else f"rls-test-{uid[-8:]}@example.invalid", anonymous, age_days],
    )


def insert_vault(cur, uid):
    cur.execute(
        """insert into public.vault (user_id, ciphertext, iv, wrapped_dek, kdf_salt)
           values (%s, %s, %s, %s, %s)""",
        [uid, b"\x00", b"\x01", b"\x02", b"\x03"],
    )


CAS = """update public.vault set ciphertext = %s, iv = %s, version = version + 1
          where user_id = %s and version = %s"""

with psycopg.connect(DSN, connect_timeout=20) as conn, conn.cursor() as cur:
    add_user(cur, A)
    add_user(cur, B)

    print("\n=== auth.uid() resolves from the JWT claim ===")
    as_user(cur, A)
    cur.execute("select auth.uid()::text, current_user")
    got_uid, role = cur.fetchone()
    check("auth.uid() returns the JWT subject", got_uid == A, got_uid)
    check("running as the authenticated role, not postgres", role == "authenticated", role)

    print("\n=== vault: a user owns exactly one row, his own ===")
    insert_vault(cur, A)
    check("A can insert his own vault row", cur.rowcount == 1)
    cur.execute("select user_id::text, version from public.vault")
    rows = cur.fetchall()
    check("A sees exactly one row, his own, at version 1", rows == [(A, 1)], str(rows))

    cur.execute(CAS, [b"\x10", b"\x11", A, 1])
    check("compare-and-set with the expected version updates 1 row", cur.rowcount == 1, str(cur.rowcount))
    cur.execute(CAS, [b"\x20", b"\x21", A, 1])
    check("the same update with a stale version updates 0 rows", cur.rowcount == 0, str(cur.rowcount))
    cur.execute("select version, updated_at > now() - interval '1 minute' from public.vault where user_id = %s", [A])
    version, touched = cur.fetchone()
    check("version is now 2 and updated_at was touched", version == 2 and touched, f"version={version}")

    check("A cannot insert a row owned by B (WITH CHECK)",
          denied(cur, """insert into public.vault (user_id, ciphertext, iv, wrapped_dek, kdf_salt)
                         values (%s, %s, %s, %s, %s)""", [B, b"\x00", b"\x01", b"\x02", b"\x03"]))

    print("\n=== the other user is fully isolated ===")
    as_user(cur, B)
    cur.execute("select count(*) from public.vault")
    check("B sees zero vault rows (A's is invisible)", cur.fetchone()[0] == 0)
    cur.execute(CAS, [b"\x99", b"\x98", A, 2])
    check("B cannot update A's row, even with the right version", cur.rowcount == 0, f"{cur.rowcount} rows affected")
    cur.execute("select has_table_privilege('authenticated', 'public.vault', 'delete')")
    check("no client can delete a vault row (the auth cascade only)", cur.fetchone()[0] is False)

    print("\n=== consents: receipts, one per text version ===")
    as_user(cur, A)
    cur.execute("insert into public.consents (user_id, kind, text_version, lang) values (%s, 'her-data', 'v1', 'es')", [A])
    check("A can insert a receipt", cur.rowcount == 1)
    cur.execute("insert into public.consents (user_id, kind, text_version, lang) values (%s, 'her-data', 'v2', 'es')", [A])
    check("A can re-insert a newer text_version of the same kind", cur.rowcount == 1)
    cur.execute("select count(*) from public.consents")
    check("A sees his two receipts", cur.fetchone()[0] == 2)
    check("an unknown consent kind is rejected",
          denied(cur, "insert into public.consents (user_id, kind, text_version, lang) values (%s, 'marketing', 'v1', 'es')", [A]))
    as_user(cur, A)
    check("an unknown language is rejected",
          denied(cur, "insert into public.consents (user_id, kind, text_version, lang) values (%s, 'her-data', 'v3', 'fr')", [A]))
    as_user(cur, B)
    cur.execute("select count(*) from public.consents")
    check("B sees zero consent rows", cur.fetchone()[0] == 0)

    print("\n=== anon (logged out) has nothing at all ===")
    as_anon(cur)
    for t in ("vault", "consents"):
        cur.execute(
            """select bool_or(has_table_privilege('anon', %s, p))
                 from unnest(array['select', 'insert', 'update', 'delete', 'truncate']) p""",
            [f"public.{t}"],
        )
        check(f"anon holds no privilege on {t}, truncate included", cur.fetchone()[0] is False)
    cur.execute("select has_function_privilege('anon', 'public.delete_own_account()', 'execute')")
    check("anon cannot execute delete_own_account()", cur.fetchone()[0] is False)
    check("anon calling delete_own_account() is refused", denied(cur, "select public.delete_own_account()"))

    print("\n=== delete_own_account(): the user goes, and everything cascades ===")
    as_user(cur, A)
    cur.execute("select public.delete_own_account()")
    as_postgres(cur)
    cur.execute("select count(*) from auth.users where id = %s", [A])
    check("A's auth user is gone", cur.fetchone()[0] == 0)
    cur.execute("select count(*) from public.vault where user_id = %s", [A])
    check("A's vault row cascaded", cur.fetchone()[0] == 0)
    cur.execute("select count(*) from public.consents where user_id = %s", [A])
    check("A's consent rows cascaded", cur.fetchone()[0] == 0)
    cur.execute("select count(*) from auth.users where id = %s", [B])
    check("B is untouched", cur.fetchone()[0] == 1)

    print("\n=== the anonymous sweep ===")
    cur.execute("select to_regclass('cron.job') is not null")
    if not cur.fetchone()[0]:
        print("  [SKIP] pg_cron is not installed here; the sweep is not scheduled locally")
    else:
        cur.execute("select schedule, command, username from cron.job where jobname = 'lei-anon-sweep'")
        job = cur.fetchone()
        check("lei-anon-sweep is scheduled in cron.job", job is not None)
        if job:
            schedule, command, username = job
            print(f"         schedule={schedule!r} runs as {username}")
            add_user(cur, OLD_ANON, anonymous=True, age_days=31)
            add_user(cur, NEW_ANON, anonymous=True, age_days=1)
            add_user(cur, OLD_VAULTED, anonymous=True, age_days=31)
            insert_vault(cur, OLD_VAULTED)
            cur.execute(command)  # the scheduled statement itself, verbatim
            cur.execute("select id::text from auth.users where id = any(%s::uuid[])", [ALL])
            left = {r[0] for r in cur.fetchall()}
            check("the sweep removes a month-old anonymous user with no vault", OLD_ANON not in left)
            check("the sweep keeps a fresh anonymous user", NEW_ANON in left)
            check("the sweep keeps an old anonymous user who holds a vault", OLD_VAULTED in left)
            check("the sweep keeps a signed-in user", B in left)

    conn.rollback()  # nothing above is kept

# Prove the rollback took: check for OUR uuids specifically, never "is empty".
with psycopg.connect(DSN, connect_timeout=20) as conn, conn.cursor() as cur:
    print("\n=== cleanup ===")
    cur.execute("select count(*) from auth.users where id = any(%s::uuid[])", [ALL])
    check("no test users left behind", cur.fetchone()[0] == 0)
    cur.execute("select count(*) from public.vault where user_id = any(%s::uuid[])", [ALL])
    check("no test vault rows left behind", cur.fetchone()[0] == 0)
    cur.execute("select count(*) from public.consents where user_id = any(%s::uuid[])", [ALL])
    check("no test consent rows left behind", cur.fetchone()[0] == 0)

print("\n" + ("RLS VERIFIED" if ok else "RLS CHECKS FAILED"))
raise SystemExit(0 if ok else 1)
