import { getBalance } from './rpc.ts';

export interface WatchEvent {
  type: 'snapshot' | 'delta';
  address: string;
  block: string;
  balanceWei: string;
  deltaWei?: string;
  direction?: 'up' | 'down' | 'flat';
}

export interface WatchOptions {
  address: string;
  rpcUrl: string;
  intervalMs: number;
  timeoutMs: number;
  once: boolean;
  signal?: AbortSignal;
  write?: (line: string) => void;
}

export function parseHexWei(value: string): bigint {
  if (!/^0x[0-9a-fA-F]+$/.test(value)) {
    throw new Error(`invalid hex quantity: ${value}`);
  }
  return BigInt(value);
}

export function computeDelta(previous: bigint | null, current: bigint): bigint | null {
  if (previous === null) return null;
  return current - previous;
}

export function directionFor(delta: bigint | null): 'up' | 'down' | 'flat' | undefined {
  if (delta === null) return undefined;
  if (delta > 0n) return 'up';
  if (delta < 0n) return 'down';
  return 'flat';
}

export function makeEvent(
  address: string,
  block: string,
  previous: bigint | null,
  current: bigint,
): WatchEvent {
  const delta = computeDelta(previous, current);
  if (delta === null) {
    return { type: 'snapshot', address, block, balanceWei: current.toString() };
  }
  return {
    type: 'delta',
    address,
    block,
    balanceWei: current.toString(),
    deltaWei: delta.toString(),
    direction: directionFor(delta),
  };
}

export function formatEvent(event: WatchEvent): string {
  return `${JSON.stringify(event)}\n`;
}

function delay(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener('abort', () => {
      clearTimeout(timer);
      reject(new Error('watch aborted'));
    }, { once: true });
  });
}

export async function watchAddress(options: WatchOptions): Promise<void> {
  const write = options.write ?? ((line: string) => process.stdout.write(line));
  let previous: bigint | null = null;

  while (!options.signal?.aborted) {
    try {
      const { block, balanceWei } = await getBalance(options.rpcUrl, options.address, options.timeoutMs);
      if (previous === null || balanceWei !== previous) {
        write(formatEvent(makeEvent(options.address, block, previous, balanceWei)));
        previous = balanceWei;
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      process.stderr.write(`${JSON.stringify({ type: 'error', message })}\n`);
    }

    if (options.once) return;

    try {
      await delay(options.intervalMs, options.signal);
    } catch {
      return;
    }
  }
}
