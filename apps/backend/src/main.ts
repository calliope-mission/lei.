import { redactTelemetry, type TelemetryEvent } from '@her/core/schemas';
import { createAnthropicClient } from './model.js';
import { createBackendServer } from './server.js';

/**
 * Entry point. Fails loudly at startup on missing configuration rather than
 * degrading to something insecure at request time.
 */

function required(name: string): string {
  const value = process.env[name];
  if (!value || value.length === 0) {
    throw new Error(
      `Missing required environment variable ${name}. See apps/backend/.env.example.`,
    );
  }
  return value;
}

const app = createBackendServer({
  internalToken: required('INTERNAL_TOKEN'),
  model: createAnthropicClient(required('ANTHROPIC_API_KEY')),
  logTelemetry: (event: TelemetryEvent) => {
    // Structured, metadata only. `redactTelemetry` is belt to the type system's
    // braces: it strips anything not on the allowlist, so a future `...state`
    // spread at a call site cannot leak content into a log sink.
    process.stdout.write(`${JSON.stringify({ t: 'ai', ...redactTelemetry(event) })}\n`);
  },
});

const port = Number(process.env['PORT'] ?? 8081);
// Loopback by default: this service must never be internet-reachable. The
// gateway is its only caller.
const host = process.env['BIND_HOST'] ?? '127.0.0.1';
await app.listen({ port, host });
