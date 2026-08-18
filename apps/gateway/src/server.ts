import Fastify, { type FastifyInstance } from 'fastify';
import cors from '@fastify/cors';
import type { AuthVerifier } from './auth.js';
import type { RateLimiter } from './rateLimit.js';
import type { BackendClient } from './backend.js';

/**
 * The public edge: auth, rate limiting and CORS, then a proxy hop to the
 * private backend. Nothing here builds a prompt, screens input or names the
 * model provider — that all lives behind the internal boundary in
 * `apps/backend`, which is not internet-reachable.
 *
 * CORS here is a browser-side courtesy for `apps/web`, not a security layer:
 * it decides which origins a browser will let read our responses. The security
 * layers are the JWT check and the limiter.
 *
 * Logging is configured to not capture request bodies. That is not a default to
 * rely on — it is the difference between "sent once to write your suggestion,
 * never kept" being true and being marketing copy.
 */

export interface ServerDeps {
  readonly auth: AuthVerifier;
  readonly limiter: RateLimiter;
  readonly backend: BackendClient;
  /** Origin allowed to call from a browser; absent means no cross-origin access. */
  readonly allowedOrigin?: string | undefined;
}

export function createServer(deps: ServerDeps): FastifyInstance {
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

  if (deps.allowedOrigin) {
    void app.register(cors, {
      origin: deps.allowedOrigin,
      methods: ['GET', 'POST'],
      allowedHeaders: ['authorization', 'content-type'],
    });
  }

  app.get('/health', async () => ({ ok: true }));

  app.post('/v1/generate', async (request, reply) => {
    const outcome = await deps.auth.verify(request.headers.authorization);

    // Still fail-closed, but honest about which failure it is: telling him his
    // session is invalid when we simply could not reach the key server is the
    // app claiming something it does not know.
    if (outcome.status === 'unavailable') {
      return reply.code(503).send({
        status: 'error',
        code: 'upstream',
        message: 'No he podido comprobar tu sesión. Vuelve a intentarlo en un momento.',
      });
    }
    if (outcome.status === 'invalid') {
      return reply.code(401).send({
        status: 'error',
        code: 'invalid',
        message: 'Sesión no válida.',
      });
    }

    const principal = outcome.principal;
    const limited = deps.limiter.check(principal.userId);
    if (limited) {
      return reply.code(429).send({
        status: 'error',
        code: limited,
        message:
          limited === 'rate-limited'
            ? 'Demasiadas peticiones seguidas. Espera un momento.'
            : 'Se ha alcanzado el límite. Vuelve más tarde.',
      });
    }

    const result = await deps.backend.generate(request.body);
    return reply.code(result.statusCode).send(result.payload);
  });

  return app;
}
