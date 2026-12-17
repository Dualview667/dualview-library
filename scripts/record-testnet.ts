/**
 * Records real testnet transactions as test fixtures.
 *
 * Every account is a throwaway key generated at run time and funded by Friendbot. No key is
 * written to disk. Testnet is reset from time to time, so the committed fixtures are snapshots:
 * the tests read them offline and never need this script.
 *
 * Run (opt-in, needs network access):
 *   stellar contract build --manifest-path test/contracts/relay/Cargo.toml --out-dir /tmp/wasm
 *   npm run record:testnet -- /tmp/wasm/dualview_relay.wasm
 */
import { randomBytes } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import {
  Account,
  Address,
  Asset,
  authorizeEntry,
  Contract,
  encodeMuxedContractAddress,
  Keypair,
  MuxedAccount,
  nativeToScVal,
  Networks,
  Operation,
  rpc,
  SignerKey,
  SorobanDataBuilder,
  StrKey,
  TransactionBuilder,
  xdr,
} from "@stellar/stellar-sdk";

const rpcUrl = process.env.STELLAR_RPC_URL ?? "https://soroban-testnet.stellar.org";
const networkPassphrase = Networks.TESTNET;
const server = new rpc.Server(rpcUrl);
const directory = new URL("../test/fixtures/", import.meta.url);

const wasmPath = process.argv[2];
if (!wasmPath) throw new Error("Pass the path to dualview_relay.wasm as the first argument.");
if ((await server.getNetwork()).passphrase !== networkPassphrase) {
  throw new Error("This script only runs against testnet.");
}

async function fund(key: Keypair): Promise<void> {
  const response = await fetch(`https://friendbot.stellar.org/?addr=${key.publicKey()}`);
  if (!response.ok) throw new Error(`Friendbot returned HTTP ${response.status}`);
}

async function rawTransaction(hash: string): Promise<Record<string, unknown>> {
  const response = await fetch(rpcUrl, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "getTransaction", params: { hash } }),
  });
  return ((await response.json()) as { result: Record<string, unknown> }).result;
}

interface Recorded {
  resultMetaXdr: string;
}

type Built = ReturnType<TransactionBuilder["build"]>;
type Submittable = Parameters<rpc.Server["sendTransaction"]>[0];

async function submit(name: string | undefined, tx: Submittable): Promise<Recorded> {
  const sent = await server.sendTransaction(tx);
  if (sent.status !== "PENDING") {
    throw new Error(`${name ?? "setup"}: ${sent.status} ${sent.errorResult?.toXdr("base64") ?? ""}`);
  }
  let result = await rawTransaction(sent.hash);
  for (let attempt = 0; result.status === "NOT_FOUND" && attempt < 30; attempt += 1) {
    await new Promise((resolve) => setTimeout(resolve, 1000));
    result = await rawTransaction(sent.hash);
  }
  if (result.status === "NOT_FOUND") throw new Error(`${name ?? "setup"}: not included in time`);
  console.log(`${name ?? "setup"}: ${String(result.status)} ${sent.hash}`);
  if (name === undefined) {
    if (result.status !== "SUCCESS") throw new Error("setup transaction failed");
    return result as unknown as Recorded;
  }
  if (name !== "failed-payment" && result.status !== "SUCCESS") throw new Error(`${name} failed`);
  const events = result.events as { diagnosticEventsXdr?: string[] } | undefined;
  const fixture = {
    hash: sent.hash,
    ledger: result.ledger,
    createdAt: Number(result.createdAt),
    envelopeXdr: result.envelopeXdr,
    resultXdr: result.resultXdr,
    resultMetaXdr: result.resultMetaXdr,
    diagnosticEventsXdr: result.diagnosticEventsXdr ?? events?.diagnosticEventsXdr,
  };
  await writeFile(new URL(`${name}.json`, directory), `${JSON.stringify(fixture, null, 2)}\n`);
  return result as unknown as Recorded;
}

