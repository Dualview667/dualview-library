/**
 * Decodes transactions recorded from testnet by `scripts/record-testnet.ts`. These are real
 * XDR artifacts, so the assertions describe what the network actually produced.
 */
import { readdirSync, readFileSync } from "node:fs";
import { Networks } from "@stellar/stellar-sdk";
import { describe, expect, it } from "vitest";
import { decodeTransaction, toJsonModel } from "../src/index.js";
import type { ContractStep, DualviewTx, TransactionXdr } from "../src/index.js";

const directory = new URL("./fixtures/", import.meta.url);
const names = readdirSync(directory)
  .filter((file) => file.endsWith(".json"))
  .map((file) => file.slice(0, -".json".length))
  .sort();

const fixture = (name: string): TransactionXdr =>
  JSON.parse(readFileSync(new URL(`${name}.json`, directory), "utf8")) as TransactionXdr;
const decode = (name: string): DualviewTx => decodeTransaction(fixture(name));

function contractStep(tx: DualviewTx): ContractStep {
  const [step] = tx.steps;
  if (step?.kind !== "contract") throw new Error("expected a contract step");
  return step;
}

const deltas = (tx: DualviewTx) => tx.balances.map((row) => row.delta).sort((a, b) => Number(a - b));

describe("recorded testnet transactions", () => {
  it.each(names)("%s: matches the recorded hash and the decoded snapshot", (name) => {
    const input = fixture(name);
    const tx = decodeTransaction(input);
    expect(input.hash).toBeDefined();
    expect([tx.hash, tx.innerHash]).toContain(input.hash);
    const { raw, ...model } = toJsonModel(tx);
    expect(raw.envelope).toBe(input.envelopeXdr);
    expect(model).toMatchSnapshot();
  });

  it("moves XLM in a classic payment and keeps the fee separate", () => {
    const tx = decode("classic-payment");
    expect(tx.successful).toBe(true);
    expect(tx.fee.charged).toBe(100n);
    expect(tx.steps).toMatchObject([{ kind: "classic", type: "payment", resultCode: "success" }]);
    expect(deltas(tx)).toEqual([-15_000_000n, 15_000_000n]);
    expect(tx.balances.every((row) => row.source === "ledger" && row.asset === "native")).toBe(true);
  });

  it("reports a ChangeTrust trustline as not made by a contract", () => {
    expect(decode("change-trust").trustlines).toMatchObject([
      { change: "created", byContract: false },
    ]);
  });

  it("reports the four balance movements of a path payment through an offer", () => {
    const tx = decode("path-payment");
    expect(tx.steps).toMatchObject([{ type: "path_payment_strict_send" }]);
    expect(deltas(tx)).toEqual([-100_000_000n, -100_000_000n, 100_000_000n, 100_000_000n]);
    expect(tx.state.map((change) => change.entryType)).toContain("offer");
  });

  it("explains a failed payment without inventing movements", () => {
    const tx = decode("failed-payment");
    expect(tx.successful).toBe(false);
    expect(tx.resultCode).toBe("tx_failed");
    expect(tx.steps).toMatchObject([{ resultCode: "underfunded" }]);
    expect(tx.balances).toEqual([]);
    expect(tx.warnings.join(" ")).toContain("failed");
  });

  it("keeps muxed addresses on the operation and base accounts on balances", () => {
    const tx = decode("muxed-payment");
    expect(tx.source.startsWith("M")).toBe(true);
    expect(tx.steps[0]).toMatchObject({ details: { destination: expect.stringMatching(/^M/) } });
    expect(tx.balances.every((row) => row.holder.startsWith("G"))).toBe(true);
    expect(tx.events.some((event) => event.topics[0] === "transfer")).toBe(true);
  });

  it("separates the fee source and both hashes of a fee bump", () => {
    const tx = decode("fee-bump");
    expect(tx.resultCode).toBe("tx_fee_bump_inner_success");
    expect(tx.feeSource).not.toBe(tx.source);
    expect(tx.innerHash).not.toBe(tx.hash);
    expect(tx.signatureHints).toHaveLength(2);
    expect(tx.steps).toMatchObject([{ resultCode: "success" }]);
    expect(decodeTransaction({ ...fixture("fee-bump"), hash: tx.innerHash }).hash).toBe(tx.hash);
  });

  it("lists a signed-payload extra signer", () => {
    const tx = decode("signed-payload");
    expect(tx.extraSigners).toEqual([expect.stringMatching(/^P/)]);
    expect(tx.signatureHints).toHaveLength(2);
  });

  it("names the asset of a SAC deployment from its constructor call", () => {
    const step = contractStep(decode("sac-deploy"));
    expect(step.summary).toBe("Deploy Stellar Asset Contract");
    expect(step.returnValue).toMatch(/^C/);
  });

  it("reads a contract holder's balance from asset contract data (G to C transfer)", () => {
    const tx = decode("sac-transfer-to-contract");
    expect(contractStep(tx).asset).toMatch(/^DVUSD:G/);
    expect(deltas(tx)).toEqual([-250_000_000n, 250_000_000n]);
    expect(tx.balances.find((row) => row.holder.startsWith("C"))).toMatchObject({
      before: 0n,
      after: 250_000_000n,
      source: "ledger",
    });
    expect(tx.warnings.join(" ")).toContain("without a trustline");
  });

  it("flags a trustline that a contract call created (CAP-0073)", () => {
    const tx = decode("sac-trust");
    expect(tx.trustlines).toMatchObject([{ change: "created", byContract: true }]);
    expect(tx.warnings.join(" ")).toContain("CAP-0073");
  });

  it("follows a mint and a burn", () => {
    expect(deltas(decode("sac-mint"))).toEqual([10_000_000n]);
    expect(deltas(decode("sac-burn"))).toEqual([-4_000_000n]);
  });

  it("rebuilds nested calls and the signed authorization tree of a contract-to-contract call", () => {
    const tx = decode("contract-auth");
    const step = contractStep(tx);
    expect(step.functionName).toBe("relay");
    expect(step.returnValue).toBe(30_000_000n);
    expect(step.calls).toMatchObject([
      { functionName: "transfer", completed: true, asset: expect.stringMatching(/^DVUSD:/) },
    ]);
    expect(tx.auth).toHaveLength(1);
    const [entry] = tx.auth;
    expect(entry?.signed).toBe(true);
    expect(entry?.credentials).not.toBe("source_account");
    expect(entry?.address).not.toBe(tx.source);
    expect(entry?.nonce).toBeTypeOf("bigint");
    expect(entry?.invocation).toMatchObject({
      functionName: "relay",
      subInvocations: [{ functionName: "transfer" }],
    });
    expect(tx.fee.resource?.charged?.rent).toBeGreaterThan(0n);
  });

  it("handles a muxed contract destination (CAP-0084)", () => {
    const tx = decode("muxed-contract-transfer");
    expect(contractStep(tx).args[1]).toMatch(/^W/);
    expect(tx.balances.find((row) => row.holder.startsWith("C"))?.delta).toBe(1_000_000n);
    expect(tx.events.find((event) => event.topics[0] === "transfer")?.data).toEqual({
      amount: 1_000_000n,
      to_muxed_id: 9n,
    });
  });

  it("shows TTL entry changes", () => {
    const tx = decode("extend-ttl");
    expect(tx.steps).toMatchObject([{ kind: "classic", type: "extend_footprint_ttl" }]);
    expect(tx.state.filter((change) => change.entryType === "ttl")).toMatchObject([
      { change: "updated" },
    ]);
  });

  it("decodes an envelope alone and says what is missing", () => {
    const { envelopeXdr } = fixture("classic-payment");
    const tx = decodeTransaction({ envelopeXdr });
    expect(tx).toMatchObject({ successful: false, resultCode: "unknown", ledger: 0 });
    expect(tx.fee.charged).toBeNull();
    expect(tx.warnings).toHaveLength(2);
    expect(tx.balances).toEqual([]);
  });

  it("detects a wrong network through the hash", () => {
    expect(() => decodeTransaction(fixture("classic-payment"), Networks.PUBLIC)).toThrow(
      /check the network/,
    );
  });
});
