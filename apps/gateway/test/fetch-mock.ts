// The slice of undici's MockAgent the tests use. `cloudflare:test` has no
// `fetchMock` since vitest 4; the Worker runs in the test isolate,
// so swapping `globalThis.fetch` catches its outbound calls.
type Seen = { path: string; method: string; headers: Record<string, string>; body: string | undefined };
type Reply = { statusCode: number; data?: unknown; responseOptions?: { headers?: Record<string, string> } };
type Match = { path: string; method?: string; headers?: Record<string, string>; body?: string };
type Interceptor = Match & { origin: string; left: number; respond: (seen: Seen) => Reply | Error };

const pending: Interceptor[] = [];

async function mocked(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const req = new Request(input, init);
  const url = new URL(req.url);
  const body = req.body ? await req.text() : undefined;
  const seen: Seen = { path: url.pathname + url.search, method: req.method, headers: Object.fromEntries(req.headers), body };
  const hit = pending.find(
    (i) =>
      i.origin === url.origin &&
      i.path === seen.path &&
      (i.method === undefined || i.method === req.method) &&
      (i.body === undefined || i.body === body) &&
      Object.entries(i.headers ?? {}).every(([k, v]) => req.headers.get(k) === v),
  );
  // disableNetConnect: nothing unplanned leaves the test.
  if (!hit) throw new Error(`fetchMock: no interceptor for ${req.method} ${req.url}`);
  if (--hit.left === 0) pending.splice(pending.indexOf(hit), 1);
  const r = hit.respond(seen);
  if (r instanceof Error) throw r;
  const data = r.data === undefined ? null : typeof r.data === "string" ? r.data : JSON.stringify(r.data);
  return new Response(data, { status: r.statusCode, headers: r.responseOptions?.headers });
}

export const fetchMock = {
  activate() {
    globalThis.fetch = mocked;
  },
  disableNetConnect() {},
  get(origin: string) {
    return {
      intercept(match: Match) {
        const add = (respond: Interceptor["respond"]) => {
          const i: Interceptor = { ...match, origin: new URL(origin).origin, left: 1, respond };
          pending.push(i);
          return {
            times(n: number) {
              i.left = n;
            },
          };
        };
        return {
          reply: (status: number | ((seen: Seen) => Reply), data?: unknown) =>
            add(typeof status === "function" ? status : () => ({ statusCode: status, data })),
          replyWithError: (e: Error) => add(() => e),
        };
      },
    };
  },
};
