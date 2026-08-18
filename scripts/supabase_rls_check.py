"""Verify the RLS policies the way Postgres actually evaluates them: as the
`authenticated` role with a JWT claims GUC set, which is exactly what PostgREST
does per request. Independent of whether anonymous sign-ins are enabled.

Everything happens inside one transaction that is ROLLED BACK, so the database
is untouched: no leftover users, no leftover rows.
"""

import os
import uuid

import psycopg

U1 = str(uuid.UUID(int=0xA1))
U2 = str(uuid.UUID(int=0xB2))

ok = True


def check(label, condition, detail=""):
    global ok
    if not condition:
        ok = False
    print(f"  [{'PASS' if condition else 'FAIL'}] {label}" + (f" — {detail}" if detail else ""))


def as_user(cur, uid):
    """Become an ordinary logged-in user, exactly as PostgREST does."""
    cur.execute("reset role")
    cur.execute("select set_config('request.jwt.claims', %s, true)",
                [f'{{"sub":"{uid}","role":"authenticated"}}'])
    cur.execute("set local role authenticated")


with psycopg.connect(os.environ["HER_DSN"], connect_timeout=20) as conn:
    with conn.cursor() as cur:
        # Two users to own rows. Rolled back at the end.
        for uid in (U1, U2):
            cur.execute(
                """insert into auth.users (id, aud, role, email, created_at, updated_at)
                   values (%s, 'authenticated', 'authenticated', %s, now(), now())""",
                [uid, f"rls-test-{uid[-8:]}@example.invalid"],
            )

        print("\n=== auth.uid() resolves from the JWT claim ===")
        as_user(cur, U1)
        cur.execute("select auth.uid()::text, current_user")
        got_uid, role = cur.fetchone()
        check("auth.uid() returns the JWT subject", got_uid == U1, f"{got_uid}")
        check("running as the authenticated role, not postgres", role == "authenticated", role)

        print("\n=== cycles: a user owns exactly their own row ===")
        cur.execute("insert into public.cycles (user_id, last_period_start) values (%s, %s)",
                    [U1, "2026-08-01"])
        check("U1 can insert its own row", cur.rowcount == 1)

        try:
            cur.execute("insert into public.cycles (user_id, last_period_start) values (%s, %s)",
                        [U2, "1999-01-01"])
            check("U1 cannot insert a row owned by U2", False, "WITH CHECK did not fire")
        except psycopg.errors.InsufficientPrivilege:
            check("U1 cannot insert a row owned by U2", True, "WITH CHECK rejected it")
            conn.rollback()  # poisoned txn: redo the setup below

        # Rollback above discarded the users, so rebuild inside a clean txn.
        for uid in (U1, U2):
            cur.execute(
                """insert into auth.users (id, aud, role, email, created_at, updated_at)
                   values (%s, 'authenticated', 'authenticated', %s, now(), now())""",
                [uid, f"rls-test-{uid[-8:]}@example.invalid"],
            )
        as_user(cur, U1)
        cur.execute("insert into public.cycles (user_id, last_period_start) values (%s, %s)",
                    [U1, "2026-08-01"])

        cur.execute("select user_id::text from public.cycles")
        rows = cur.fetchall()
        check("U1 sees exactly one row, its own", rows == [(U1,)], str(rows))

        print("\n=== the other user is fully isolated ===")
        as_user(cur, U2)
        cur.execute("select user_id::text from public.cycles")
        rows = cur.fetchall()
        check("U2 sees zero rows (U1's row is invisible)", rows == [], str(rows))

        cur.execute("update public.cycles set last_period_start = %s where user_id = %s",
                    ["1999-01-01", U1])
        check("U2 cannot update U1's row", cur.rowcount == 0, f"{cur.rowcount} rows affected")

        cur.execute("delete from public.cycles where user_id = %s", [U1])
        check("U2 cannot delete U1's row", cur.rowcount == 0, f"{cur.rowcount} rows affected")

        print("\n=== the same isolation on the vault and the counters ===")
        as_user(cur, U1)
        cur.execute("""insert into public.vault_blobs (user_id, name, ciphertext, iv)
                       values (%s, 'portrait', '\\x00'::bytea, '\\x01'::bytea)""", [U1])
        cur.execute("insert into public.usage_counters (user_id, day, count) values (%s, current_date, 1)",
                    [U1])
        as_user(cur, U2)
        cur.execute("select count(*) from public.vault_blobs")
        check("U2 sees zero vault blobs", cur.fetchone()[0] == 0)
        cur.execute("select count(*) from public.usage_counters")
        check("U2 sees zero usage counters", cur.fetchone()[0] == 0)

        print("\n=== anon (logged out) sees nothing at all ===")
        cur.execute("reset role")
        cur.execute("select set_config('request.jwt.claims', NULL, true)")
        cur.execute("set local role anon")
        for t in ("cycles", "vault_blobs", "usage_counters"):
            cur.execute(f"select count(*) from public.{t}")
            check(f"anon sees zero rows in {t}", cur.fetchone()[0] == 0)

        cur.execute("reset role")

    conn.rollback()  # nothing above is kept

# Prove the rollback took.
with psycopg.connect(os.environ["HER_DSN"], connect_timeout=20) as conn:
    with conn.cursor() as cur:
        # Check for OUR uuids specifically. The project may legitimately hold
        # real users; "auth.users is empty" would be the wrong assertion.
        cur.execute("select count(*) from auth.users where id = any(%s::uuid[])", [[U1, U2]])
        left_users = cur.fetchone()[0]
        cur.execute("select count(*) from public.cycles where user_id = any(%s::uuid[])", [[U1, U2]])
        left_rows = cur.fetchone()[0]
        print("\n=== cleanup ===")
        check("no test users left behind", left_users == 0, f"{left_users} found")
        check("no test rows left behind", left_rows == 0, f"{left_rows} found")

print("\n" + ("RLS VERIFIED" if ok else "RLS CHECKS FAILED"))
raise SystemExit(0 if ok else 1)