async function builder(source: string | Account, fee = "1000000"): Promise<TransactionBuilder> {
  const account = typeof source === "string" ? await server.getAccount(source) : source;
  return new TransactionBuilder(account, { fee, networkPassphrase }).setTimeout(60);
}

async function classic(
  name: string | undefined,
  source: Keypair,
  operations: xdr.Operation[],
): Promise<void> {
  const draft = await builder(source.publicKey());
  for (const operation of operations) draft.addOperation(operation);
  const tx = draft.build();
  tx.sign(source);
  await submit(name, tx);
}

async function soroban(
  name: string | undefined,
  source: Keypair,
  operation: xdr.Operation,
  data?: xdr.SorobanTransactionData,
): Promise<Recorded> {
  const draft = await builder(source.publicKey());
  draft.addOperation(operation);
  if (data) draft.setSorobanData(data);
  const tx = await server.prepareTransaction(draft.build());
  tx.sign(source);
  return submit(name, tx);
}

const [issuer, alice, bob, maker, newcomer] = Array.from({ length: 5 }, () => Keypair.random()) as [
  Keypair, Keypair, Keypair, Keypair, Keypair,
];
await mkdir(directory, { recursive: true });
await Promise.all([issuer, alice, bob, maker, newcomer].map(fund));

const usd = new Asset("DVUSD", issuer.publicKey());
const sac = new Contract(usd.contractId(networkPassphrase));
const who = (key: Keypair) => Address.fromString(key.publicKey()).toScVal();
const i128 = (value: bigint) => nativeToScVal(value, { type: "i128" });
const pay = (destination: string, amount: string, asset = Asset.native()) =>
  Operation.payment({ destination, asset, amount });

// Classic operations.
await classic("classic-payment", alice, [pay(bob.publicKey(), "1.5")]);
await classic("change-trust", bob, [Operation.changeTrust({ asset: usd })]);
await classic(undefined, alice, [Operation.changeTrust({ asset: usd })]);
await classic(undefined, maker, [Operation.changeTrust({ asset: usd })]);
await classic(undefined, issuer, [
  pay(maker.publicKey(), "1000", usd),
  pay(alice.publicKey(), "500", usd),
]);
await classic(undefined, maker, [
  Operation.manageSellOffer({ selling: usd, buying: Asset.native(), amount: "100", price: "1" }),
]);
await classic("path-payment", alice, [
  Operation.pathPaymentStrictSend({
    sendAsset: Asset.native(),
    sendAmount: "10",
    destination: bob.publicKey(),
    destAsset: usd,
    destMin: "9",
    path: [],
  }),
]);
await classic("failed-payment", alice, [pay(bob.publicKey(), "1000000")]);

// Muxed source and muxed destination.
{
  const account = await server.getAccount(alice.publicKey());
  const muxed = new MuxedAccount(account, "7");
  const destination = new MuxedAccount(new Account(bob.publicKey(), "0"), "42").accountId();
  const tx = new TransactionBuilder(muxed, { fee: "1000", networkPassphrase })
    .addOperation(pay(destination, "2"))
    .setTimeout(60)
    .build();
  tx.sign(alice);
  await submit("muxed-payment", tx);
}

// A fee bump: maker pays the fee for Alice's payment.
{
  const inner = (await builder(alice.publicKey(), "100")).addOperation(pay(bob.publicKey(), "1")).build();
  inner.sign(alice);
  const bump = TransactionBuilder.buildFeeBumpTransaction(maker, "100000", inner as Built, networkPassphrase);
  bump.sign(maker);
  await submit("fee-bump", bump);
}

