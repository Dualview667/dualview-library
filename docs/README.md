# Dualview

Dualview decodes one Stellar transaction into one model that covers its classic operations and
its Soroban activity together.

A transaction on Stellar can pay through a path of offers, call a Stellar Asset Contract, run a
contract that calls another contract, create a trustline from inside a contract call (CAP-0073)
and emit unified events (CAP-0067). The facts are in three XDR structures: the envelope, the
result and the metadata. Dualview joins them.

Two repositories make up the project:

| Repository | What it is |
|---|---|
| [dualview-library](https://github.com/Dualview667/dualview-library) | `@dualview/core`, the TypeScript decoder |
| [dualview-web](https://github.com/Dualview667/dualview-web) | A local web app that shows the model: timeline, authorization, balances and raw XDR |

## What you get for a transaction

* Ordered steps, with the result code of each operation and the return value of a contract call.
* The calls a contract made to other contracts, rebuilt from diagnostic events.
* Every authorization entry: who authorizes, nonce, expiry, whether it is signed, and the
  invocation tree it covers.
* Balance changes per holder and asset, read from ledger entries and completed from token events.
* Trustline changes, including those made by contract calls.
* Ledger entry diffs, including TTL entries, and decoded events.
* The charged fee and the resources the transaction declared and used.

## Where to start

* New to the model: [One model for one transaction](concepts/model.md).
* You write contracts: [guide for contract developers](guides/contract-developers.md).
* You review transactions: [guide for auditors](guides/auditors.md).
* You build tools: [guide for tool builders](guides/tool-builders.md).

## Status

Version 0.1.0. Tested offline against transactions recorded from testnet on protocol 30. Not yet
published to npm; install from a checkout as described in the [developer guide](developers/setup.md).
