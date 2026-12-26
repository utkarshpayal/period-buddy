import assert from "node:assert/strict";
import { test } from "node:test";
import { verificationFacts } from "../doctorVerification";

test("no badge without a completed check", () => {
  assert.equal(verificationFacts({}), null);
  assert.equal(verificationFacts({ verification: { status: "unverified", registrationNumber: "1" } }), null);
  assert.equal(verificationFacts({ verification: { status: "verified" } }), null);
});

test("a manual check never claims the NMC register", () => {
  const facts = verificationFacts({ verification: { status: "verified", source: "manual", registrationNumber: "1" } });
  assert.equal(facts?.source, "Checked by the Nura team");
  assert.deepEqual(facts?.rows.map((r) => r.label), ["Registration no."]);
});

test("a register match lists what the register holds", () => {
  const facts = verificationFacts({
    verification: {
      status: "verified",
      source: "nmc_register",
      registrationNumber: "000001",
      councilName: "Karnataka Medical Council",
      registrationYear: 2013,
      qualifications: ["M.B.B.S", "MS"],
      verifiedAt: "2026-12-26T06:00:00.000Z",
    },
  });
  assert.match(facts?.source ?? "", /National Medical Commission/);
  assert.equal(facts?.rows.length, 5);
});
