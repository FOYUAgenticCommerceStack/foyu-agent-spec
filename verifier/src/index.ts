// Checks FOYU Agent Spec v0.2 run records (spec section 9, "Proof format") with the engine's public key alone.
// Written only from the published spec. No dependencies beyond Node's own crypto.
import { createHash, createPublicKey, verify } from "node:crypto";

/** Canonical JSON (proof format, step 1): sorted keys, no spaces, undefined values left out. */
export function canonicalJson(value: unknown): string {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(",")}]`;
  const o = value as Record<string, unknown>;
  const keys = Object.keys(o).filter((k) => o[k] !== undefined).sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${canonicalJson(o[k])}`).join(",")}}`;
}

/** Record hash (proof format, step 2): "sha256:" + lowercase hex. */
export function recordHash(record: unknown): string {
  return `sha256:${createHash("sha256").update(canonicalJson(record), "utf8").digest("hex")}`;
}

/** Key id (proof format, step 4): first 16 hex characters of SHA-256 over the SPKI DER bytes. */
export function keyFingerprint(publicKeyPem: string): string {
  const der = createPublicKey(publicKeyPem).export({ type: "spki", format: "der" });
  return createHash("sha256").update(der).digest("hex").slice(0, 16);
}

export interface RunRecordCheck {
  record: Record<string, unknown>;
  recordHash: string;
  /** Ed25519 signature over the record hash string, base64url. */
  signature: string;
  /** The engine's Ed25519 public key, SPKI PEM. */
  publicKeyPem: string;
  /** The previous record's hash, or null for an agent's first run. Leave out to skip the chain check. */
  previousHash?: string | null;
}

export interface RunRecordResult { ok: boolean; hashOk: boolean; signatureOk: boolean; chainOk: boolean }

/** Checks one run record: its hash, its signature and (when previousHash is given) its place in the chain. */
export function verifyRunRecord(input: RunRecordCheck): RunRecordResult {
  const hashOk = recordHash(input.record) === input.recordHash;
  let signatureOk = false;
  try {
    signatureOk = verify(null, Buffer.from(input.recordHash, "utf8"), createPublicKey(input.publicKeyPem), Buffer.from(input.signature, "base64url"));
  } catch {
    signatureOk = false;
  }
  const chainOk = input.previousHash === undefined ? true : (input.record.prevHash ?? null) === (input.previousHash ?? null);
  return { ok: hashOk && signatureOk && chainOk, hashOk, signatureOk, chainOk };
}

/** Checks an agent's whole history, oldest first: every record verifies and each one follows the one before. */
export function verifyRunChain(records: Omit<RunRecordCheck, "previousHash" | "publicKeyPem">[], publicKeyPem: string) {
  let previous: string | null = null;
  const results = records.map((r) => {
    const res = verifyRunRecord({ ...r, publicKeyPem, previousHash: previous });
    previous = r.recordHash;
    return res;
  });
  return { ok: results.every((r) => r.ok), results };
}
