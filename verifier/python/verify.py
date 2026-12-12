"""Second verifier for FOYU Agent Spec v0.2 run records, written only from spec section 9 ("Proof format").

It exists to prove the published text is enough: it shares no code with any FOYU engine.
Needs: pip install cryptography
Usage: python verify.py ../../vectors/run-records.json
"""
import base64
import hashlib
import json
import sys

from cryptography.exceptions import InvalidSignature
from cryptography.hazmat.primitives.serialization import load_pem_public_key


def canonical_json(v):
    if v is None or isinstance(v, (bool, int, float, str)):
        return json.dumps(v, ensure_ascii=False, separators=(",", ":"))
    if isinstance(v, list):
        return "[" + ",".join(canonical_json(x) for x in v) + "]"
    keys = sorted(v.keys(), key=lambda k: k.encode("utf-16-be"))
    return "{" + ",".join(json.dumps(k, ensure_ascii=False) + ":" + canonical_json(v[k]) for k in keys) + "}"


def record_hash(record):
    return "sha256:" + hashlib.sha256(canonical_json(record).encode("utf-8")).hexdigest()


def verify_run_record(record, rec_hash, signature, public_key_pem, previous_hash=...):
    hash_ok = record_hash(record) == rec_hash
    try:
        key = load_pem_public_key(public_key_pem.encode())
        key.verify(base64.urlsafe_b64decode(signature + "=" * (-len(signature) % 4)), rec_hash.encode("utf-8"))
        sig_ok = True
    except (InvalidSignature, ValueError):
        sig_ok = False
    chain_ok = True if previous_hash is ... else record.get("prevHash") == previous_hash
    return {"ok": hash_ok and sig_ok and chain_ok, "hashOk": hash_ok, "signatureOk": sig_ok, "chainOk": chain_ok}


if __name__ == "__main__":
    vectors = json.load(open(sys.argv[1], encoding="utf-8"))
    failed = 0
    for case in vectors["good"] + vectors["bad"]:
        got = verify_run_record(case["record"], case["recordHash"], case["signature"], vectors["publicKeyPem"], case.get("previousHash", ...))
        good = got == case["expect"]
        failed += not good
        print(("ok   " if good else "FAIL ") + case["name"])
    sys.exit(1 if failed else 0)
