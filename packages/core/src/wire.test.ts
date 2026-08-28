import { describe, expect, it } from 'vitest';
import {
  AiResponseSchema,
  GenerateRequestSchema,
  type CycleContext,
  type PersonalContext,
} from './wire';

const cycle: CycleContext = { day: 12, phase: 'follicular', band: 'follicular', late: false, stale: false };
const personal: PersonalContext = {
  name: 'Ana',
  portrait: null,
  observations: [
    {
      id: 'o1',
      text: 'She goes quiet before she says anything is wrong.',
      category: 'general',
      attribution: 'said',
      source: 'she goes quiet',
      at: '2026-08-28T10:00:00Z',
    },
  ],
  closedTopics: ['memes'],
};

describe('GenerateRequestSchema', () => {
  it('parses one request of each kind', () => {
    const requests = [
      { kind: 'tip', lang: 'es', cycle, personal, previous: ['x'], shownGeneric: ['hero title'] },
      { kind: 'chat', lang: 'en', cycle, personal, history: [{ role: 'her', text: 'hi' }], message: 'hello' },
      { kind: 'extract', lang: 'it', personal, question: null, answer: 'she loves ramen' },
      { kind: 'portrait', lang: 'es', personal },
    ];
    for (const r of requests) expect(GenerateRequestSchema.safeParse(r).success, r.kind).toBe(true);
  });

  it('rejects unknown keys, unknown kinds and over-long text', () => {
    expect(GenerateRequestSchema.safeParse({ kind: 'ask', lang: 'es', personal }).success).toBe(false);
    expect(GenerateRequestSchema.safeParse({ kind: 'portrait', lang: 'es', personal, anchor: '2026-08-01' }).success).toBe(false);
    expect(
      GenerateRequestSchema.safeParse({ kind: 'chat', lang: 'en', cycle, personal, history: [], message: 'x'.repeat(2001) }).success,
    ).toBe(false);
  });
});

describe('AiResponseSchema', () => {
  it('parses one response of each shape', () => {
    const responses = [
      { status: 'ok', kind: 'tip', output: { title: 'Bring tea', body: 'Not asked for.', tags: ['warmth'] } },
      { status: 'ok', kind: 'chat', output: { text: 'Go on.', deflect: false, closeTopic: null } },
      {
        status: 'ok',
        kind: 'extract',
        output: { observations: [{ text: 'Likes ramen.', category: 'food', attribution: 'said', source: 'loves ramen' }], closeTopic: null },
      },
      { status: 'ok', kind: 'portrait', output: { text: 'By your account...' } },
      { status: 'blocked', category: 'medical', text: 'Fixed plain string.' },
    ];
    for (const r of responses) expect(AiResponseSchema.safeParse(r).success, JSON.stringify(r)).toBe(true);
  });

  it('ties the output shape to the kind', () => {
    expect(AiResponseSchema.safeParse({ status: 'ok', kind: 'tip', output: { text: 'wrong shape' } }).success).toBe(false);
  });
});
