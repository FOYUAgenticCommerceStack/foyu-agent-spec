# FOYU Agent Spec

**The FOYU Agent Spec defines what a FOYU commerce agent may do, for whom, within which limits, who says yes, what proof it leaves and how it is stopped.** This repository publishes the spec (v0.2), the JSON schema for an agent manifest, test vectors, and a verifier that checks an agent's signed run records with the engine's public key alone, with no FOYU account.

[foyu.ai](https://foyu.ai) · [Developers](https://foyu.ai/developers) · [MCP servers](https://foyu.ai/docs/mcp) · [FOYU API](https://foyu.ai/docs/api)

## What is in it

| Path | What it is |
|---|---|
| [`spec/SPEC.md`](spec/SPEC.md) | FOYU Agent Spec v0.2: rules R1 to R8, the manifest, mandates and limits, approvals, staged rollout, proof records, kill switch, open edges and the 20 conformance checks |
| [`schema/agent-manifest.schema.json`](schema/agent-manifest.schema.json) | JSON Schema (2020-12) for the manifest an agent's hash covers |
| [`verifier/`](verifier) | `@foyu/agent-spec`: TypeScript verifier and `foyu-verify` command; a second verifier in Python written only from the spec text |
| [`vectors/`](vectors) | Good and bad run records (changed summary, wrong key, removed record, re-hashed record) and an example manifest |
| [`spec/conformance-report.json`](spec/conformance-report.json) | FOYU Trust 0.2.1 against the 20 conformance checks: 20 pass |

## Check a run record

```bash
npm install github:FOYUAgenticCommerceStack/foyu-agent-spec
npx foyu-verify records.json engine-public-key.pem
```

Try it with the example records and key that come with the package. It prints one `ok` line for each of the three records:

```bash
npx foyu-verify node_modules/@foyu/agent-spec/vectors/example-records.json \
  node_modules/@foyu/agent-spec/vectors/example-public-key.pem
```

```ts
import { verifyRunRecord } from "@foyu/agent-spec";

const result = verifyRunRecord({ record, recordHash, signature, publicKeyPem, previousHash });
// { ok, hashOk, signatureOk, chainOk }
```

The package is not on npm yet, so npm fetches it from GitHub and builds it as it installs. It needs Node 20 or later.

## FAQ

**What is a FOYU agent?** An agent that works for one owner (a shopper, a store, a partner programme, a developer or a person who installs it), described by one manifest, acting only through tools that a deterministic guard allows, asks about, denies or simulates. The model never approves, never moves money and never widens a limit.

**Can an agent spend more than its owner allowed?** No. An agent's own limits only narrow the mandate its owner signed (rule R3), and every money step needs a policy decision id from FOYU Magister (R2).

**How do I know an agent did what its record says?** Each run record is canonical JSON, hashed with SHA-256, chained to the agent's previous record and signed with Ed25519. The verifier here checks all three. Section 9 of the spec gives the exact format, so you can write your own verifier; the Python one in `verifier/python` was written that way.

**Is the engine published too?** No. This repository holds the spec, schema, vectors and verifier. FOYU Trust, the engine that runs the spec, is a separate FOYU product.

**How do outside assistants reach FOYU agents?** Through standard protocols (MCP, A2A and agent payment protocols) via FOYU Bridge. See [foyu.ai/docs/mcp](https://foyu.ai/docs/mcp).

## Related

- [foyu-schemas](https://github.com/FOYUAgenticCommerceStack/foyu-schemas): FOYU's data contracts
- [foyu-openapi](https://github.com/FOYUAgenticCommerceStack/foyu-openapi): the FOYU API description
- [foyu-claude-plugin](https://github.com/FOYUAgenticCommerceStack/foyu-claude-plugin): FOYU skills for Claude Code

## Licence

Apache License 2.0. See [LICENSE](LICENSE). Cite with [CITATION.cff](CITATION.cff).
