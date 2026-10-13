# Compliance pack — `lei.`

What exists before the first real user. Status: Phase 6, 2026-08-28, drafted for
legal review; nothing here is signed off until the review is logged in
`docs/plans/compliance.md`.

Controller and AI Act provider: OAV (Oscar Arroyo Vega, "ai safe earth"),
{{CONTROLLER_ADDRESS}}, {{CONTROLLER_EMAIL}}. The two placeholders are filled
once, by hand, in every document at the same time.

Languages: the internal legal documents are in Spanish (the lawyer and the AEPD
are Spanish); technical memos are in English; user-facing texts exist in ES, EN
and IT, each written natively, never translated. Plain register throughout: no
character, no emoji.

Facts that must read the same in every file: processors are Supabase
(eu-north-1: auth, ciphertext vault, consent receipts), Fly.io (Amsterdam: the
backend, the only processor that holds her data in plaintext, for one request,
never stored or logged), Anthropic (US: receives the prompt pseudonymized since 2026-10-09, her name
and direct identifiers swapped, still personal data; DPA + SCCs Module Two; ZDR requested,
not confirmed, so the retention sentence stays "not kept by the provider beyond
its retention period"), Cloudflare (Pages and the Worker gateway: sees requests
in transit including the JSON intent; DPA + SCCs), Resend (EU: OTP email, sees
the email address only). Users are 18+. Not a medical device, no diagnosis, no
fertility content. Deletion is real; export exists. No document may describe
her data as anonymous or claim nobody can see it.

## Index

| Document | One line | Review owner |
|---|---|---|
| `README.md` | This index. | OAV |
| `controller-memo.md` | The position for the lawyer to test: OAV as controller of account data, receipts and logs, and processor for content; the fallback if that is rejected. | Lawyer (data protection, ES) |
| `privacy-{es,en,it}.md` | The user-facing privacy notice: controller, purposes, bases, processors, transfers, retention (pessimistic AI sentence), rights, deletion, export. | Lawyer for ES; native readers for EN and IT |
| `terms-{es,en,it}.md` | Terms of use: 18+, personal use, not medical, AI-generated content, the Art. 28 processor terms for content. | Lawyer for ES; native readers for EN and IT |
| `consent-texts/{es,en,it}/v1.md`, `v2.md` | The two consent texts, versioned (v2 changes only `her-context-to-ai`, 2026-10-09, for the pseudonymization): "store her cycle data" and "send her context to the AI provider". Source of the `text_version` in the `consents` table; hashed against `packages/content/*/consent.json` by a test. | Lawyer for ES; native readers for EN and IT |
| `art30-record.md` | Record of processing activities (Art. 30): required because special-category data is processed, whatever the headcount. | Lawyer |
| `dpia.md` | Data protection impact assessment, v2, around the no-plaintext architecture. Supersedes the `her.` draft. | Lawyer |
| `art14-memo.md` | Why she is not informed directly (Art. 14(5)(b): no identifier held, disproportionate effort) and what the "appropriate measures" are: the public `/for-her` page and the portrait designed to be shown. | Lawyer |
| `breach-procedure.md` | The 72-hour AEPD clock, who decides, the template, and the scenario where the affected person cannot be contacted. | Lawyer; OAV runs it |
| `dsar-playbook.md` | Data subject requests: his (in-app export and delete) and hers (the written answer and the deletion route through him). | Lawyer; OAV runs it |
| `subprocessors.md` | The five processors, regions, what each sees, DPA and transfer basis, with the archived copies in `docs/legal/`. | OAV; lawyer checks the transfer bases |
| `retention.md` | What is kept, where, for how long, and what deletes it (device wipe, `delete_own_account()`, the 30-day anonymous sweep, provider retention). | OAV; lawyer checks against the policy |
| `ai-act-memo.md` | Regulation (EU) 2024/1689: provider role, not high-risk, not a medical device, Art. 50 disclosure and marking, Art. 5 check, Art. 4 literacy, what would change the classification. | Lawyer (AI Act); OAV owns the technical facts |
| `../threat-model.md` | Threat, control, and the test that pins it; residual risks stated plainly. | OAV; security reviewer if one is engaged |
| `../legal/` | Dated copies of third-party terms, DPAs and TIAs the pack relies on; never edited, only appended. | OAV |

Screens that carry the pack into the product (owned by `apps/web`, not by this
folder): the first-open disclosure, Consent 1 before the first anchor save,
Consent 2 before the first AI call, the AI chip on every generated element,
`/for-her` in three languages, the Settings privacy section, export, delete.

## Review order

1. `controller-memo.md` — the position everything else assumes.
2. `dpia.md` and `art14-memo.md` — the risk and the non-user data subject.
3. `consent-texts/` and `privacy-*` — the words the user sees.
4. `terms`, `art30-record.md`, `breach-procedure.md`, `dsar-playbook.md`,
   `subprocessors.md`, `retention.md`.
5. `ai-act-memo.md` and `threat-model.md` — the technical memos; read last,
   they change least.

Sign-off is one entry per document in `docs/plans/compliance.md`, with the reviewer's
role and the date. A document changes after sign-off only with a new entry.
