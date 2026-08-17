import { describe, expect, it } from 'vitest';
import { createBackendServer } from './server.js';
import type { ModelClient } from './model.js';
import type { TelemetryEvent } from '@her/core/schemas';

// Keep the suite readable; the logger itself is exercised by the redaction tests.
process.env['LOG_LEVEL'] = 'silent';

const TOKEN = 'test-internal-token';

const TIP_BODY = {
  kind: 'tip',
  cycle: { day: 22, phase: 'lutea', stale: false },
  personal: { nombre: null, retrato: null, observaciones: [], temasCerrados: [] },
  anteriores: [],
};

function build(over: Partial<{ model: ModelClient }> = {}) {
  const events: TelemetryEvent[] = [];
  const app = createBackendServer({
    internalToken: TOKEN,
    model:
      over.model ??
      {
        async complete() {
          return {
            status: 'ok' as const,
            text: JSON.stringify({ frase: 'Trae chocolate.', apoyo: 'Déjalo cerca y calla.' }),
            usage: { inputTokens: 1, outputTokens: 1, cacheReadTokens: 0, cacheWriteTokens: 0 },
          };
        },
      },
    logTelemetry: (e) => events.push(e),
  });
  return { app, events };
}

describe('the internal HTTP surface', () => {
  it('answers /health', async () => {
    const { app } = build();
    const res = await app.inject({ method: 'GET', url: '/health' });
    expect(res.statusCode).toBe(200);
    await app.close();
  });

  it('401s without the internal token, and never calls the model', async () => {
    let called = false;
    const { app } = build({
      model: { async complete() { called = true; throw new Error('unreachable'); } },
    });
    const res = await app.inject({ method: 'POST', url: '/v1/generate', payload: TIP_BODY });
    expect(res.statusCode).toBe(401);
    expect(called).toBe(false);
    await app.close();
  });

  it('401s a wrong token of the right length', async () => {
    const { app } = build();
    const res = await app.inject({
      method: 'POST',
      url: '/v1/generate',
      headers: { 'x-internal-token': 'x'.repeat(TOKEN.length) },
      payload: TIP_BODY,
    });
    expect(res.statusCode).toBe(401);
    await app.close();
  });

  it('generates with the token presented', async () => {
    const { app } = build();
    const res = await app.inject({
      method: 'POST',
      url: '/v1/generate',
      headers: { 'x-internal-token': TOKEN },
      payload: TIP_BODY,
    });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toMatchObject({ status: 'ok' });
    await app.close();
  });

  it('400s a malformed body', async () => {
    const { app } = build();
    const res = await app.inject({
      method: 'POST',
      url: '/v1/generate',
      headers: { 'x-internal-token': TOKEN },
      payload: { kind: 'tip' },
    });
    expect(res.statusCode).toBe(400);
    await app.close();
  });

  it('returns the floor response as 200 content, not an error', async () => {
    // The floor firing is a valid answer. A 4xx would make the client render it
    // as a failure, which is the opposite of what it is.
    const { app } = build();
    const res = await app.inject({
      method: 'POST',
      url: '/v1/generate',
      headers: { 'x-internal-token': TOKEN },
      payload: {
        kind: 'chat',
        cycle: { day: 22, phase: 'lutea', stale: false },
        personal: { nombre: null, retrato: null, observaciones: [], temasCerrados: [] },
        historial: [],
        mensaje: 'Se ha desmayado del dolor.',
      },
    });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toMatchObject({ status: 'blocked', category: 'medical' });
    await app.close();
  });
});
