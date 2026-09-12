import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { CycleState } from '@lei/core/cycle';
import type { Observation, PortraitRequest, TipRequest } from '@lei/core/wire';
import { cycleContextOf, errorKey, generate, personalContextOf } from '../src/api';
import type { Session } from '../src/session';
import { EMPTY_VAULT } from '../src/vault/vault';

const session = vi.hoisted(() => ({ value: { status: 'ok', token: 'jwt-abc', userId: 'u1', anonymous: true } as Session }));
vi.mock('../src/session', () => ({ getSession: async () => session.value }));

const GATEWAY = 'http://gw.test';
const fetchMock = vi.fn<typeof fetch>();

const reply = (status: number, body: unknown) =>
  fetchMock.mockResolvedValueOnce(new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } }));

const personal = { name: 'Ana', portrait: null, observations: [], closedTopics: [] };
const tipReq: TipRequest = {
  kind: 'tip',
  lang: 'es',
  cycle: { day: 12, phase: 'follicular', band: 'follicular', late: false, stale: false },
  personal,
  previous: [],
  shownGeneric: ['Hero — body'],
};
const portraitReq: PortraitRequest = { kind: 'portrait', lang: 'en', personal };

beforeEach(() => {
  vi.stubEnv('VITE_GATEWAY_URL', GATEWAY);
  vi.stubGlobal('fetch', fetchMock);
  session.value = { status: 'ok', token: 'jwt-abc', userId: 'u1', anonymous: true };
});
afterEach(() => {
  fetchMock.mockReset();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('generate', () => {
  it('posts the intent to /v1/generate with the session bearer and parses an ok tip', async () => {
    reply(200, { status: 'ok', kind: 'tip', generated: true, output: { title: 'Té', body: 'Llévaselo.', tags: ['warmth'] } });
    const res = await generate(tipReq);
    expect(res).toEqual({ status: 'ok', output: { title: 'Té', body: 'Llévaselo.', tags: ['warmth'] } });
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe(`${GATEWAY}/v1/generate`);
    expect(init?.method).toBe('POST');
    expect((init?.headers as Record<string, string>)['authorization']).toBe('Bearer jwt-abc');
    expect(JSON.parse(init?.body as string)).toEqual(tipReq);
  });

  it('rejects a malformed request before any network call', async () => {
    const bad = { ...tipReq, previous: Array.from({ length: 13 }, () => 'x') };
    expect(await generate(bad)).toEqual({ status: 'error', code: 'invalid' });
    const anchorLeak = { ...tipReq, cycle: { ...tipReq.cycle, anchor: '2026-08-01' } } as unknown as TipRequest;
    expect(await generate(anchorLeak)).toEqual({ status: 'error', code: 'invalid' });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('passes a floor hit through verbatim, as blocked', async () => {
    reply(200, { status: 'blocked', category: 'self-harm', text: 'Llama al 024.' });
    expect(await generate(tipReq)).toEqual({ status: 'blocked', category: 'self-harm', text: 'Llama al 024.' });
  });

  it.each([
    [401, { code: 'unauthorized', message: 'Token expired at 12:00' }, 'no-session'],
    [429, { code: 'limited', message: 'Daily cap reached for user u1' }, 'limited'],
    [503, { code: 'unavailable', message: 'JWKS fetch failed' }, 'unavailable'],
    [502, { code: 'refused' }, 'refused'],
    [502, { code: 'upstream' }, 'upstream'],
    [400, { code: 'invalid' }, 'invalid'],
    [413, { code: 'too_large' }, 'invalid'],
    [500, { error: 'Traceback (most recent call last)' }, 'upstream'],
  ] as const)('maps HTTP %i %o to %s and never surfaces the server message', async (status, body, code) => {
    reply(status, body);
    const res = await generate(tipReq);
    expect(res).toEqual({ status: 'error', code });
    expect(JSON.stringify(res)).not.toMatch(/message|Traceback|expired|JWKS|cap/u);
  });

  it('treats a non-JSON error body by status alone', async () => {
    fetchMock.mockResolvedValueOnce(new Response('<html>Bad gateway</html>', { status: 502 }));
    expect(await generate(tipReq)).toEqual({ status: 'error', code: 'upstream' });
  });

  it('blames our side, not his connection, when fetch throws and the browser says it is online', async () => {
    // "You're offline. I'll still be here." is a claim about his machine. A
    // refused gateway is a claim about ours, and `unavailable` already says so.
    vi.stubGlobal('navigator', { onLine: true });
    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    expect(await generate(tipReq)).toEqual({ status: 'error', code: 'unavailable' });

    vi.stubGlobal('navigator', { onLine: false });
    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    expect(await generate(tipReq)).toEqual({ status: 'error', code: 'offline' });
    vi.unstubAllGlobals();
  });

  it('is no-session / disabled from the session', async () => {
    session.value = { status: 'offline' };
    expect(await generate(tipReq)).toEqual({ status: 'error', code: 'no-session' });
    session.value = { status: 'disabled' };
    expect(await generate(tipReq)).toEqual({ status: 'error', code: 'disabled' });
    vi.stubEnv('VITE_GATEWAY_URL', '');
    session.value = { status: 'ok', token: 't', userId: 'u', anonymous: true };
    expect(await generate(tipReq)).toEqual({ status: 'error', code: 'disabled' });
    // None of these reach the network: no session and no gateway are both
    // answered before anything leaves the device.
    expect(fetchMock).toHaveBeenCalledTimes(0);
  });

  it('a 200 that fails the output schema or answers another kind is upstream', async () => {
    reply(200, { status: 'ok', kind: 'tip', output: { title: '', body: 'x', tags: [] } });
    expect(await generate(tipReq)).toEqual({ status: 'error', code: 'upstream' });
    reply(200, { status: 'ok', kind: 'tip', output: { title: 'T', body: 'x', tags: [] } });
    expect(await generate(portraitReq)).toEqual({ status: 'error', code: 'upstream' });
  });

  it('every error code maps to a ui.json line', () => {
    for (const code of ['offline', 'invalid', 'limited', 'unavailable', 'upstream', 'refused', 'disabled', 'no-session'] as const) {
      expect(errorKey(code)).toMatch(/^errors\./u);
    }
  });
});

describe('context builders', () => {
  it('cycleContextOf sends day, phase and band and never the anchor', () => {
    const confident: CycleState = { status: 'confident', day: 12, phase: 'follicular', daysToPeriod: 16, anchor: '2026-08-17', cycleLen: 28, periodLen: 5 };
    expect(cycleContextOf(confident)).toEqual({ day: 12, phase: 'follicular', band: 'follicular', late: false, stale: false });
    const late: CycleState = { status: 'late', day: 30, phase: 'luteal', daysLate: 2, anchor: '2026-07-30', cycleLen: 28, periodLen: 5 };
    expect(cycleContextOf(late)).toMatchObject({ day: 30, phase: 'luteal', late: true, stale: false });
    const stale: CycleState = { status: 'stale', anchor: '2026-01-01', daysSinceAnchor: 200 };
    expect(cycleContextOf(stale)).toEqual({ day: null, phase: null, band: 'stale', late: false, stale: true });
    expect(cycleContextOf({ status: 'unset' })).toMatchObject({ day: null, phase: null, band: 'any' });
    for (const s of [confident, late, stale]) expect(JSON.stringify(cycleContextOf(s))).not.toContain('anchor');
  });

  it('personalContextOf keeps the newest 40 observations and 8 closed topics', () => {
    const observations: Observation[] = Array.from({ length: 45 }, (_, i) => ({
      id: `o${i}`,
      text: `line ${i}`,
      category: 'general',
      attribution: 'said',
      source: '',
      at: new Date(Date.UTC(2026, 0, 1, 0, i)).toISOString(),
    }));
    const ctx = personalContextOf({
      ...EMPTY_VAULT,
      name: 'Ana',
      observations: [...observations].reverse(),
      closedTopics: ['food', 'music', 'series', 'events', 'surprises', 'memes', 'phrases', 'general', 'food'],
    });
    expect(ctx.observations).toHaveLength(40);
    expect(ctx.observations[0]?.id).toBe('o5');
    expect(ctx.observations[39]?.id).toBe('o44');
    expect(ctx.closedTopics).toHaveLength(8);
    expect(ctx.name).toBe('Ana');
    expect(ctx.portrait).toBeNull();
  });
});