// A signed-payload signer (CAP-0040) listed as an extra signer precondition.
{
  const payload = randomBytes(32);
  const signer = StrKey.encodeSignedPayload(
    Buffer.concat([
      StrKey.decodeEd25519PublicKey(bob.publicKey()),
      Buffer.from([0, 0, 0, payload.length]),
      payload,
    ]),
  );
  SignerKey.decodeAddress(signer);
  const account = await server.getAccount(alice.publicKey());
  const tx = new TransactionBuilder(account, { fee: "1000", networkPassphrase, extraSigners: [signer] })
    .addOperation(pay(bob.publicKey(), "1"))
    .setTimeout(60)
    .build();
  tx.sign(alice);
  tx.addDecoratedSignature(bob.signPayloadDecorated(payload));
  await submit("signed-payload", tx);
}

// Stellar Asset Contract and the relay contract.
await soroban("sac-deploy", issuer, Operation.createStellarAssetContract({ asset: usd }));
await soroban("upload-wasm", issuer, Operation.uploadContractWasm({ wasm: await readFile(wasmPath) }));
const wasm = await readFile(wasmPath);
const wasmHash = Buffer.from(await crypto.subtle.digest("SHA-256", new Uint8Array(wasm)));
const salt = randomBytes(32);
const created = await soroban(
  "create-contract",
  issuer,
  Operation.createCustomContract({ address: Address.fromString(issuer.publicKey()), wasmHash, salt }),
);
// The return value of the deployment is the new contract id.
const createdMeta = xdr.TransactionMeta.fromXdr(created.resultMetaXdr, "base64").toJson() as unknown as {
  v4: { soroban_meta: { return_value: { address: string } } };
};
const relayId = createdMeta.v4.soroban_meta.return_value.address;
console.log(`relay contract: ${relayId}`);

await soroban(
  "sac-transfer-to-contract",
  alice,
  sac.call("transfer", who(alice), Address.fromString(relayId).toScVal(), i128(250_000_000n)),
);
// CAP-0073: the asset contract creates the trustline, with no ChangeTrust operation.
await soroban("sac-trust", newcomer, sac.call("trust", who(newcomer)));
await soroban("sac-mint", issuer, sac.call("mint", who(newcomer), i128(10_000_000n)));
await soroban("sac-burn", newcomer, sac.call("burn", who(newcomer), i128(4_000_000n)));

// Contract-to-contract call. Maker submits it, Alice only signs the authorization entry.
{
  const relay = new Contract(relayId);
  const operation = relay.call(
    "relay",
    Address.fromString(sac.contractId()).toScVal(),
    who(alice),
    who(bob),
    i128(30_000_000n),
  );
  const draft = (await builder(maker.publicKey())).addOperation(operation).build();
  const simulation = await server.simulateTransaction(draft);
  if (!rpc.Api.isSimulationSuccess(simulation)) throw new Error("relay simulation failed");
  const expiration = simulation.latestLedger + 100;
  const auth = await Promise.all(
    (simulation.result?.auth ?? []).map((entry) =>
      authorizeEntry(entry, alice, expiration, networkPassphrase),
    ),
  );
  const [built] = draft.operations;
  if (built?.type !== "invokeHostFunction") throw new Error("unexpected operation");
  const signed = (await builder(maker.publicKey()))
    .addOperation(Operation.invokeHostFunction({ func: built.func, auth }))
    .build();
  const tx = await server.prepareTransaction(signed);
  tx.sign(maker);
  await submit("contract-auth", tx);
}

// Protocol 30 (CAP-0084): a muxed contract address as the transfer destination.
try {
  const muxedContract = encodeMuxedContractAddress(relayId, "9");
  await soroban(
    "muxed-contract-transfer",
    alice,
    sac.call("transfer", who(alice), Address.fromString(muxedContract).toScVal(), i128(1_000_000n)),
  );
} catch (error) {
  console.log(`muxed contract transfer not recorded: ${(error as Error).message.slice(0, 300)}`);
}

// Extend the relay instance TTL, so the fixture has TTL entry changes.
await soroban(
  "extend-ttl",
  alice,
  Operation.extendFootprintTtl({ extendTo: 500_000 }),
  new SorobanDataBuilder().setReadOnly([new Contract(relayId).getFootprint()]).build(),
);
console.log("done");
