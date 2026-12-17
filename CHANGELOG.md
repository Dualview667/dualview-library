# Changelog

## 0.1.0

- Decode envelope, result and metadata (v0 to v4) into one model through XDR-JSON.
- Classic and Soroban steps with result codes, return values and nested calls rebuilt from
  diagnostic events.
- Authorization entries with address, nonce, expiration, signed flag and delegates.
- Balance changes from ledger entries (accounts, trustlines, asset contract data), filled from
  token events only where no ledger entry exists. Trustline changes, including those made by a
  contract (CAP-0073). Ledger entry diffs, including TTL entries.
- Asset contract detection from the assets named in the transaction.
- Fee detail: charged fee, declared resources and the fees reported in metadata.
- Fixtures recorded from testnet protocol 30, with the recorder script and the test contract.
- `explain` for hashes over RPC, with typed errors.
