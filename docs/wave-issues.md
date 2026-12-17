# Wave issues

Open tasks, each sized for one Wave. `scripts/create-issues.sh` turns every `##` section into a
GitHub issue. The test command for all of them is
`npm run lint && npm run typecheck && npm test && npm run build`.

## feat: decode arguments, events and return values with contract specs

- Complexity: High (200)
- Type: feature

### Summary

Arguments, event payloads and return values are decoded by XDR type only, so a struct appears
as a map and arguments have no names. Each contract's Wasm embeds its interface in the
`contractspecv0` section. Load the spec through `getLedgerEntries` (contract instance, then
contract code), cache it per Wasm hash, and use it to name arguments, event fields and error
codes. Affected files: new `src/decode/spec.ts`, `src/index.ts`, `src/model.ts`.

### Acceptance Criteria

- [ ] `explain` accepts an option that enables spec loading; `decodeTransaction` also accepts specs supplied by the caller, so it stays offline.
- [ ] The `relay` call in `test/fixtures/contract-auth.json` reports the argument names `token`, `from`, `to` and `amount`.
- [ ] A missing or unreadable spec leaves the current output unchanged and adds a warning.
- [ ] Tests use a recorded spec and need no network.

### Tech Stack

TypeScript, `@stellar/stellar-sdk` (`contract.Spec`), Stellar RPC, vitest

## feat: link TTL changes to the entries they extend

- Complexity: Medium (150)
- Type: feature

### Summary

`state` lists `ttl` entry changes by `key_hash`, which readers cannot match to a contract or
key. The hash is the SHA-256 of the `LedgerKey` XDR. Build the ledger keys from the footprint
and the changed entries, and attach the matching entry and the old and new live-until ledgers
to each TTL change. Affected files: `src/decode/meta.ts`, `src/model.ts`, `src/index.ts`.

### Acceptance Criteria

- [ ] In `test/fixtures/extend-ttl.json` the TTL change names the relay contract instance.
- [ ] TTL changes carry `before` and `after` live-until ledgers as numbers.
- [ ] Unmatched hashes keep their current form.

### Tech Stack

TypeScript, Stellar XDR, vitest

## feat: report contract errors from failed invocations

- Complexity: Medium (150)
- Type: feature

### Summary

A failed invocation shows a result code such as `trapped`, and the calls rebuilt from
diagnostics are marked as not completed. The host also logs `error` diagnostic events with an
error type, code and message. Decode them, attach each to the call that raised it, and add a
warning with the contract id and error. Affected files: `src/decode/calls.ts`,
`src/model.ts`, `scripts/record-testnet.ts`.

### Acceptance Criteria

- [ ] A recorded testnet failure of the relay contract is added as a fixture.
- [ ] The model names the failing contract, function and error code.
- [ ] A sub-call that fails and is caught with `try_call` closes at its error, so the calls that follow it stay at the right depth in `calls` (unit test with hand-built diagnostic events).
- [ ] Successful transactions produce the same output as before.

### Tech Stack

TypeScript, Soroban diagnostic events, vitest

## feat: read liquidity pool and claimable balance amounts from ledger entries

- Complexity: Medium (150)
- Type: feature

### Summary

`balances` reads accounts, trustlines and asset contract data from ledger entries. Amounts
held by liquidity pools and claimable balances come only from events, so they have no opening
or closing value. Read them from `liquidity_pool` and `claimable_balance` entry changes.
Affected files: `src/balances.ts`, `scripts/record-testnet.ts`.

### Acceptance Criteria

- [ ] Recorded fixtures cover a pool deposit, a swap through the pool and a claimable balance.
- [ ] Their rows have `source: "ledger"` with `before` and `after`.
- [ ] No amount is counted both from a ledger entry and from an event.

### Tech Stack

TypeScript, Stellar XDR, vitest

## feat: add a command line decoder

- Complexity: Medium (150)
- Type: feature

### Summary

Decoding from a shell requires a script. Add a `bin` entry that takes a hash or a saved XDR
file and prints either a readable summary or the JSON model. Affected files: new
`src/cli.ts`, `package.json`, `README.md`.

### Acceptance Criteria

- [ ] `dualview-decode <hash> --rpc-url <url>` and `dualview-decode --file <path>` work after `npm pack` and install.
- [ ] `--json` prints `toJsonModel` output; errors exit with a non-zero code and keep the RPC URL out of the message.
- [ ] Argument parsing uses `node:util` `parseArgs` and has tests.

### Tech Stack

TypeScript, Node.js, vitest

## feat: include the memo and preconditions in the model

- Complexity: Trivial (100)
- Type: feature

### Summary

The envelope memo and the time and ledger bounds are not part of `DualviewTx`. Add them next
to `extraSigners`. Affected files: `src/decode/envelope.ts`, `src/model.ts`, `src/index.ts`.

### Acceptance Criteria

- [ ] `memo` has a type and a value; `timeBounds` and `ledgerBounds` are present when the envelope sets them.
- [ ] Unit tests cover each memo type.
- [ ] Snapshots and `CHANGELOG.md` are updated.

### Tech Stack

TypeScript, Stellar XDR, vitest

## feat: write summaries for the remaining classic operations

- Complexity: Trivial (100)
- Type: feature

### Summary

`set_options`, `account_merge`, `manage_data`, `create_claimable_balance`,
`liquidity_pool_deposit`, `liquidity_pool_withdraw` and `set_trust_line_flags` show only their
type name. Give each a one-line summary like the payment operations have. Affected file:
`src/decode/envelope.ts`.

### Acceptance Criteria

- [ ] Each listed operation names its amounts, assets or target accounts.
- [ ] Unit tests build each operation with the SDK and check the summary.

### Tech Stack

TypeScript, `@stellar/stellar-sdk`, vitest

## test: record clawback and trustline authorization fixtures

- Complexity: Trivial (100)
- Type: test

### Summary

Authorization changes and clawbacks are covered by hand-built unit tests. Record them on
testnet so the decoder is checked against real metadata. Affected files:
`scripts/record-testnet.ts`, `test/fixtures/`, `test/fixtures.test.ts`.

### Acceptance Criteria

- [ ] The recorder sets the issuer flags, authorizes and deauthorizes a trustline and claws back an amount.
- [ ] Tests assert the trustline changes and balance deltas.
- [ ] No secret key is written to disk.

### Tech Stack

TypeScript, Stellar testnet, vitest
