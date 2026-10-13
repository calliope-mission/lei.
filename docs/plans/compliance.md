---
status: active
step: compliance
next: Download the Fly.io DPA from the dashboard and archive it in docs/legal/
---
# Compliance pack (Phase 6)

The documents are written (`docs/compliance/`, `34ef1ad`, `c937417`). What is left is not code.

## To do
- [ ] **IMPORTANT.** Preview `--trace` mode stores testers' full content (prompts, replies, feedback text) in Phoenix on OAV's PC, while consent v2 says "we do not store it". Accepted by OAV for the tester phase only (2026-10-10). Before any real user: switch the mode off, delete the tester traces, and either tell testers in writing or record that they were told. See `evals.md` phase 4.
- [ ] Fly.io DPA: dashboard-only download. Fly sees her context in plaintext, so it gates the first real user.
- [ ] Anthropic ZDR: requested, not confirmed. Written confirmation only (see `anthropic-retention-note.md` § 5). The retention sentence stays pessimistic until then.
- [ ] Lawyer: Art. 9 basis for her data (his consent is not hers). The E2EE design and `controller-memo.md` are the position to test, processor-for-content first.
- [ ] Lawyer: may `docs/legal/` (4.7 MB of saved vendor pages) become extracted text + hashes? It backs the Art. 28 position, so it is the lawyer's call.
- [ ] Native-reader pass on EN and IT copy and goldens (paid if no reader is found).
- [x] A domain with no *track*/*cycle*/*period*: `leiapp.app` (OAV's, on Cloudflare).
- [ ] Trademark (EUIPO/USPTO classes 9 and 42).
- [ ] Breach drill (scenario B4) before the first real user (`breach-procedure.md`).
- [ ] Ask a few couples, her included, about `/for-her` and the portrait before open launch (`dpia.md`).
- [ ] `docs/compliance/evidence/` with the first release (`ai-act-memo.md` § 6.4).

## Sign-off log
Compliance documents point here. One line per entry: date, document, what changed, who signed.
A document changes after sign-off only with a new line.

- 2026-08-28 — whole pack — drafted by the build session, pending legal review.
- 2026-10-09 — consent `her-context-to-ai` v2 (es/en/it), privacy, terms, DPIA, threat model, Art. 30, Art. 14, retention, subprocessors, controller memo, DSAR, breach — her name and direct identifiers are pseudonymized before the model (`pseudonymize.md`); pending legal review.
