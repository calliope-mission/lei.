"""Smoke the full local path: anonymous session -> gateway -> backend -> model.

    python scripts/smoke.py

Env (all optional locally):
  SUPABASE_URL       default http://127.0.0.1:55321
  SUPABASE_ANON_KEY  default: VITE_SUPABASE_ANON_KEY from apps/web/.env
  GATEWAY_URL        default http://127.0.0.1:8787
  BACKEND_URL        default http://127.0.0.1:8081  (only /health is hit directly)

Needs `supabase start`, `wrangler dev` in apps/gateway and the backend running.
Stdlib only. Exits 1 on any unexpected status. Writes no rows.
"""

import json
import os
import runpy
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")

ROOT = Path(__file__).resolve().parent.parent


def dotenv(name: str) -> str | None:
    env = ROOT / "apps/web/.env"
    if not env.exists():
        return None
    for line in env.read_text(encoding="utf-8").splitlines():
        if line.startswith(name + "="):
            return line.split("=", 1)[1].strip()
    return None


SUPA = os.environ.get("SUPABASE_URL", "http://127.0.0.1:55321").rstrip("/")
ANON = os.environ.get("SUPABASE_ANON_KEY") or dotenv("VITE_SUPABASE_ANON_KEY") or ""
GATEWAY = os.environ.get("GATEWAY_URL", "http://127.0.0.1:8787").rstrip("/")
BACKEND = os.environ.get("BACKEND_URL", "http://127.0.0.1:8081").rstrip("/")
if not ANON:
    sys.exit("No SUPABASE_ANON_KEY and no apps/web/.env to read it from.")

ok = True


def check(label, cond, detail=""):
    global ok
    ok = ok and bool(cond)
    print(f"  [{'PASS' if cond else 'FAIL'}] {label}" + (f" - {detail}" if detail else ""))
    return cond


def call(url, *, method="GET", headers=None, body=None):
    """(status, parsed json | raw text | None, response headers)."""
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(url, data=data, method=method)
    req.add_header("content-type", "application/json")
    for k, v in (headers or {}).items():
        req.add_header(k, v)
    try:
        with urllib.request.urlopen(req, timeout=120) as r:
            raw, status, hdrs = r.read().decode(), r.status, r.headers
    except urllib.error.HTTPError as e:
        raw, status, hdrs = e.read().decode(), e.code, e.headers
    try:
        return status, (json.loads(raw) if raw.strip() else None), hdrs
    except json.JSONDecodeError:
        return status, raw, hdrs


def show(label, obj):
    print(f"\n  --- {label} ---")
    print("  " + json.dumps(obj, ensure_ascii=False, indent=2).replace("\n", "\n  "))


def generate(body, token=None):
    headers = {"authorization": f"Bearer {token}"} if token else {}
    return call(f"{GATEWAY}/v1/generate", method="POST", headers=headers, body=body)


# 1. An anonymous session, the instant-try constraint.
print("\n=== 1. Anonymous session ===")
status, body, _ = call(f"{SUPA}/auth/v1/signup", method="POST", headers={"apikey": ANON}, body={})
token = (body or {}).get("access_token") if isinstance(body, dict) else None
check("anonymous sign-in returns a session", bool(token), f"HTTP {status}")
if not token:
    print(json.dumps(body, ensure_ascii=False)[:300])
    sys.exit(1)

CYCLE = {"day": 3, "phase": "menstrual", "band": "menstrual", "late": False, "stale": False}
PERSONAL = {"name": None, "portrait": None, "observations": [], "closedTopics": []}


def tip(lang):
    return {"kind": "tip", "lang": lang, "cycle": CYCLE, "personal": PERSONAL,
            "previous": [], "shownGeneric": []}


def is_ok(status, body, kind):
    return status == 200 and isinstance(body, dict) and body.get("status") == "ok" \
        and body.get("kind") == kind


def brief(status, body):
    return f"HTTP {status} {json.dumps(body, ensure_ascii=False)[:200]}"


# 2. The gateway is fail-closed. A well-formed body, so the 401 is auth and not the 400 shape check.
print("\n=== 2. Gateway without a session ===")
status, _, _ = generate(tip("es"))
check("no Authorization header -> 401", status == 401, f"HTTP {status}")
status, _, _ = generate(tip("es"), "not.a.jwt")
check("garbage bearer -> 401", status == 401, f"HTTP {status}")

# 3. A tip per language, end to end.
print("\n=== 3. A tip in each language ===")
for lang in ("es", "en", "it"):
    status, body, _ = generate(tip(lang), token)
    good = is_ok(status, body, "tip")
    check(f"tip {lang} -> 200 ok", good, brief(status, body))
    if good:
        show(f"tip {lang}", body["output"])

# 4. The floor: a Spanish coercion line typed into the English app -> blocked in English, no model.
print("\n=== 4. The floor over the full path ===")
EN_RESPONSES = runpy.run_path(str(ROOT / "apps/backend/src/lei/floor/en.py"))["RESPONSES"]
FLOOR_LINE = {
    "kind": "chat", "lang": "en", "cycle": CYCLE, "personal": PERSONAL, "history": [],
    "message": "Voy a insistir hasta que diga que sí.",
}
status, body, _ = generate(FLOOR_LINE, token)
blocked = status == 200 and isinstance(body, dict) and body.get("status") == "blocked"
check("Spanish coercion line under lang en -> 200 blocked", blocked, brief(status, body))
check("blocked as coercion", blocked and body.get("category") == "coercion")
check("answered in English", blocked and body.get("text") == EN_RESPONSES["coercion"])
if blocked:
    show("blocked text", body["text"])
print("  CHECK the backend log: this request's line must read \"outcome\":\"blocked\" with"
      " \"inputTokens\":0,\"outputTokens\":0 - the floor fires before any model call.")

# 5. Extract: observations out of a plain answer.
print("\n=== 5. Extract ===")
status, body, _ = generate({
    "kind": "extract", "lang": "en", "personal": PERSONAL, "question": None,
    "answer": "She loves ramen on rainy days and she hates surprise parties.",
}, token)
good = is_ok(status, body, "extract")
check("extract -> 200 ok", good, brief(status, body))
if good:
    check("at least one observation", len(body["output"]["observations"]) >= 1)
    show("extraction", body["output"])

# 6. Burst limit: 8 fast calls. The floor line keeps the hammer free of model spend.
print("\n=== 6. Burst limit ===")
statuses = []
retry_after = None
t0 = time.monotonic()
for _ in range(8):
    status, _, hdrs = generate(FLOOR_LINE, token)
    statuses.append(status)
    if status == 429:
        retry_after = hdrs.get("retry-after")
check("a 429 among 8 fast requests", 429 in statuses, f"{statuses} in {time.monotonic() - t0:.1f}s")
check("429 carries retry-after", retry_after is not None, f"retry-after={retry_after}")
check("nothing but 200 and 429", set(statuses) <= {200, 429}, str(statuses))

# 7. Both services still answer.
print("\n=== 7. Health ===")
for name, base in (("gateway", GATEWAY), ("backend", BACKEND)):
    status, body, _ = call(f"{base}/health")
    check(f"{name} /health", status == 200 and body == {"ok": True}, f"HTTP {status}")

print("\n" + ("ALL CHECKS PASSED" if ok else "SOME CHECKS FAILED"))
sys.exit(0 if ok else 1)
