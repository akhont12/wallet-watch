import test from 'node:test';
import assert from 'node:assert/strict';

import { computeDelta, directionFor, formatEvent, makeEvent, parseHexWei } from '../src/watcher.ts';
import { parseArgs } from '../src/cli.ts';

test('parseHexWei converts a hexadecimal quantity', () => {
  assert.equal(parseHexWei('0x0'), 0n);
  assert.equal(parseHexWei('0xde0b6b3a7640000'), 1000000000000000000n);
});

test('parseHexWei rejects malformed input', () => {
  assert.throws(() => parseHexWei('100'), /invalid hex quantity/);
});

test('computeDelta returns null for the first sample', () => {
  assert.equal(computeDelta(null, 10n), null);
});

test('computeDelta returns signed changes', () => {
  assert.equal(computeDelta(10n, 14n), 4n);
  assert.equal(computeDelta(10n, 7n), -3n);
});

test('directionFor maps signed deltas', () => {
  assert.equal(directionFor(4n), 'up');
  assert.equal(directionFor(-3n), 'down');
  assert.equal(directionFor(0n), 'flat');
  assert.equal(directionFor(null), undefined);
});

test('makeEvent creates a snapshot for the first sample', () => {
  const event = makeEvent('0xabc', '0x10', null, 1000n);
  assert.deepEqual(event, {
    type: 'snapshot',
    address: '0xabc',
    block: '0x10',
    balanceWei: '1000',
  });
});

test('makeEvent creates a signed delta event', () => {
  const event = makeEvent('0xabc', '0x11', 1000n, 750n);
  assert.equal(event.type, 'delta');
  assert.equal(event.deltaWei, '-250');
  assert.equal(event.direction, 'down');
});

test('formatEvent emits one JSONL record', () => {
  const line = formatEvent(makeEvent('0xabc', '0x10', null, 42n));
  assert.equal(line.endsWith('\n'), true);
  assert.deepEqual(JSON.parse(line), {
    type: 'snapshot',
    address: '0xabc',
    block: '0x10',
    balanceWei: '42',
  });
});

test('parseArgs accepts the documented command line', () => {
  const options = parseArgs(['0xabc', '--rpc', 'http://localhost:8545', '--interval', '2', '--once']);
  assert.ok(options);
  assert.equal(options.address, '0xabc');
  assert.equal(options.rpcUrl, 'http://localhost:8545');
  assert.equal(options.intervalMs, 2000);
  assert.equal(options.once, true);
});

test('parseArgs rejects a missing address', () => {
  assert.throws(() => parseArgs(['--once']), /exactly one address/);
});

test('parseArgs rejects a non-hex address', () => {
  assert.throws(() => parseArgs(['nope']), /address must be hexadecimal/);
});
