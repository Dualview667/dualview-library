/**
 * Explains a testnet transaction over RPC. Pass a hash, or pass nothing to pick a recent
 * transaction from the latest ledgers.
 *
 *   npm run example:testnet -- [hash]
 */
import { explain } from "../src/index.js";

const rpcUrl = process.env.DUALVIEW_RPC_URL || "https://soroban-testnet.stellar.org";

async function call(method: string, params?: object): Promise<unknown> {
  const response = await fetch(rpcUrl, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
  });
  return ((await response.json()) as { result: unknown }).result;
}

async function recentHash(): Promise<string> {
  const latest = (await call("getLatestLedger")) as { sequence: number };
  const page = (await call("getTransactions", {
    startLedger: latest.sequence - 5,
    pagination: { limit: 1 },
  })) as { transactions: { txHash: string }[] };
  const hash = page.transactions[0]?.txHash;
  if (!hash) throw new Error("No recent transaction found. Pass a hash instead.");
  return hash;
}

const tx = await explain(process.argv[2] ?? (await recentHash()), { rpcUrl });

console.log(`${tx.hash} in ledger ${tx.ledger}: ${tx.resultCode}`);
for (const step of tx.steps) console.log(`  ${step.index + 1}. ${step.summary}`);
for (const row of tx.balances) {
  console.log(`  ${row.holder} ${row.asset}: ${row.delta} (${row.source})`);
}
for (const warning of tx.warnings) console.log(`  note: ${warning}`);
