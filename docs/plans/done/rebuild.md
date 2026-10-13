---
status: done
step: rebuild
next: none
---
# Rebuild: `her.` → `lei.`, phases 0–5

Orphan branch started 2026-08-28 from an empty tree (named `rebuild`, now `develop`).
`main` is the read-only quarry at `../LEI-main`. Every gate was green at each commit.

- [x] P0 skeleton: npm workspaces, Python backend, tokens.css, boundary rules, CI, docs (`c041bd0`)
- [x] P1 core cycle math, three screens, encrypted vault, app lock (`ec401db`)
- [x] P2 voice, goldens, lint, floor and corpus in ES/EN/IT (`77349be`)
- [x] P3 schemas, prompts, model call, pipeline, eval harness (`48944be`, `912cef9`, `c3b2150`)
- [x] P4 Worker gateway, AI in the UI, consents (`f508d37`)
- [x] P5 vault-only schema, E2EE sync, recovery code, export, deletion (`e9a531b`..`782a883`)
- [x] Hardening: Art. 50(2) marker, deploy.yml, runbooks, CSP and offline checks (2026-09-01)
- [x] Google upgrade fixed end to end against the local stack (`a52ef9c`)
- [x] Over-engineering audit applied (`ab4fad4`); rejected findings are in CLAUDE.md "Decisions"
- [x] Rename `rebuild` → `develop`; deploy only from `main` (`6e15524`)
