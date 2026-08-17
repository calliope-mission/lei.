/**
 * The gateway's only route to the model: an HTTP call to the private backend,
 * authenticated with a shared secret. No prompt is assembled here and no
 * provider SDK is imported here — the gateway forwards a typed intent and
 * relays the backend's answer, status code and all.
 */

export interface BackendReply {
  readonly statusCode: number;
  readonly payload: unknown;
}

export interface BackendClient {
  generate(body: unknown): Promise<BackendReply>;
}

const UPSTREAM_ERROR: BackendReply = {
  statusCode: 502,
  payload: { status: 'error', code: 'upstream', message: 'No ha entrado. Vuelve a intentarlo.' },
};

export function createBackendClient(opts: { baseUrl: string; token: string }): BackendClient {
  const baseUrl = opts.baseUrl.replace(/\/$/u, '');
  return {
    async generate(body) {
      let res: Response;
      try {
        res = await fetch(`${baseUrl}/v1/generate`, {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            'x-internal-token': opts.token,
          },
          body: JSON.stringify(body),
        });
      } catch {
        return UPSTREAM_ERROR;
      }
      const payload = (await res.json().catch(() => null)) as unknown;
      if (payload === null) return UPSTREAM_ERROR;
      return { statusCode: res.status, payload };
    },
  };
}
