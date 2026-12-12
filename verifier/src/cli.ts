#!/usr/bin/env node
// Usage: foyu-verify <records.json> <public-key.pem>
// records.json is one record object ({ record, recordHash, signature }) or an array of them, oldest first.
import { readFileSync } from "node:fs";
import { verifyRunChain } from "./index.js";

const [file, keyFile] = process.argv.slice(2);
if (!file || !keyFile) {
  console.error("Usage: foyu-verify <records.json> <public-key.pem>");
  process.exit(2);
}
const parsed = JSON.parse(readFileSync(file, "utf8"));
const records = Array.isArray(parsed) ? parsed : [parsed];
const { ok, results } = verifyRunChain(records, readFileSync(keyFile, "utf8"));
results.forEach((r, i) => console.log(`${r.ok ? "ok  " : "FAIL"} ${records[i].recordHash} hash=${r.hashOk} signature=${r.signatureOk} chain=${r.chainOk}`));
process.exit(ok ? 0 : 1);
