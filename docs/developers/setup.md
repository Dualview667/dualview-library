# Setup, commands and environment

## Requirements

* Node.js 22.12 or later (CI uses 24).
* For recording fixtures only: network access, and Stellar CLI 27 with the Rust toolchain to
  build the test contract.

## Commands

| Command | What it does |
|---|---|
| `npm ci` | Install pinned dependencies |
| `npm run lint` | ESLint (typescript-eslint, recommended rules) |
| `npm run typecheck` | `tsc --noEmit` for sources, tests, scripts and examples |
| `npm test` | Vitest: recorded fixtures with snapshots, and hand-built unit tests. Offline |
| `npm run build` | Emit `dist/` with declarations |
| `npm run example` | Decode `test/fixtures/contract-auth.json` and print the JSON model |
| `npm run example:testnet -- [hash]` | Explain a testnet transaction over RPC |
| `npm run record:testnet -- <wasm>` | Re-record the fixtures from testnet |

## Environment variables

Names only; Dualview needs no secrets. See `.env.example`.

| Variable | Used by | Meaning |
|---|---|---|
| `DUALVIEW_RPC_URL` | `example:testnet` | RPC endpoint; defaults to the public testnet RPC |
| `STELLAR_RPC_URL` | `record:testnet` | RPC endpoint for recording; defaults to the public testnet RPC |

The library itself reads no environment variables. Pass `rpcUrl` explicitly.

## Layout

```
src/index.ts          explain, decodeTransaction
src/fetch.ts          getTransaction over RPC
src/decode/           envelope, metadata, calls, asset contracts, value conversion
src/balances.ts       balance and trustline changes
src/model.ts          the model types and toJsonModel
test/fixtures/        recorded testnet transactions
test/contracts/relay  the contract used to record a nested call
scripts/              recorder and issue script
```

The decoder reads each XDR structure through the SDK's XDR-JSON form (SEP-51), then works on
plain objects. This keeps the code close to the field names in the protocol.

## Recording fixtures

The recorder generates five throwaway keys, funds them with Friendbot, runs the scenarios and
writes one JSON file per transaction. No key is stored. It refuses to run against a network
other than testnet.

```sh
stellar contract build --manifest-path test/contracts/relay/Cargo.toml --out-dir /tmp/wasm
npm run record:testnet -- /tmp/wasm/dualview_relay.wasm
npx vitest run -u   # accept the new hashes in the snapshots
```

## Creating the Wave issues

`scripts/create-issues.sh --dry-run` lists what would be created from `docs/wave-issues.md`.
Without `--dry-run` it needs the GitHub CLI signed in with permission on the target
repository (`--repo owner/name`) and skips titles that already exist.
