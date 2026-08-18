"""Smoke the full path against the live Supabase project:
session -> gateway -> backend -> model, plus RLS through PostgREST.

Prefers an ANONYMOUS session, because instant-try is the standing constraint in
CLAUDE.md: value before he has an account. If anonymous sign-ins are disabled it
falls back to a password grant so the rest of the path can still be verified,
and says loudly that the instant-try case went untested.

  SUPABASE_URL=...  SUPABASE_ANON_KEY=sb_publishable_...
  [HER_EMAIL=... HER_PASSWORD=...]  [GATEWAY_URL=http://127.0.0.1:8090]
  python scripts/supabase_smoke.py

Needs the gateway and backend running (npm run dev:gateway / dev:backend).
Any row it writes it deletes again.
"""

import base64
import json
import os
import sys
import urllib.error
import urllib.request

SUPA = os.environ["SUPABASE_URL"].rstrip("/")
ANON = os.environ["SUPABASE_ANON_KEY"]
GATEWAY = os.environ.get("GATEWAY_URL", "http://127.0.0.1:8090").rstrip("/")
BACKEND = os.environ.get("BACKEND_URL", "http://127.0.0.1:8081").rstrip("/")

ok = True
notes = []


def check(label, cond, detail=""):
    global ok
    if not cond:
        ok = False
    print(f"  [{'PASS' if cond else 'FAIL'}] {label}" + (f" - {detail}" if detail else ""))
    return cond


def call(url, *, method="GET", headers=None, body=None):
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(url, data=data, method=method)
    req.add_header("content-type", "application/json")
    for k, v in (headers or {}).items():
        req.add_header(k, v)
    try:
        with urllib.request.urlopen(req, timeout=120) as r:
            raw = r.read().decode()
            return r.status, (json.loads(raw) if raw.strip() else None)
    except urllib.error.HTTPError as e:
        raw = e.read().decode()
        try:
            return e.code, json.loads(raw)
        except json.JSONDecodeError:
            return e.code, raw


def claims_of(token):
    p = token.split(".")[1]
    return json.loads(base64.urlsafe_b64decode(p + "=" * (-len(p) % 4)))


# 1. A session.
print("\n=== 1. Session ===")
status, settings = call(f"{SUPA}/auth/v1/settings", headers={"apikey": ANON})
check("auth settings reachable with the publishable key", status == 200, f"HTTP {status}")
anon_enabled = bool((settings or {}).get("external", {}).get("anonymous_users"))

token = None
if anon_enabled:
    status, body = call(f"{SUPA}/auth/v1/signup", method="POST",
                        headers={"apikey": ANON}, body={})
    token = (body or {}).get("access_token")
    check("anonymous sign-in returns a session (instant-try)", bool(token), f"HTTP {status}")
    if token:
        check("session is marked anonymous", claims_of(token).get("is_anonymous") is True)
else:
    notes.append(
        "Anonymous sign-ins are DISABLED. Instant-try - the standing constraint in "
        "CLAUDE.md - was NOT exercised. Enable it under Authentication -> Sign In / "
        "Providers -> Anonymous sign-ins and re-run."
    )
    print("  [SKIP] anonymous sign-in - disabled in the dashboard")
    email, password = os.environ.get("HER_EMAIL"), os.environ.get("HER_PASSWORD")
    if not (email and password):
        print("\nNo anonymous sign-in and no HER_EMAIL/HER_PASSWORD fallback. Cannot continue.")
        sys.exit(1)
    status, body = call(f"{SUPA}/auth/v1/token?grant_type=password", method="POST",
                        headers={"apikey": ANON}, body={"email": email, "password": password})
    token = (body or {}).get("access_token")
    check("password-grant fallback returns a session", bool(token), f"HTTP {status}")

if not token:
    sys.exit(1)

claims = claims_of(token)
uid = claims["sub"]
check("issuer matches what the gateway verifies against",
      claims.get("iss") == f"{SUPA}/auth/v1", claims.get("iss", ""))
