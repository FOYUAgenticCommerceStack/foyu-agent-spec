#!/usr/bin/env node
// Usage: foyu-verify <records.json> <public-key.pem>
// records.json is one record object ({ record, recordHash, signature }) or an array of them, oldest first.
import { readFileSync } from "node:fs";
import { verifyRunChain, type RunRecordCheck } from "./index.js";

type RunRecord = Omit<RunRecordCheck, "previousHash" | "publicKeyPem">;
function stop(why?: string): never {
  if (why) console.error(why);
  console.error("Usage: foyu-verify <records.json> <public-key.pem>");
  process.exit(2);
}
function read(path: string): string {
  try { return readFileSync(path, "utf8"); } catch { return stop(`Can't read ${path}.`); }
}
const [file, keyFile] = process.argv.slice(2);
if (!file || !keyFile) stop();
const pem = read(keyFile);
let parsed: unknown;
try { parsed = JSON.parse(read(file)); } catch { stop(`${file} is not JSON.`); }
const records = (Array.isArray(parsed) ? parsed : [parsed]) as RunRecord[];
if (!records.length || !records.every((r) => r && typeof r === "object" && typeof r.record === "object" && r.record && typeof r.recordHash === "string" && typeof r.signature === "string")) {
  stop(`${file} must hold one run record, or a list of them oldest first, each with record, recordHash and signature.`);
}
const { ok, results } = verifyRunChain(records, pem);
results.forEach((r, i) => console.log(`${r.ok ? "ok  " : "FAIL"} ${records[i]!.recordHash} hash=${r.hashOk} signature=${r.signatureOk} chain=${r.chainOk}`));
process.exit(ok ? 0 : 1);
