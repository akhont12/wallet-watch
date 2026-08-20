#!/usr/bin/env -S node --experimental-strip-types

import { watchAddress } from './watcher.ts';

interface CliOptions {
  address: string;
  rpcUrl: string;
  intervalMs: number;
  timeoutMs: number;
  once: boolean;
}

const USAGE = `Usage: wwatch <address> [options]

Options:
  --rpc <url>          JSON-RPC endpoint (default: http://localhost:8545)
  --interval <sec>     Seconds between polls (default: 5)
  --timeout <ms>       Per-request timeout in milliseconds (default: 5000)
  --once               Fetch one observation and exit
  --help               Show this help
`;

function parsePositiveInt(value: string, label: string): number {
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new Error(`${label} must be a positive integer`);
  }
  return parsed;
}

export function parseArgs(argv: string[]): CliOptions | null {
  const positional: string[] = [];
  let rpcUrl = 'http://localhost:8545';
  let intervalMs = 5000;
  let timeoutMs = 5000;
  let once = false;

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === '--help' || arg === '-h') return null;
    if (arg === '--once') {
      once = true;
      continue;
    }
    if (arg === '--rpc') {
      const value = argv[index + 1];
      if (!value) throw new Error('--rpc requires a value');
      rpcUrl = value;
      index += 1;
      continue;
    }
    if (arg === '--interval') {
      const value = argv[index + 1];
      if (!value) throw new Error('--interval requires a value');
      intervalMs = parsePositiveInt(value, '--interval') * 1000;
      index += 1;
      continue;
    }
    if (arg === '--timeout') {
      const value = argv[index + 1];
      if (!value) throw new Error('--timeout requires a value');
      timeoutMs = parsePositiveInt(value, '--timeout');
      index += 1;
      continue;
    }
    if (arg.startsWith('--')) throw new Error(`unknown option: ${arg}`);
    positional.push(arg);
  }

  if (positional.length !== 1) throw new Error('exactly one address is required');
  const address = positional[0];
  if (!/^0x[0-9a-fA-F]+$/.test(address)) throw new Error('address must be hexadecimal and start with 0x');

  return { address, rpcUrl, intervalMs, timeoutMs, once };
}

async function main(argv: string[]): Promise<number> {
  let options: CliOptions | null;
  try {
    options = parseArgs(argv);
  } catch (error) {
    process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
    return 2;
  }

  if (options === null) {
    process.stdout.write(USAGE);
    return 0;
  }

  const controller = new AbortController();
  const stop = () => controller.abort();
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);

  try {
    await watchAddress({
      address: options.address,
      rpcUrl: options.rpcUrl,
      intervalMs: options.intervalMs,
      timeoutMs: options.timeoutMs,
      once: options.once,
      signal: controller.signal,
    });
    return 0;
  } catch (error) {
    process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
    return 1;
  } finally {
    process.off('SIGINT', stop);
    process.off('SIGTERM', stop);
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main(process.argv.slice(2)).then((code) => {
    process.exitCode = code;
  });
}
