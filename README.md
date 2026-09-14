# wallet-watch

`wallet-watch` watches an EVM-style address over a JSON-RPC endpoint. It polls `eth_getBalance`, converts the hexadecimal result to wei, and writes one JSON object per line when the balance changes. The implementation uses only Node.js built-ins and erasable TypeScript syntax.

## Quick start

Node.js 22 or newer is required.

```sh
git clone https://github.com/akhont12/wallet-watch
cd wallet-watch
node --experimental-strip-types src/cli.ts 0xabc --rpc http://localhost:8545 --interval 5
```

A short run against a stub endpoint produces JSONL on stdout:

```json
{"type":"snapshot","address":"0xabc","block":"0x10","balanceWei":"1000000000000000000"}
{"type":"delta","address":"0xabc","block":"0x11","balanceWei":"900000000000000000","deltaWei":"-100000000000000000","direction":"down"}
```

Each line is complete JSON and can be piped to `jq`, appended to a file, or consumed by another process.

## How it works

The watcher calls `eth_blockNumber` and `eth_getBalance` for the configured address. The first successful observation emits a `snapshot` event. Later observations emit a `delta` event only when the wei balance differs from the previous value. The `deltaWei` field is signed; `direction` is `up`, `down`, or `flat`.

Polling stops on `SIGINT` or when `--once` is supplied. RPC failures are written to stderr as JSON objects and do not terminate a long-running watch unless the signal is aborted.

## Options

| Flag | Default | Purpose |
| --- | --- | --- |
| `--rpc <url>` | `http://localhost:8545` | JSON-RPC endpoint |
| `--interval <seconds>` | `5` | Delay between polls |
| `--timeout <ms>` | `5000` | Per-request timeout |
| `--once` | off | Fetch one observation and exit |
| `--help` | off | Print usage |

The positional argument is the address to watch. Addresses must start with `0x` and contain hexadecimal characters.

## Output format

Events have `type`, `address`, `block`, and `balanceWei`. Delta events add `deltaWei` and `direction`. Numeric balances are decimal strings so large values are not truncated by JavaScript number limits.

Error records use `{"type":"error","message":"..."}` and are written to stderr, leaving stdout clean for JSONL consumers.

## Project layout

```text
src/cli.ts       argument parsing and signal handling
src/rpc.ts       minimal JSON-RPC client
src/watcher.ts   polling, delta calculation, JSONL formatting
tests/           node:test coverage
```

## Exit codes

`0` indicates a clean single observation or an interrupted watch. `1` indicates a runtime failure after startup. `2` indicates invalid command-line arguments.

## Development

```sh
npm test
npm run check
```

Tests use `node:test` and cover hex-to-wei conversion, signed delta calculation, JSONL formatting, and argument parsing.

## Limitations

The watcher is read-only and depends on the RPC endpoint exposing `eth_blockNumber` and `eth_getBalance`. It does not attempt reorg detection or historical backfill. Released under the MIT license; see `LICENSE`.
