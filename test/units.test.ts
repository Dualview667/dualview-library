/**
 * Hand-built inputs for shapes that the recorded transactions do not contain, and for the
 * fetch layer.
 */
import { readFileSync } from "node:fs";
import {
  Address,
  buildWithDelegatesEntry,
  Keypair,
  nativeToScVal,
  StrKey,
  xdr,
} from "@stellar/stellar-sdk";
import { describe, expect, it, vi } from "vitest";
import { balanceChanges, trustlineChanges } from "../src/balances.js";
import { callTree } from "../src/decode/calls.js";
import { decodeEnvelope } from "../src/decode/envelope.js";
import { AssetContracts } from "../src/decode/sac.js";
import { formatStroops, scValue } from "../src/decode/values.js";
import { decodeTransaction, DualviewError, explain, fetchTransaction } from "../src/index.js";
import type { DecodedEvent, EntryChange, TransactionXdr } from "../src/index.js";

const fixture = JSON.parse(
  readFileSync(new URL("./fixtures/classic-payment.json", import.meta.url), "utf8"),
) as TransactionXdr;

const holder = (byte: number) => StrKey.encodeEd25519PublicKey(Buffer.alloc(32, byte));
const token = StrKey.encodeContract(Buffer.alloc(32, 9));
const testnet = "Test SDF Network ; September 2015";

const transfer = (from: string, to: string, data: DecodedEvent["data"]): DecodedEvent => ({
  type: "contract",
  contractId: token,
  topics: ["transfer", from, to],
  data,
});

describe("values", () => {
  it("converts XDR-JSON values, keeping wide integers exact", () => {
    const json = nativeToScVal({ amount: 2n ** 100n, memo: "x" }).toJson();
    expect(scValue(json)).toEqual({ amount: 2n ** 100n, memo: "x" });
    expect(scValue("void")).toBeNull();
    expect(scValue({ vec: [{ u32: 7 }, { bool: false }] })).toEqual([7, false]);
    expect(scValue({ map: [{ key: { u32: 1 }, val: { symbol: "a" } }] })).toEqual([
      { key: 1, val: "a" },
    ]);
  });

  it("formats stroops", () => {
    expect(formatStroops(15_000_000n)).toBe("1.5");
    expect(formatStroops(-1n)).toBe("-0.0000001");
    expect(formatStroops(100_000_000n)).toBe("10");
  });
});

describe("event balances", () => {
  const contracts = new AssetContracts(testnet);

  it("sums token events when the metadata holds no balance entry", () => {
    const [alice, bob] = [holder(1), holder(2)];
    const rows = balanceChanges(
      [],
      [transfer(alice, bob, 5n), transfer(alice, bob, { amount: 2n, to_muxed_id: 1n })],
      contracts,
      [],
    );
    expect(rows).toMatchObject([
      { holder: alice, asset: token, delta: -7n, before: null, source: "event" },
      { holder: bob, asset: token, delta: 7n, after: null, source: "event" },
    ]);
  });

  it("reads mint and clawback events with or without a leading admin", () => {
    const [admin, user] = [holder(1), holder(2)];
    const event = (topics: string[]): DecodedEvent => ({
      type: "contract",
      contractId: token,
      topics,
      data: 4n,
    });
    expect(balanceChanges([], [event(["mint", user])], contracts, [])[0]?.delta).toBe(4n);
    expect(balanceChanges([], [event(["mint", admin, user])], contracts, [])).toMatchObject([
      { holder: user, delta: 4n },
    ]);
    expect(balanceChanges([], [event(["clawback", admin, user])], contracts, [])).toMatchObject([
      { holder: user, delta: -4n },
    ]);
  });

  it("leaves out transaction-level changes such as a v3 fee refund", () => {
    const account = (balance: string) => ({ account_id: holder(1), balance });
    const refund: EntryChange = {
      entryType: "account",
      change: "updated",
      key: { account_id: holder(1) },
      before: account("1000"),
      after: account("1400"),
    };
    expect(balanceChanges([refund], [], contracts, [])).toEqual([]);
    expect(balanceChanges([{ ...refund, operationIndex: 0 }], [], contracts, [])).toMatchObject([
      { holder: holder(1), asset: "native", delta: 400n, source: "ledger" },
    ]);
  });

  it("ignores fee events and unrelated events", () => {
    const fee: DecodedEvent = { type: "contract", contractId: token, topics: ["fee"], data: 1n };
    expect(balanceChanges([], [fee], contracts, [])).toEqual([]);
  });
});

describe("trustline changes", () => {
  const change = (before: object, after: object): EntryChange => ({
    entryType: "trustline",
    change: "updated",
    operationIndex: 0,
    key: { account_id: holder(1), asset: { credit_alphanum4: { asset_code: "USD", issuer: holder(2) } } },
    before,
    after,
  });

  it("reports authorization and limit changes", () => {
    const changes = trustlineChanges(
      [change({ flags: 0, limit: "10" }, { flags: 1, limit: "10" })],
      [],
    );
    expect(changes).toMatchObject([{ change: "authorized", byContract: false }]);
    expect(
      trustlineChanges([change({ flags: 1, limit: "10" }, { flags: 0, limit: "20" })], []).map(
        (item) => item.change,
      ),
    ).toEqual(["deauthorized", "limit_changed"]);
  });
});

