import { describe, expect, it } from 'vitest';
import { TELEMETRY_KEYS, redactTelemetry, type TelemetryEvent } from './telemetry.js';

const SAMPLE: TelemetryEvent = {
  kind: 'tip',
  model: 'claude-opus-5',
  phase: 'lutea',
  effort: 'medium',
  inputTokens: 2100,
  outputTokens: 84,
  cacheReadTokens: 1900,
  cacheWriteTokens: 0,
  latencyMs: 1450,
  lintRules: [],
  retried: false,
  refused: false,
  blocked: 'none',
  portraitChars: 612,
};

describe('redactTelemetry', () => {
  it('keeps every allowlisted field', () => {
    expect(redactTelemetry({ ...SAMPLE })).toEqual(SAMPLE);
  });

  it('drops content that arrives by accident', () => {
    // The failure mode this exists for: someone spreads app state into a log call.
    const leaked = {
      ...SAMPLE,
      retrato: 'Le encanta el cine coreano y odia madrugar.',
      mensaje: 'Ayer discutimos por una tontería.',
      nombre: 'Marta',
    };
    const redacted = redactTelemetry(leaked) as Record<string, unknown>;
    expect(redacted).toEqual(SAMPLE);
    expect(redacted['retrato']).toBeUndefined();
    expect(redacted['mensaje']).toBeUndefined();
    expect(redacted['nombre']).toBeUndefined();
  });

  it('never lets a serialised payload contain free text', () => {
    const leaked = { ...SAMPLE, retrato: 'PORTRAIT_CANARY', mensaje: 'MESSAGE_CANARY' };
    const json = JSON.stringify(redactTelemetry(leaked));
    expect(json).not.toContain('CANARY');
  });

  it('has an allowlist that matches the type exactly', () => {
    expect([...TELEMETRY_KEYS].sort()).toEqual(Object.keys(SAMPLE).sort());
  });
});
