# For contract developers

Use Dualview to see what your contract did in a transaction, in the terms you wrote it.

## Check a call end to end

1. Run the call on testnet and copy the transaction hash.
2. Open it in [dualview-web](https://github.com/Dualview667/dualview-web), or run
   `npm run example:testnet -- <hash>` in this repository.
3. Compare the **timeline** with your intent: the calls your contract made, their arguments and
   return values.
4. Compare **authorization** with your `require_auth` calls. Each address you authorize shows
   its own tree.
5. Compare **balances** with the transfers you expected.

## What to look at

| Question | Where |
|---|---|
| Did my contract call the token with the right arguments? | `steps[].calls` |
| Which address must sign, and for which call? | `auth[].address` and `auth[].invocation` |
| Did funds move that I did not expect? | `balances`, then `events` |
| Did a call create a trustline? | `trustlines` with `byContract: true` |
| Did storage or TTL change? | `state`, entries of type `contract_data` and `ttl` |
| Why did it fail? | `resultCode`, `steps[].resultCode`, and the first call with `completed: false` |
| What did it cost? | `fee.resource` |

## Example: a contract that forwards a token transfer

The test contract in `test/contracts/relay` calls `from.require_auth()` and then
`token.transfer(from, to, amount)`. The recorded transaction shows `relay` with a nested
`transfer` call, a signed authorization entry covering both, and a balance change of -3 / +3
DVUSD. Run it with `npm run example`.

## Notes

* A contract that receives a classic asset holds it in contract data, so there is no trustline
  row for it. Dualview flags this.
* Arguments have no names yet. Reading them with the contract spec is an open task listed in the
  [Wave issues](../wave-issues.md).
