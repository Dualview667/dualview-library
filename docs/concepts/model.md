# One model for one transaction

`explain` returns a `DualviewTx`. This page follows one real testnet transaction through it: a
call to a small relay contract that moves 3 DVUSD from one account to another through a Stellar
Asset Contract (`test/fixtures/contract-auth.json`, ledger 6,277,817).

## Three inputs, one output

| Input | What it holds | Used for |
|---|---|---|
| Envelope | Operations, source, fee limit, signatures, Soroban footprint | `steps`, `auth`, `fee.max`, `extraSigners` |
| Result | Success or failure, charged fee, result of each operation | `successful`, `resultCode`, `fee.charged`, `steps[].resultCode` |
| Metadata | Ledger entry changes, events, return value, diagnostic events | `state`, `balances`, `trustlines`, `events`, calls |

Any input except the envelope can be missing. The model then says so in `warnings` and leaves
the dependent fields empty, and `fee.charged` is `null` instead of zero.

## The worked transaction

```
step 1  Invoke relay(token, from, to, 30000000)   returned 30000000
          call  DVUSD asset contract .transfer(from, to, 30000000)
auth    address_v2, signed, nonce 1601704187780354702
          relay(...) -> transfer(...)
balances  to    DVUSD  100000000 -> 130000000   +30000000  (ledger entry)
          from  DVUSD 4750000000 -> 4720000000  -30000000  (ledger entry)
fee     12575 stroops charged
```

* `30000000` is 3 DVUSD, because classic assets and their asset contracts use 7 decimals.
* The `transfer` call is recognised as an asset contract call because the asset `DVUSD:G...`
  appears in the transaction, and the contract id derived from that asset and the network matches.
* The source account of the transaction is not the account whose balance changed. The sender
  authorized the call with its own signed authorization entry.

## Classic and Soroban in the same list

`steps` holds `kind: "classic"` and `kind: "contract"` entries in operation order. A classic step
keeps its operation body in XDR-JSON form in `details`. A contract step has `functionName`,
decoded `args`, `returnValue` and `calls`.

## Values

Soroban values are decoded to plain values: `bigint` for 64-bit and wider integers, hex strings
for bytes, strings for addresses and symbols, objects for maps with symbol keys. Call
`toJsonModel` to turn every `bigint` into a decimal string before `JSON.stringify`.
