import { expect, test } from 'vitest';
import { VERSION } from './index';

test('core exports a version', () => {
  expect(VERSION).toBe('0.0.0');
});
