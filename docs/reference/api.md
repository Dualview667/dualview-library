# API

## `explain(input, options?)`

`input` is one of:

* a 64-character transaction hash (needs `options.rpcUrl`),
* a base64 transaction envelope,
* an object `{ envelopeXdr, resultXdr?, resultMetaXdr?, diagnosticEventsXdr?, ledger?, createdAt?, hash? }`.

Returns `Promise<DualviewTx>`.

| Option | Type | Default | Meaning |
|---|---|---|---|
| `rpcUrl` | string | none | Stellar RPC endpoint, `http` or `https` |
| `networkPassphrase` | string | testnet | Network of the transaction |
| `timeoutMs` | number | 30000 | RPC request timeout |
| `fetch` | function | global `fetch` | Transport |

## `decodeTransaction(input, networkPassphrase?)`

Synchronous and offline. `input` is the object form above. If `input.hash` is set it must equal
the hash of the envelope (or, for a fee bump, its inner hash), otherwise it throws
`invalid_input` and suggests checking the network.

## `fetchTransaction(hash, { rpcUrl, fetch?, timeoutMs? })`

Calls `getTransaction` and returns the artifacts as `TransactionXdr`.

## Helpers

* `toJsonModel(tx)`: `bigint` to decimal strings.
* `formatStroops(amount)`: `15000000n` to `"1.5"`.
* `isTransactionHash(text)`.
* `DualviewError`: `code` is `invalid_input`, `not_found` or `rpc_error`.
