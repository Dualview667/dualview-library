# For tool builders

`@dualview/core` is a library with one decoder and no network code beyond an optional RPC
lookup, so it fits in a CLI, a service, a test harness or a browser app.

## Decode offline

```ts
import { decodeTransaction } from "@dualview/core";

const tx = decodeTransaction({
  envelopeXdr, // required
  resultXdr, // optional
  resultMetaXdr, // optional
  diagnosticEventsXdr, // optional, for nested calls
  ledger: 6277817, // optional
}, networkPassphrase);
```

Pass the passphrase of the transaction's network. It changes the transaction hash and the
asset contract ids, and a hash given with the input is checked against it.

## Look up by hash

```ts
import { explain } from "@dualview/core";

const tx = await explain(hash, { rpcUrl, networkPassphrase });
```

The RPC URL may contain an API key, so errors do not include it. You can replace the transport
with the `fetch` option, for caching or tests.

## Serialise

`toJsonModel(tx)` returns the same shape with every `bigint` as a decimal string. The
`DualviewTxJson` type describes it.

## Browser use

The package uses only the Stellar SDK and web-standard APIs, and
[dualview-web](https://github.com/Dualview667/dualview-web) bundles it for the browser. The RPC
server must allow cross-origin requests from your page.

## Errors

`DualviewError` has `code` `invalid_input`, `not_found` or `rpc_error`. A transaction that is
not found usually means the wrong network or history that the RPC server no longer keeps.

## Stability

The model is 0.x. Fields may be added; a rename or removal is recorded in the
[changelog](../project/changelog.md).