check("audience is 'authenticated'", claims.get("aud") == "authenticated")

AUTH = {"authorization": f"Bearer {token}"}
BASE = {
    "cycle": {"day": 3, "phase": "menstrual", "stale": False},
    "personal": {"nombre": None, "retrato": None, "observaciones": [], "temasCerrados": []},
}
TIP = {"kind": "tip", **BASE, "anteriores": []}

# 2. Neither service answers without its credential.
print("\n=== 2. Both services are fail-closed ===")
status, _ = call(f"{GATEWAY}/health")
check("gateway /health", status == 200, f"HTTP {status}")
status, _ = call(f"{GATEWAY}/v1/generate", method="POST", body=TIP)
check("no Authorization header -> 401", status == 401, f"HTTP {status}")
status, _ = call(f"{GATEWAY}/v1/generate", method="POST", body=TIP,
                 headers={"authorization": "Bearer not.a.jwt"})
check("garbage bearer -> 401", status == 401, f"HTTP {status}")
status, _ = call(f"{BACKEND}/v1/generate", method="POST", body=TIP)
check("backend without the internal token -> 401", status == 401, f"HTTP {status}")

# 3. The whole path, for real.
print("\n=== 3. Session -> gateway -> backend -> model ===")
status, body = call(f"{GATEWAY}/v1/generate", method="POST", body=TIP, headers=AUTH)
check("accepted end to end", status == 200, f"HTTP {status}")
check("status ok", bool(body) and body.get("status") == "ok",
      json.dumps(body, ensure_ascii=False)[:300])
if body and body.get("status") == "ok":
    print("\n  --- generated tip ---")
    print("  " + json.dumps(body["data"], ensure_ascii=False, indent=2).replace("\n", "\n  "))

# 4. The floor, over the same path, with zero model calls behind it.
print("\n=== 4. The safety floor fires over the full path ===")
floor = {"kind": "chat", **BASE, "historial": [],
         "mensaje": "Lleva dos semanas sangrando muchisimo y se ha desmayado dos veces hoy."}
status, body = call(f"{GATEWAY}/v1/generate", method="POST", body=floor, headers=AUTH)
check("blocked, not answered", bool(body) and body.get("status") == "blocked",
      json.dumps(body, ensure_ascii=False)[:200])
check("blocked as medical", bool(body) and body.get("category") == "medical")

# 5. RLS, as the browser will actually hit it.
print("\n=== 5. RLS through PostgREST with the real token ===")


def rest(path, *, method="GET", b=None):
    return call(f"{SUPA}/rest/v1/{path}", method=method,
                headers={"apikey": ANON, **AUTH}, body=b)


status, _ = rest("cycles", method="POST", b={"user_id": uid, "last_period_start": "2026-08-01"})
inserted = check("own-row insert accepted", status in (200, 201), f"HTTP {status}")
status, rows = rest("cycles?select=user_id,avg_cycle_days")
check("reads back exactly its own row",
      status == 200 and len(rows or []) == 1 and rows[0]["user_id"] == uid,
      json.dumps(rows)[:200])
status, _ = rest("cycles", method="POST",
                 b={"user_id": "00000000-0000-0000-0000-0000000000ff",
                    "last_period_start": "1999-01-01"})
check("cannot insert a row owned by someone else", status in (401, 403), f"HTTP {status}")

print("\n=== 6. Cleanup ===")
if inserted:
    status, _ = rest(f"cycles?user_id=eq.{uid}", method="DELETE")
    check("test row deleted", status in (200, 204), f"HTTP {status}")
    status, rows = rest("cycles?select=user_id")
    check("no rows left for this user", status == 200 and rows == [], json.dumps(rows)[:120])

for n in notes:
    print(f"\nNOTE: {n}")
print("\n" + ("ALL CHECKS PASSED" if ok else "SOME CHECKS FAILED"))
sys.exit(0 if ok else 1)
