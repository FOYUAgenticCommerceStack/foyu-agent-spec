import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { canonicalJson, keyFingerprint, recordHash, verifyRunChain, verifyRunRecord } from "../../dist/index.js";

const v = JSON.parse(readFileSync(new URL("../../vectors/run-records.json", import.meta.url), "utf8"));

for (const c of [...v.good, ...v.bad]) {
  test(`vector: ${c.name}`, () => {
    assert.deepEqual(verifyRunRecord({ ...c, publicKeyPem: v.publicKeyPem }), c.expect);
  });
}

test("the good records verify as one chain", () => {
  assert.equal(verifyRunChain(v.good, v.publicKeyPem).ok, true);
});

test("a chain with a record removed fails", () => {
  assert.equal(verifyRunChain([v.good[0], v.good[2]], v.publicKeyPem).ok, false);
});

test("canonical JSON sorts keys, drops undefined and adds no spaces", () => {
  assert.equal(canonicalJson({ b: 1, a: [true, null, "x"], c: undefined, d: { z: 1, y: 2 } }), '{"a":[true,null,"x"],"b":1,"d":{"y":2,"z":1}}');
  assert.match(recordHash({}), /^sha256:[0-9a-f]{64}$/);
});

test("key id matches the published fingerprint", () => {
  assert.equal(v.keyId, `example:${keyFingerprint(v.publicKeyPem)}`);
});

test("one record checks in well under 10 seconds", () => {
  const t = performance.now();
  verifyRunRecord({ ...v.good[0], publicKeyPem: v.publicKeyPem });
  assert.ok(performance.now() - t < 10_000);
});
