# Dualview core

Decode one Stellar transaction into one model of its classic and Soroban activity: operations,
nested contract calls, authorization trees, balance and trustline changes, ledger entry diffs
and events.

[![CI](https://github.com/Dualview667/dualview-library/actions/workflows/ci.yml/badge.svg)](https://github.com/Dualview667/dualview-library/actions/workflows/ci.yml)

## Why

A single Stellar transaction can move a classic trustline, call a Stellar Asset Contract,
invoke a Soroban contract with its own authorization tree and emit unified events
([CAP-0067](https://github.com/stellar/stellar-protocol/blob/master/core/cap-0067.md)). The
information is spread over three XDR structures: envelope, result and metadata. Dualview reads
all three and joins them, for developers, auditors and tool builders.

The local web UI built on this library is
[dualview-web](https://github.com/Dualview667/dualview-web).

## Install

`@dualview/core` is not published to npm yet. Build it from a checkout with Node.js 22.12 or
later:

```sh
git clone https://github.com/Dualview667/dualview-library.git
cd dualview-library
npm ci
npm run build
npm pack
```

Then add the tarball to your project with `npm install /path/to/dualview-core-0.1.0.tgz`.

## Quick start

Decode a recorded contract-to-contract call, offline:

```sh
npm ci
npm run example
```

Explain a testnet transaction over RPC (pass a hash, or none to pick a recent one):

```sh
npm run example:testnet -- <hash>
```

In your own code:

```ts
import { explain, toJsonModel } from "@dualview/core";

const tx = await explain("<64-character hash>", {
  rpcUrl: "https://soroban-testnet.stellar.org",
});

for (const step of tx.steps) console.log(step.summary);
for (const row of tx.balances) console.log(row.holder, row.asset, row.delta);

// bigint values become decimal strings, so the result is safe to serialise.
console.log(JSON.stringify(toJsonModel(tx)));
```

## API

| Export | Purpose |
|---|---|
| `explain(input, options)` | Takes a hash, a base64 envelope or `{ envelopeXdr, resultXdr, resultMetaXdr }` |
| `decodeTransaction(input, networkPassphrase)` | The synchronous, offline decoder |
| `fetchTransaction(hash, options)` | Calls `getTransaction` on a Stellar RPC server |
| `toJsonModel(tx)` | Converts every `bigint` to a decimal string |
| `formatStroops(amount)` | Formats a 7-decimal classic amount |
| `isTransactionHash(value)`, `DualviewError` | Input check and typed errors (`invalid_input`, `not_found`, `rpc_error`) |

| Option | Default | Meaning |
|---|---|---|
| `rpcUrl` | none | Required to look up a hash |
| `networkPassphrase` | testnet | Changes the transaction hash and asset contract ids |
| `timeoutMs` | 30000 | RPC timeout |
| `fetch` | global `fetch` | Replaceable transport |

Every field of the model is described in [the model reference](docs/reference/model.md).

## What is tested

The fixtures in `test/fixtures/` were recorded from testnet (protocol 30) with
`scripts/record-testnet.ts`: classic and path payments, a failed payment, muxed accounts, a
fee bump, a signed-payload signer, asset contract deployment, mint, burn, G-to-C transfer,
a CAP-0073 trustline, a muxed contract destination (CAP-0084), a contract-to-contract call
with a signed authorization entry, and a TTL extension. The tests run offline against them.
Trustline authorization changes, delegated credentials and event-only balances are covered by
hand-built inputs.

```sh
npm run lint
npm run typecheck
npm test
npm run build
```

## Compatibility

| Component | Version |
|---|---|
| Stellar protocol | recorded on protocol 30 (testnet) |
| `@stellar/stellar-sdk` | 17.5.0 |
| Node.js | 22.12 or later |
| Transaction metadata | v0 to v4; fixtures cover v4 |

## Current limitations

- Arguments and events are decoded by XDR type. Contract specs are not loaded, so arguments
  have no names.
- Balances of liquidity pools and claimable balances come from events only.
- Token amounts are base units; the model does not look up token decimals.
- Signatures are reported, not verified.
- Nested calls need diagnostic events, which not every RPC server records.
- RPC servers keep a limited history. Older transactions need saved XDR.
- Mainnet decoding uses the same code path and is not covered by recorded fixtures.

## Security

Dualview only reads. It never asks for a secret key and never submits transactions. A hash
lookup sends the hash to the RPC server you choose, and the URL is left out of error messages.
Report vulnerabilities as described in [SECURITY.md](SECURITY.md).

## Documentation

- [Documentation](docs/README.md)
- [Wave issues](docs/wave-issues.md)
- [Contributing](CONTRIBUTING.md)
- [Changelog](CHANGELOG.md)

## Maintainer

[@Dualview667](https://github.com/Dualview667)

## Contributors

[![Contributors](https://contrib.rocks/image?repo=Dualview667/dualview-library)](https://github.com/Dualview667/dualview-library/graphs/contributors)

## License

[Apache-2.0](LICENSE)
