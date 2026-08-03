export interface RpcBalance {
  block: string;
  balanceWei: bigint;
}

interface RpcResponse {
  result?: unknown;
  error?: { code?: number; message?: string };
}

export class RpcError extends Error {
  code: number;

  constructor(message: string, code = 0) {
    super(message);
    this.name = 'RpcError';
    this.code = code;
  }
}

let nextId = 1;

function isHex(value: unknown): value is string {
  return typeof value === 'string' && /^0x[0-9a-fA-F]+$/.test(value);
}

async function call(rpcUrl: string, method: string, params: unknown[], timeoutMs: number): Promise<unknown> {
  const id = nextId++;
  const response = await fetch(rpcUrl, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id, method, params }),
    signal: AbortSignal.timeout(timeoutMs),
  });

  if (!response.ok) {
    throw new RpcError(`HTTP ${response.status} from RPC endpoint`, response.status);
  }

  const body = (await response.json()) as RpcResponse;
  if (body.error) {
    throw new RpcError(body.error.message ?? 'RPC error', body.error.code ?? 0);
  }
  if (body.result === undefined) {
    throw new RpcError('RPC response is missing result');
  }
  return body.result;
}

export async function getBalance(rpcUrl: string, address: string, timeoutMs = 5000): Promise<RpcBalance> {
  const block = await call(rpcUrl, 'eth_blockNumber', [], timeoutMs);
  if (!isHex(block)) {
    throw new RpcError('eth_blockNumber did not return a hex block');
  }

  const balance = await call(rpcUrl, 'eth_getBalance', [address, block], timeoutMs);
  if (!isHex(balance)) {
    throw new RpcError('eth_getBalance did not return a hex balance');
  }

  return { block, balanceWei: BigInt(balance) };
}
