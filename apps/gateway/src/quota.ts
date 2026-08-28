// One Durable Object class, two kinds of instance:
//   `user:<uid>`  burst 6 per minute, daily 8 (anonymous) or 30 (account)
//   `global`      daily 1,500 — the breaker that keeps a bad day from becoming a bad invoice
// Counters are keyed by UTC date / epoch minute in SQLite; an alarm at UTC
// midnight empties the table. Denied calls are not counted, so a burst-denied
// request cannot eat into the day.
import { DurableObject } from "cloudflare:workers";
import type { Env } from "./env";

export type Tier = "anon" | "account" | "global";
export interface Take {
  allowed: boolean;
  /** Seconds until the next attempt can succeed; 0 when allowed. */
  retryAfter: number;
}

const DAILY: Record<Tier, number> = { anon: 8, account: 30, global: 1500 };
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
