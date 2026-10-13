---
status: todo
step: soft-launch
next: study the options below before the soft launch
---
# Marketing and monetization

Under the soft-launch step (OAV, 2026-10-13).

How lei. makes money, and what a free user gets. Product strategy to study, not to build yet.

## Where it starts (2026-10-13)
- The leiapp.app demo gives everyone 30 AI answers a day, anonymous or not (`apps/gateway/src/quota.ts`; was 8 anonymous). Global breaker 1,500 a day.
- Instant-try is a standing rule (CLAUDE.md): anonymous session on first open, no signup screen. Anything below that asks for sign-in first changes that rule, so it is OAV's call.

## Ideas from OAV (2026-10-13)
- [ ] Sign-in before any AI interaction (suggestion, Know Her). Not for now (OAV, 2026-10-13): instant-try stays.
- [ ] A paid version: past X chat interactions a day or a month, he pays.
- [ ] Other ways to monetize, to be studied.

## To study
- [ ] Sign-in timing: on first open, at the first AI call, or after a few free answers (instant-try keeps the first minute free of forms).
- [ ] What is free and what is paid: tips vs Know Her chat, a daily vs monthly allowance, the value of X.
- [ ] Price and shape: subscription, one-off, trial length; the cost per answer, not measured yet (a 24-fixture chat eval costs ~$1.90 with the judge included, `docs/plans/chat-quality.md`).
- [ ] Payment provider, and the store cut if it ships as an app later.
- [ ] Compliance: payments, consumer law and the AI Act notices (`docs/compliance/`).
- [ ] Brand fit: no streaks, badges or counters (CLAUDE.md); a paywall must not read as a meter on her.
