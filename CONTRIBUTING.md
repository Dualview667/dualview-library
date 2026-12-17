# Contributing

Thanks for helping. Open tasks are listed in [docs/wave-issues.md](docs/wave-issues.md), each
with acceptance criteria.

## Setup

Node.js 22.12 or later:

```sh
npm ci
npm run lint && npm run typecheck && npm test && npm run build
```

The same commands run in CI on every pull request.

## Guidelines

- Decoder changes need a fixture. Prefer a transaction recorded from testnet with
  `scripts/record-testnet.ts`; use a hand-built input in `test/units.test.ts` only for shapes
  that testnet cannot produce. Snapshots are updated with `npx vitest run -u`; review the diff.
- Amounts stay `bigint` in the model and become strings only in `toJsonModel`.
- Keep signing keys and API credentials out of code, fixtures and logs. The recorder uses
  throwaway testnet keys generated at run time.
- Add a line to [CHANGELOG.md](CHANGELOG.md) for user-visible changes.
- Start the pull request description with `Closes #<issue>`.

## Recording fixtures

The recorder needs network access and the compiled test contract (Stellar CLI 27 builds
`soroban-sdk` 27):

```sh
stellar contract build --manifest-path test/contracts/relay/Cargo.toml --out-dir /tmp/wasm
npm run record:testnet -- /tmp/wasm/dualview_relay.wasm
```

Testnet is reset from time to time, so recorded fixtures are snapshots and are not re-recorded
in CI.
