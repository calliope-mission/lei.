import { timingSafeEqual } from 'node:crypto';
import Fastify, { type FastifyInstance } from 'fastify';
import type { TelemetryEvent } from '@her/core/schemas';
import type { ModelClient } from './model.js';
import { runPipeline } from './pipeline.js';

/**
 * The internal HTTP surface of the private backend. Only the gateway talks to
 * it, authenticated by a shared secret header — CORS is browser-enforced and
 * means nothing on a server-to-server hop, so it plays no part here. What keeps
 * this service private is the loopback/private bind in `main.ts` plus this
 * token check as defence in depth.
 *
 * Logging is configured to not capture request bodies. That is not a default to
 * rely on — it is the difference between "sent once to write your suggestion,
 * never kept" being true and being marketing copy. Any observability added later
 * has to be checked against the same bar.
 */

export interface BackendDeps {
  readonly internalToken: string;
  readonly model: ModelClient;
  readonly logTelemetry: (event: TelemetryEvent) => void;
}

function tokenMatches(presented: unknown, expected: string): boolean {
  if (typeof presented !== 'string') return false;
  const a = Buffer.from(presented);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function createBackendServer(deps: BackendDeps): FastifyInstance {
  const app = Fastify({
    // `bodyLimit` bounds the portrait plus history. Generous, but not unbounded.
    bodyLimit: 64 * 1024,
    logger: {
      level: process.env['LOG_LEVEL'] ?? 'info',
      // Explicit allowlist. Fastify's default request serializer does not log the
      // body, but "does not by default" is not a guarantee — this makes it one.
      serializers: {
        req: (req) => ({ method: req.method, url: req.url }),
        res: (res) => ({ statusCode: res.statusCode }),
      },
    },
  });

  app.get('/health', async () => ({ ok: true }));

  app.post('/v1/generate', async (request, reply) => {
    if (!tokenMatches(request.headers['x-internal-token'], deps.internalToken)) {
      return reply.code(401).send({
        status: 'error',
        code: 'invalid',
        message: 'Sesión no válida.',
      });
    }

    const result = await runPipeline(request.body, {
      model: deps.model,
      log: deps.logTelemetry,
    });

    switch (result.status) {
      case 'ok':
        return reply.code(200).send(result);
      case 'blocked':
        // 200, not 4xx: the floor firing is a valid, intended answer, and the
        // client renders it as content rather than as a failure.
        return reply.code(200).send(result);
      case 'error':
        return reply.code(result.code === 'invalid' ? 400 : 502).send(result);
    }
  });

  return app;
}
