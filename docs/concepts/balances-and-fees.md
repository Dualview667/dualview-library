# Balances and the fee

## Two sources, one answer

Dualview computes `balances` in two steps.

1. **Ledger entries.** An account entry gives the XLM balance, a trustline entry gives the balance
   of a classic asset, and the contract data entry `["Balance", address]` of an asset contract
   gives the balance of a contract holder. The difference between the entry before and after is
   the delta, and the row has `source: "ledger"`.
2. **Token events.** For a holder and asset with no ledger entry in the metadata, `transfer`,
   `mint`, `burn` and `clawback` events are summed. These rows have `source: "event"` and no
   `before` or `after`, because an event carries only the amount moved.

A pair that has a ledger entry is never counted again from events.

### Example: a transfer from an account to a contract

`sac-transfer-to-contract` sends 25 DVUSD (`250000000`) from an account to a contract:

| Holder | Before | After | Delta |
|---|---|---|---|
| contract | 0 | 250000000 | +250000000 |
| account | 5000000000 | 4750000000 | -250000000 |

The contract row comes from asset contract data. A contract holds asset balances there and has no
trustline, so the model adds a warning saying so.

## The fee is separate

The fee is charged before the operations run and is not part of the operation metadata, so
balance rows never include it. Balance rows come from operation changes only: the
transaction-level changes (the sequence number bump, and the Soroban fee refund that metadata v3
records after the operations) stay in `state` but do not produce balance rows. Read the fee from
`fee`:

| Field | Value in `contract-auth` | Meaning |
|---|---|---|
| `fee.max` | 1017582 | The limit the envelope declared |
| `fee.charged` | 12575 | What the network took, in stroops (0.0012575 XLM) |
| `fee.resource.resourceFee` | 17582 | The Soroban resource fee the envelope declared |
| `fee.resource.charged.nonRefundable` | 10454 | Charged for CPU, reads, writes and size |
| `fee.resource.charged.refundable` | 2021 | Charged for events, return value and rent |
| `fee.resource.charged.rent` | 1366 | The part of the refundable fee that pays for storage rent |

The numbers add up: 10454 + 2021 + 100 (the base inclusion fee) = 12575 = `fee.charged`.

The events show the same payment. A `fee` event of 17682 is logged when the fee is taken and one of
-5107 when the unused part is refunded: 17682 - 5107 = 12575.

## Amounts

Amounts are integers in base units. Classic assets and their asset contracts have 7 decimals, so
`formatStroops(15000000n)` is `"1.5"`. A custom token chooses its own decimals, which a
transaction does not carry, so Dualview leaves its amounts in base units.
