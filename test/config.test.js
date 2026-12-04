import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeConfig, DEFAULT_CONFIG } from '../src/config.js';

test('normalizeConfig returns the defaults when called with no argument', () => {
  assert.deepEqual(normalizeConfig(), DEFAULT_CONFIG);
});

test('normalizeConfig trims the host and coerces numbers coming from a form', () => {
  const config = normalizeConfig({
    printer_host: ' 192.168.1.50 ',
    printer_port: '8899',
    poll_frequency: '600',
  });
  assert.equal(config.printer_host, '192.168.1.50');
  assert.equal(config.printer_port, 8899);
  assert.equal(config.poll_frequency, 600);
});

test('normalizeConfig falls back to the default for a missing field', () => {
  assert.equal(
    normalizeConfig({ printer_host: 'x' }).poll_frequency,
    DEFAULT_CONFIG.poll_frequency,
  );
});
