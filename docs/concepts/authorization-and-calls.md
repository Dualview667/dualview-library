# Authorization and nested calls

## Authorization entries

A Soroban transaction carries `SorobanAuthorizationEntry` values that prove who allows which
invocations. Each becomes an `AuthNode`:

| Field | Meaning |
|---|---|
| `credentials` | `source_account`, `address`, `address_v2` or `address_with_delegates` |
| `address` | The authorizing address. For `source_account` this is the operation's source |
| `nonce`, `signatureExpirationLedger` | Replay protection and validity, for address credentials |
| `signed` | Whether the entry carries a signature. Dualview does not verify it |
| `delegates` | Delegate signers, nested, for `address_with_delegates` |
| `invocation` | The authorized call and its `subInvocations`, recursively |

In the worked transaction one account signed an entry for `relay(...)` that contains a
sub-invocation `transfer(...)`. If the contract tried to move funds outside that tree, the
transaction would fail.

Source-account authorization has no entry of its own: the envelope signature covers it, so
`signed` is `false` and the node only records what the signature authorizes.

## Nested calls

`steps[].calls` is rebuilt from the host's `fn_call` and `fn_return` diagnostic events.
Each `SubCall` has the contract, function, arguments, return value and `completed`. A call
without a logged return has `completed: false`, which is the first place to look in a failed
transaction.

Two limits to know:

* The host logs one argument without a wrapping list, so a call whose only argument is a list
  reads as several arguments.
* Diagnostic events come from the RPC server, and a server may not keep them. Without them
  `calls` is empty and the rest of the model is unaffected.

## Authorization and calls side by side

The authorization tree says what was allowed; `calls` says what ran. They should match. A call
that moves a user's funds with no matching authorized invocation deserves a second look.
