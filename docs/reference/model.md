# Model fields

`DualviewTx` as returned by `explain`. Types are in `src/model.ts`.

## Transaction

| Field | Meaning |
|---|---|
| `hash`, `innerHash` | Envelope hash; inner hash for fee bumps |
| `ledger`, `createdAt` | Ledger sequence and close time (seconds); 0 or absent for raw XDR |
| `successful`, `resultCode` | Outcome; `resultCode` is `unknown` without result XDR |
| `source`, `feeSource` | Source account of the operations, and the fee payer |
| `fee` | `charged` (`null` if unknown), `max`, and `resource` for Soroban |
| `extraSigners`, `signatureHints` | Extra signer preconditions and signature hints |
| `warnings` | Notes about missing input and unusual shapes |
| `raw` | The base64 envelope, result and metadata |

## `steps`

| Field | Classic | Contract |
|---|---|---|
| `kind` | `classic` | `contract` |
| `type` | Operation type, for example `payment` | `invoke_contract`, `create_contract`, `upload_wasm` |
| `summary` | One line | One line |
| `details` | Operation body in XDR-JSON | n/a |
| `contractId`, `asset`, `functionName`, `args`, `returnValue`, `calls` | n/a | Present |
| `resultCode` | Operation result, for example `success` or `underfunded` | Same |

## `auth`

`operationIndex`, `credentials`, `address`, `nonce`, `signatureExpirationLedger`, `signed`,
`delegates`, `invocation` (`type`, `contractId`, `asset`, `functionName`, `args`,
`subInvocations`).

## `balances`

`holder`, `asset` (`native`, `CODE:ISSUER`, `pool:...` or a contract id), `before`, `after`,
`delta`, `source` (`ledger` or `event`).

## `trustlines`

`account`, `asset`, `change` (`created`, `removed`, `authorized`, `deauthorized`,
`limit_changed`), `byContract`.

## `state`

One entry per ledger entry change: `entryType`, `change` (`created`, `updated`, `removed`,
`restored`), `operationIndex`, `contractId` and `durability` for contract data, `key`, `before`,
`after` (XDR-JSON).

## `events`

`type` (`contract`, `system`, `diagnostic`), `contractId`, `asset`, `topics`, `data`,
`operationIndex`. The charged and refunded fee events appear here as `fee` events.
