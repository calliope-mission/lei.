# lei. — the commands, so nobody has to remember them. `make` lists them.
#
# Works from PowerShell and from Git Bash: recipes run in Git's bash, never in
# cmd or WSL. The long forms live in CLAUDE.md, docs/runbooks.md §7 and
# scripts/preview.mjs; this file only names them.

SHELL := C:/Program Files/Git/bin/bash.exe
.DEFAULT_GOAL := help

LIVE_ORIGIN := https://leiapp.app
API         := https://preview-api.leiapp.app
AUTH        := https://preview-auth.leiapp.app
BACKEND     := cd apps/backend && uv run
# Git's curl on Windows (Schannel) now and then drops the connection on
# Cloudflare's TLS renegotiation and reports 000; a retry answers.
CURL        := curl -s -m 10 --retry 3 --retry-all-errors --retry-delay 1

# The live eval's default run; override: make eval-live ARGS="--stage redteam --lang es"
ARGS ?= --stage fixtures --kind chat --fixtures 24
# make review-export SINCE=2026-10-13 ; make review-import FILE=~/lei-reviews/review-2026-10-13.csv
SINCE ?=
FILE  ?=

.PHONY: help dev live live-trace preview down db-up db-down \
        health health-live test eval eval-live typecheck lint e2e csp offline check smoke rls \
        review-export review-import phoenix pages ci

help: ## This list
	@grep -hE '^[a-zA-Z0-9_-]+:.*## ' $(MAKEFILE_LIST) | awk -F':.*## ' '{printf "  make %-14s %s\n", $$1, $$2}'

# ---------------------------------------------------------------- services up

dev: db-up ## Local stack: web :5173, gateway :8787, backend :8081 (Ctrl+C stops)
	npm run dev

live: db-up ## leiapp.app served from this PC (backend, gateway, tunnel, build, deploy). Ctrl+C stops
	PREVIEW_BRANCH=main PREVIEW_ORIGIN=$(LIVE_ORIGIN) node scripts/preview.mjs

live-trace: db-up ## Same, with content traces to Phoenix :6006. Hand review only; tell testers first
	PREVIEW_BRANCH=main PREVIEW_ORIGIN=$(LIVE_ORIGIN) node scripts/preview.mjs --trace

preview: db-up ## The preview Pages branch instead of leiapp.app (the API follows it, leiapp.app loses it)
	node scripts/preview.mjs

db-up: ## Local Supabase (553xx), started only if it is not running
	@supabase status >/dev/null 2>&1 || supabase start -x logflare,vector

# -------------------------------------------------------------- services down

down: ## Stop the tunnel, the gateway and the backend. Supabase stays up (make db-down)
	-@taskkill //F //IM cloudflared.exe >/dev/null 2>&1 && echo "tunnel stopped" || echo "tunnel was not running"
	@for p in 8787 8081; do \
	  for pid in $$(netstat -ano | grep -E ":$$p .*LISTENING" | awk '{print $$NF}' | sort -u); do \
	    taskkill //F //T //PID $$pid >/dev/null 2>&1 && echo "port $$p stopped (pid $$pid)"; \
	  done; \
	done; true

db-down: ## Stop local Supabase (data is kept)
	supabase stop

# ------------------------------------------------------------------- health

health: ## Status of every piece, local and through the tunnel. Healthy numbers in brackets
	@s() { printf '  %-36s %s\n' "$$1" "$$($(CURL) -o /dev/null -w '%{http_code}' "$$2")"; }; \
	echo "local"; \
	s "backend :8081          [200]" http://127.0.0.1:8081/health; \
	s "gateway :8787          [200]" http://127.0.0.1:8787/health; \
	s "supabase :55321        [200]" http://127.0.0.1:55321/auth/v1/health; \
	s "phoenix :6006          [200]" http://localhost:6006/; \
	echo "through the tunnel (000 or 530 = cloudflared down)"; \
	s "api $(API)   [200]" $(API)/health; \
	s "auth $(AUTH) [200]" $(AUTH)/auth/v1/health; \
	tasklist | grep -qi cloudflared.exe && echo "  cloudflared is running" || echo "  cloudflared is NOT running"

health-live: ## What the browser at leiapp.app sees: preflight [204 + allow-origin], bogus POST [401]
	@echo "preflight"; \
	$(CURL) -o /dev/null -D - -X OPTIONS $(API)/v1/generate \
	  -H "Origin: $(LIVE_ORIGIN)" -H "Access-Control-Request-Method: POST" \
	  -H "Access-Control-Request-Headers: authorization,content-type,x-lei-session" \
	  | grep -iE '^HTTP|^access-control' | sed 's/^/  /'
	@echo "post with a bogus token"; \
	$(CURL) -D - -X POST $(API)/v1/generate \
	  -H "Origin: $(LIVE_ORIGIN)" -H "Authorization: Bearer bogus" -H "Content-Type: application/json" \
	  --data '{"kind":"chat","lang":"es","message":"x"}' \
	  | grep -iE '^HTTP|allow-origin|code' | sed 's/^/  /'
	@echo "live CSP connect-src"; \
	$(CURL) -D - -o /dev/null $(LIVE_ORIGIN)/ | grep -i content-security-policy | tr ';' '\n' | grep -i connect-src | sed 's/^/  /'

# ------------------------------------------------------------------ quality

test: ## Unit tests: root, web, gateway, backend
	npm test

eval: ## Deterministic gates: boundaries + pytest (free)
	npm run eval

eval-live: ## Live eval against the model (costs money). ARGS="..." overrides the default run
	npm run eval:live -- $(ARGS)

typecheck: ## TypeScript, all packages
	npm run typecheck

lint: ## ruff on the backend
	npm run lint:py

e2e: ## Playwright, from apps/web
	npm run e2e

csp: ## Built CSP check
	npm run csp

offline: ## Offline (service worker) check
	npm run offline

check: typecheck lint test eval csp ## Every free gate, in order

smoke: ## Whole path against the local stack (needs make dev running)
	python scripts/smoke.py

rls: ## Row-level security as Postgres evaluates it (needs Supabase)
	uv run --with "psycopg[binary]" python scripts/rls_check.py

# ------------------------------------------------------------------- review

review-export: ## Phoenix traces to ~/lei-reviews/review-<today>.csv for Excel. SINCE=YYYY-MM-DD
	$(BACKEND) --group trace python -m lei.evals.review export $(if $(SINCE),--since $(SINCE),)

review-import: ## Verdicts from the CSV back into Phoenix. FILE=~/lei-reviews/review-....csv
	@test -n "$(FILE)" || { echo "make review-import FILE=~/lei-reviews/review-YYYY-MM-DD.csv"; exit 1; }
	$(BACKEND) --group trace python -m lei.evals.review import $(FILE)

phoenix: ## Phoenix alone on :6006 (make live-trace starts it too)
	$(BACKEND) --group trace phoenix serve

# ------------------------------------------------------------------ release

pages: ## Last Pages deployments of the project lei (production branch main)
	npx wrangler pages deployment list --project-name=lei | head -8

ci: ## Last CI runs on develop and main, and open PRs
	gh run list --limit 6
	gh pr list
