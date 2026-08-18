import { describe, expect, it } from 'vitest';
import { createServer } from './server.js';
import type { AuthVerifier } from './auth.js';
import type { BackendClient } from './backend.js';
import type { RateLimiter } from './rateLimit.js';

// Keep the suite readable; the logger itself is exercised by the redaction tests.
process.env['LOG_LEVEL'] = 'silent';

const TIP_BODY = {
  kind: 'tip',
  cycle: { day: 22, phase: 'lutea', stale: false },
  personal: { nombre: null, retrato: null, observaciones: [], temasCerrados: [] },
  anteriores: [],
};

function build(
  over: Partial<{ auth: AuthVerifier; limiter: RateLimiter; backend: BackendClient; allowedOrigin: string }> = {},
) {
  const app = createServer({
    auth: over.auth ?? { async verify() { return { status: 'ok', principal: { userId: 'u1', anonymous: true } }; } },
    limiter: over.limiter ?? { check: () => null },
    backend:
      over.backend ??
      {
        async generate() {
          return {
            statusCode: 200,
            payload: { status: 'ok', data: { frase: 'Trae chocolate.', apoyo: 'Déjalo cerca y calla.' } },
          };
        },
      },
    allowedOrigin: over.allowedOrigin,
  });
  return { app };
}

describe('the HTTP surface', () => {
  it('answers /health', async () => {
    const { app } = build();
    const res = await app.inject({ method: 'GET', url: '/health' });
    expect(res.statusCode).toBe(200);
    await app.close();
  });

  it('401s without a valid session, and never calls the backend', async () => {
    let called = false;
    const { app } = build({
      auth: { async verify() { return { status: 'invalid' }; } },
      backend: { async generate() { called = true; throw new Error('unreachable'); } },
    });
    const res = await app.inject({ method: 'POST', url: '/v1/generate', payload: TIP_BODY });
    expect(res.statusCode).toBe(401);
    expect(called).toBe(false);
    await app.close();
  });

  it('503s when the key server is unreachable, and does not call it a bad session', async () => {
    // Found live on 2026-08-18: the first request to a freshly started gateway
    // has to fetch the JWKS, that fetch failed transiently, and the user was
    // told "Sesión no válida" about a session that was perfectly valid. Still
    // fail-closed — the backend is never reached — but it no longer asserts
    // something it does not know.
    let called = false;
    const { app } = build({
      auth: { async verify() { return { status: 'unavailable' }; } },
      backend: { async generate() { called = true; throw new Error('unreachable'); } },
    });
    const res = await app.inject({ method: 'POST', url: '/v1/generate', payload: TIP_BODY });
    expect(res.statusCode).toBe(503);
    expect(res.json()).toMatchObject({ status: 'error', code: 'upstream' });
    expect(res.json().message).not.toContain('no válida');
    expect(called).toBe(false);
    await app.close();
  });

  it('accepts an anonymous session — instant-try has no signup wall', async () => {
    const { app } = build();
    const res = await app.inject({ method: 'POST', url: '/v1/generate', payload: TIP_BODY });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toMatchObject({ status: 'ok' });
    await app.close();
  });

  it('429s when the limiter refuses, and never calls the backend', async () => {
    let called = false;
    const { app } = build({
      limiter: { check: () => 'rate-limited' },
      backend: { async generate() { called = true; throw new Error('unreachable'); } },
    });
    const res = await app.inject({ method: 'POST', url: '/v1/generate', payload: TIP_BODY });
    expect(res.statusCode).toBe(429);
    expect(called).toBe(false);
    await app.close();
  });

  it('relays the backend status and payload verbatim', async () => {
    // The backend owns validation, the floor and the pipeline; the gateway must
    // not reinterpret its answers.
    const { app } = build({
      backend: {
        async generate() {
          return {
            statusCode: 200,
            payload: { status: 'blocked', category: 'medical', response: 'Llama al 112.' },
          };
        },
      },
    });
    const res = await app.inject({ method: 'POST', url: '/v1/generate', payload: TIP_BODY });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toMatchObject({ status: 'blocked', category: 'medical' });
    await app.close();
  });

  it('answers a preflight for the allowed origin, and only that origin', async () => {
    const { app } = build({ allowedOrigin: 'https://knowher.app' });
    const ok = await app.inject({
      method: 'OPTIONS',
      url: '/v1/generate',
      headers: {
        origin: 'https://knowher.app',
        'access-control-request-method': 'POST',
        'access-control-request-headers': 'authorization, content-type',
      },
    });
    expect(ok.statusCode).toBe(204);
    expect(ok.headers['access-control-allow-origin']).toBe('https://knowher.app');

    // A constant allow-origin is never reflected: a browser on another origin
    // sees the mismatch and blocks the read.
    const other = await app.inject({
      method: 'OPTIONS',
      url: '/v1/generate',
      headers: { origin: 'https://evil.example', 'access-control-request-method': 'POST' },
    });
    expect(other.headers['access-control-allow-origin']).not.toBe('https://evil.example');
    await app.close();
  });
});
