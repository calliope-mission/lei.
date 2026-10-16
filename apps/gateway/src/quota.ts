// One Durable Object class, two kinds of instance:
//   `user:<uid>`  burst 6 per minute, daily 30 (anonymous or account)
//   `global`      daily 1,500 — the breaker that keeps a bad day from becoming a bad invoice
// Counters are keyed by UTC date / epoch minute in SQLite; an alarm at UTC
// midnight empties the table. Denied calls are not counted, so a burst-denied
// request cannot eat into the day — and a call that was allowed through and
// came back 5xx is refunded its day token for the same reason: the day's
// allowance is what he has, and our outage must not be what spends it.
import { DurableObject } from "cloudflare:workers";
import type { Env } from "./env";

export type Tier = "anon" | "account" | "global";
export interface Take {
  allowed: boolean;
  /** Seconds until the next attempt can succeed; 0 when allowed. */
  retryAfter: number;
}

// Anonymous was 8; raised to 30 for the leiapp.app demo (OAV, 2026-10-13).
// Revisit with docs/plans/marketing.md before real users.
const DAILY: Record<Tier, number> = { anon: 30, account: 30, global: 1500 };
const BURST = 6;
const DAY_MS = 86_400_000;

export class Quota extends DurableObject<Env> {
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    ctx.storage.sql.exec("CREATE TABLE IF NOT EXISTS counts (key TEXT PRIMARY KEY, n INTEGER NOT NULL)");
  }

  async take(tier: Tier): Promise<Take> {
    const now = Date.now();
    const day = new Date(now).toISOString().slice(0, 10);
    const midnight = Date.parse(day) + DAY_MS; // a bare date parses as UTC
    if ((await this.ctx.storage.getAlarm()) === null) await this.ctx.storage.setAlarm(midnight);

    const dayKey = `d:${day}`;
    if (this.count(dayKey) >= DAILY[tier]) {
      return { allowed: false, retryAfter: Math.ceil((midnight - now) / 1000) };
    }
    const minuteKey = `m:${Math.floor(now / 60_000)}`;
    if (tier !== "global" && this.count(minuteKey) >= BURST) {
      return { allowed: false, retryAfter: 60 - Math.floor((now % 60_000) / 1000) };
    }
    this.bump(dayKey);
    if (tier !== "global") this.bump(minuteKey);
    return { allowed: true, retryAfter: 0 };
  }

  /**
   * Give back a day token, for a request that was allowed through and then got
   * nothing back. Only the day. The burst counter stands, because it is what
   * stops a broken backend being hammered six times a minute for ever.
   */
  async refund(): Promise<void> {
    const dayKey = `d:${new Date().toISOString().slice(0, 10)}`;
    this.ctx.storage.sql.exec("UPDATE counts SET n = n - 1 WHERE key = ? AND n > 0", dayKey);
  }

  async alarm(): Promise<void> {
    this.ctx.storage.sql.exec("DELETE FROM counts");
  }

  private count(key: string): number {
    return this.ctx.storage.sql.exec<{ n: number }>("SELECT n FROM counts WHERE key = ?", key).toArray()[0]?.n ?? 0;
  }

  private bump(key: string): void {
    this.ctx.storage.sql.exec("INSERT INTO counts VALUES (?, 1) ON CONFLICT(key) DO UPDATE SET n = n + 1", key);
  }
}
