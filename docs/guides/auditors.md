# For auditors

Dualview shows what a transaction did and what it was allowed to do, from the transaction's own
data. It does not judge the contract.

## A review routine

1. **Result.** `successful`, `resultCode` and the result code of each step. A failed transaction
   changed nothing except the fee.
2. **Authorization.** For each entry: who authorizes, whether it is signed, when it expires and
   which invocation tree it covers. Check that the tree is no wider than the user intended.
3. **Calls.** Compare the calls made with the authorized invocations.
4. **Value moved.** `balances` per holder and asset. Rows with `source: "event"` have no opening
   balance; check them against the events.
5. **Side effects.** `trustlines` (especially `byContract`), and `state` for storage that
   changed, with durability and TTL.
6. **Signers.** `signatureHints` and `extraSigners`. Signatures are listed, not verified.

## Recognising common shapes

| Shape | How it appears |
|---|---|
| Fee bump | `feeSource` differs from `source`; `innerHash` is set; two groups of signature hints |
| Muxed account | `M...` addresses on steps; balances use the base `G...` account |
| Muxed contract destination (CAP-0084) | A `W...` address in the arguments; the contract's `C...` address in balances |
| Contract holds an asset | A balance row for a `C...` holder and a warning |
| Trustline created by a contract (CAP-0073) | `trustlines[].byContract` and a warning |
| Signed-payload signer (CAP-0040) | A `P...` entry in `extraSigners` |

## Limits to keep in mind

* Dualview decodes what the transaction contains. It cannot tell whether a contract is correct.
* Metadata is needed for balances, state and events. Without it the model says so.
* RPC servers keep limited history; save the XDR of transactions you need to keep.