describe("authorization and calls", () => {
  it("decodes delegated credentials from SDK-built XDR", () => {
    const account = Keypair.random().publicKey();
    const delegate = Keypair.random().publicKey();
    const root = new xdr.SorobanAuthorizedInvocation({
      function: xdr.SorobanAuthorizedFunction.sorobanAuthorizedFunctionTypeContractFn(
        new xdr.InvokeContractArgs({
          contractAddress: Address.fromString(token).toScAddress(),
          functionName: "move",
          args: [],
        }),
      ),
      subInvocations: [],
    });
    const base = new xdr.SorobanAuthorizationEntry({
      credentials: xdr.SorobanCredentials.sorobanCredentialsAddress(
        new xdr.SorobanAddressCredentials({
          address: Address.fromString(account).toScAddress(),
          nonce: 7n,
          signatureExpirationLedger: 100,
          signature: xdr.ScVal.scvVoid(),
        }),
      ),
      rootInvocation: root,
    });
    const entry = buildWithDelegatesEntry({
      entry: base,
      validUntilLedgerSeq: 100,
      delegates: [{ address: delegate }],
    });
    const model = decodeEnvelope({
      tx: {
        tx: {
          source_account: holder(1),
          fee: 100,
          cond: "none",
          operations: [
            {
              source_account: null,
              body: {
                invoke_host_function: {
                  host_function: {
                    invoke_contract: { contract_address: token, function_name: "move", args: [] },
                  },
                  auth: [entry.toJson()],
                },
              },
            },
          ],
          ext: "v0",
        },
        signatures: [],
      },
    });
    expect(model.auth).toMatchObject([
      {
        credentials: "address_with_delegates",
        address: account,
        nonce: 7n,
        signed: false,
        delegates: [{ address: delegate, signed: false, delegates: [] }],
      },
    ]);
  });

  it("marks a call without a logged return as not completed", () => {
    const [call] = callTree([
      {
        in_successful_contract_call: false,
        event: {
          contract_id: null,
          type: "diagnostic",
          body: {
            v0: {
              topics: [{ symbol: "fn_call" }, { bytes: "09".repeat(32) }, { symbol: "boom" }],
              data: "void",
            },
          },
        },
      },
    ]);
    expect(call).toMatchObject({ contractId: token, functionName: "boom", args: [], completed: false });
  });
});

describe("fetching", () => {
  const { hash } = decodeTransaction(fixture);
  const respond = (body: unknown, status = 200) =>
    vi.fn<typeof globalThis.fetch>().mockResolvedValue(new Response(JSON.stringify(body), { status }));

  it("asks getTransaction for the hash and decodes the answer", async () => {
    const fetch = respond({ result: { ...fixture, createdAt: "1700000000", status: "SUCCESS" } });
    const tx = await explain(hash.toUpperCase(), { rpcUrl: "http://127.0.0.1:9", fetch });
    expect(tx).toMatchObject({ hash, createdAt: 1_700_000_000 });
    expect(JSON.parse(String(fetch.mock.calls[0]?.[1]?.body))).toMatchObject({
      method: "getTransaction",
      params: { hash },
    });
  });

  it("reports missing transactions, RPC errors and HTTP errors with a code", async () => {
    const rpcUrl = "http://127.0.0.1:9";
    await expect(
      fetchTransaction(hash, { rpcUrl, fetch: respond({ result: { status: "NOT_FOUND" } }) }),
    ).rejects.toMatchObject({ code: "not_found" });
    await expect(
      fetchTransaction(hash, { rpcUrl, fetch: respond({ error: { message: "no" } }) }),
    ).rejects.toMatchObject({ code: "rpc_error" });
    await expect(fetchTransaction(hash, { rpcUrl, fetch: respond({}, 503) })).rejects.toThrow(
      "HTTP 503",
    );
  });

  it("leaves the RPC URL out of transport errors", async () => {
    const fetch = vi.fn<typeof globalThis.fetch>().mockRejectedValue(new TypeError("secret-key"));
    await expect(
      fetchTransaction(hash, { rpcUrl: "https://rpc.example/secret-key", fetch }),
    ).rejects.toThrow(/^RPC request failed: TypeError$/);
  });

  it("rejects bad input", async () => {
    await expect(explain("not an envelope")).rejects.toMatchObject({ code: "invalid_input" });
    await expect(explain(hash)).rejects.toBeInstanceOf(DualviewError);
    await expect(fetchTransaction("abc", { rpcUrl: "http://127.0.0.1" })).rejects.toThrow("64");
  });
});
