import { createSupabaseVerifier } from './auth.js';
import { createRateLimiter } from './rateLimit.js';
import { createBackendClient } from './backend.js';
import { createServer } from './server.js';

/**
 * Entry point. Fails loudly at startup on missing configuration rather than
 * degrading to something insecure at request time. No provider key here:
 * the gateway can only reach the model through the private backend.
 */

function required(name: string): string {
  const value = process.env[name];
  if (!value || value.length === 0) {
    throw new Error(
      `Missing required environment variable ${name}. See apps/gateway/.env.example.`,
    );
  }
  return value;
}

const supabaseUrl = required('SUPABASE_URL').replace(/\/$/u, '');

const app = createServer({
  auth: createSupabaseVerifier({
    jwksUrl: `${supabaseUrl}/auth/v1/.well-known/jwks.json`,
    issuer: `${supabaseUrl}/auth/v1`,
  }),
  limiter: createRateLimiter({
    perMinute: Number(process.env['RATE_PER_MINUTE'] ?? 10),
    burst: Number(process.env['RATE_BURST'] ?? 5),
    globalPerHour: Number(process.env['GLOBAL_PER_HOUR'] ?? 2000),
  }),
  backend: createBackendClient({
    baseUrl: process.env['BACKEND_URL'] ?? 'http://127.0.0.1:8081',
    token: required('INTERNAL_TOKEN'),
  }),
  allowedOrigin: process.env['ALLOWED_ORIGIN'],
});

const port = Number(process.env['PORT'] ?? 8080);
await app.listen({ port, host: '0.0.0.0' });
