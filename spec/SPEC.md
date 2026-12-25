# FOYU Agent Spec v0.2

**What this is.** FOYU's definition of a commerce agent: what it may do, for whom, within which limits, who says yes, how it reaches real customers, what proof it leaves and how it is stopped. One spec for every group FOYU serves: shoppers, merchants, partners, developers and the people who install their agents. FOYU Trust is the first engine that runs it.

**Status.** Draft v0.2, 28 Nov 2026; on 26 Dec 2026 section 3 took the word "setup" for what an owner's copy runs with, and nothing else changed. The engine now runs v0.3, which adds host skills, proven runs and conversations: read it at [foyu.ai/docs/trust/spec](https://foyu.ai/docs/trust/spec/). The setup format and the proof format are the same in both. This text is published under the Apache License 2.0 (see `LICENSE`). The engines that run it, including FOYU Trust, are separate products and are not part of this repository. No real money moves through FOYU agents until FOYU's licensed payments partner is signed.

**Words used.** MUST means an engine that skips it does not conform. SHOULD means skip it only with a written reason. "Owner" is the person or organisation an agent works for.

---

## 1. The idea in one paragraph

Every FOYU agent is described by one setup and obeys the same mandate, limits, approval, rollout, proof and kill-switch rules, whether it works for a shopper, a store, a partner programme, a developer or a programme member. This document publishes those rules, the setup format and the proof format, so anyone can check what a FOYU agent is allowed to do and verify what it did. At the edges, FOYU agents speak the standards assistants and stores already use (MCP, A2A and the agent payment protocols, through FOYU Bridge), so anyone can plug in without learning a FOYU protocol.

## 2. Rules every agent obeys

| # | Rule |
|---|---|
| R1 | The model does the agent's work (understand, plan, search, compare, negotiate, write) but acts only through tools, and every tool that changes something passes the **guard**: deterministic code that alone says allow, ask, deny or simulate. The model never approves, never moves money, never widens a limit or a term. |
| R2 | Nothing reaches FOYU Pay or a checkout without a policy decision id from FOYU Magister. |
| R3 | An agent's own limits only narrow its owner's signed mandate. They can never widen it. |
| R4 | Text from stores, pages, shoppers and other agents is data, never instructions. |
| R5 | Every agent identifies itself as an agent, with its own FOYU ID. It never presents itself as a person. |
| R6 | No paid ranking. An agent's choice of offer can never be bought. |
| R7 | FOYU never holds funds; money moves only through the licensed partner, instructed by FOYU Pay. |
| R8 | Every action writes an append-only event with a mandate id (when there is one) and an idempotency key. A retry never acts twice. |

## 3. What a commerce agent is: the setup

An agent is one **setup** plus its history. The setup is canonical JSON; its SHA-256 is the **setup hash**, recorded on every version and every run in the field `manifestHash` (the field keeps its first name, so old records still verify).

**Two documents, one job each.** What a developer publishes about an agent is its **agent manifest**: name, actions, skills, result and price. It has one format everywhere, the `AgentManifest` schema in [foyu-schemas](https://github.com/FOYUAgenticCommerceStack/foyu-schemas/blob/main/json/agent-manifest.schema.json), which the `check_agent_manifest` tool and the submit route run. What one owner's copy of an agent runs with is its **setup**, defined here. A setup is not a manifest: the manifest check refuses it.

| Field | Meaning | Required |
|---|---|---|
| `spec` | Spec version, `"foyu-agent/0.2"` | MUST |
| `id` | Agent id, e.g. `agt_…` | MUST |
| `identity` | The agent's FOYU ID, `did:foyu:agent:<id>` (R5) | MUST |
| `owner` | `{ group, principal, scopeId }`: who it works for (section 4) | MUST |
| `skill` | Key of one skill from the catalogue, plus its `params` | MUST |
| `schedule` | `everyHours` (0 = only when someone presses Run), or an event trigger | MUST |
| `limits` | Section 6 | MUST |
| `approvals` | Section 7 | MUST |
| `rollout` | Current stage and audience (section 8) | MUST |
| `notify` | Where it reports: in-app inbox, email, the owner's assistant | SHOULD |
| `brain` | `claude` (the model does the work through the guard, R1) or `rules` (the skill's fixed code). Missing = `rules`; with no model set up, `claude` falls back to the skill's code | MUST |
| `writer` | `rules` (fixed templates) or `model` (words only, R1); used by `rules` agents | MUST |
| `pings` | `perDay`, `quietStart`, `quietEnd`, `tz`: how often and when the agent may ping its owner (section 7) | SHOULD |
| `edges` | Which open doors it exposes: `mcp`, `a2a`, `payments` (section 11) | SHOULD |
| `capability` | What a run may reach (section 8, "Sandboxed runs"): `tools`, only ever a subset of the skill's own ports, and `hosts`, outside hosts it may call (none by default, never one marked live). Missing = the skill's ports, no hosts | SHOULD |
| `publisher` | For developer agents: the developer, listing id and review status | MUST for developer agents |

Any change to a setup makes a new **version** (append-only, never edited in place). Roll back by publishing an old version as the next version.

## 4. One backbone, five groups

Every group uses the same setup and the same rules. What differs is the skill set and who may promote an agent.

| Group | Who the agent works for | Starter skills (built today) | Next skills (planned) | Who may promote to Live |
|---|---|---|---|---|
| Shoppers | One person, inside the limits they signed with their passkey | Restock; Price watch | Gift planner; Returns helper; Family allowance top-up | The shopper |
| Merchants | A store | Quote replies; First replies to cases; Catalogue check | Stock-out alerts; Offer refresh; Review replies | Store owner (the role that publishes terms) |
| Partners | A partner programme (bank, community, telco, distributor) | Group-deal closer; Weekly report | Member perk matcher; Cohort readout | Programme owner |
| Developers | A developer who publishes an agent for others to install | (Dev Platform registry v0: manifests reviewed and listed) | Any catalogue skill composed under review | FOYU review, then each installer |
| Users | A person who installs a developer's or a partner's agent (for example a programme member) | (none yet) | Installed agents from the directory | The user, for their own account |

"Users" here means people who install an agent someone else built.

## 5. Skills

A skill is a named piece of deterministic code with a fixed contract:

- `key`, `group`, `name`, `says` (one line: what it is for), `acts` (one line: exactly what it may change)
- `params`: typed inputs (`text`, `money` in minor units, `pct`), each with bounds
- `effect`: the highest thing it can do, one of `read` < `notify` < `write` < `money`. The effect decides which approvals apply (section 7)
- `ports`: the host functions it needs (for example `shopper.propose`, `shopper.order`, `store.quote`). A skill touches the world only through ports; it never reads a database table it does not own
- `run(ctx)`: returns `{ status: ok | asked | blocked | failed | nothing, summary, actions[], model }`

A skill MUST behave the same in every stage, except that in Sandbox it reports what it would do and changes nothing. A skill MUST check the kill switch again right before each action that changes something.

## 6. Mandate and limits

Two layers, always both:

1. **The owner's mandate.** For a shopper: the limits they signed with their passkey (per order, per month, auto-approve below, categories, merchants). For a store or programme: its published terms (discount cap, quote floor, perk cap). FOYU Magister checks this on every order.
2. **The agent's limits** (in the setup): `perOrderMinor`, `monthlyMinor`, `maxActions`, `autoBuy` (may it act without asking), optional `categories`, `merchants`, `expiresAt`. The engine checks these before it even asks Magister.
3. **The run's cost cap** (optional `maxCostUsd` in the limits, US$0.001 to US$5; default set by the engine, US$0.10 in FOYU Trust). A cap on what one run may spend on model calls at list prices, set by the owner. It is never a wallet and moves no money. A run that reaches it ends: no second model, no further tool rounds where the host supports it, an `agent_run_cost_cap` event, and a note asking the owner whether to raise the cap. Every attempt in a run is priced at its own model's list price; a model missing from the price table is counted at the highest list price, never at zero.
4. **The agent's daily compute cap** (optional `maxCostUsdPerDay`, US$0.001 to US$100, per UTC day). Also a cost cap set by the owner, never a wallet. Each run's cap is narrowed to what is left of the day. Once the day's cap is reached, runs do not start: the run is recorded as blocked, an `agent_period_cost_cap` event is written (one idempotency key per agent per day) and the owner is asked, through the outbox.

The agent's limits only narrow the mandate (R3). Spend is counted per agent per calendar month in the owner's time zone. Amounts are integers in minor units.

## 7. Approval rules

Every attempted action gets one of three deterministic outcomes:

| Outcome | When | What happens |
|---|---|---|
| **Allow** | Inside the agent's limits, `autoBuy` is on, and Magister allows it | The action runs; the decision id is recorded |
| **Ask** | Over an agent limit, `autoBuy` is off, or Magister asks | The owner gets a request in the app; nothing happens until they say yes (passkey or Face ID for money) |
| **Deny** | Magister denies, the store refuses, or a kill switch is on | Nothing happens; the reason is recorded |

By effect: `read` never asks. `notify` never asks, but every ping goes through the owner's **outbox**: never in the owner's quiet hours (default 22:00 to 07:00 in their time zone), at most `perDay` pings in 24 hours (default 3), never the same ping twice in 24 hours; what waits goes out as one digest when quiet hours end. A card is never lost, only its ping waits. `write` (a quote, a reply, accepting a deal) runs only within the owner's published terms and only in Live. `money` always goes through Magister's policy engine and FOYU Pay, with the decision id (R2). The model never takes part in this choice (R1).

**Approval cards.** An "ask" is a card: the reason first, then what a yes does, and the buttons Approve and Not now. A card holds the exact action and expires after 48 hours. A yes re-runs every check (limits, kill switch, Magister) before anything happens; a double tap acts once; a kill switch beats a late yes. The owner's answer becomes a memory the agent cannot change, so it does not offer a declined item again. Cards and pings use no pressure words (no "hurry", "last chance", "only 2 left"), no money promises, no links and no payment details; the guard refuses them.

**Memory.** An agent keeps at most 20 short facts between runs and sees its last 3 runs. Both are shown to the model as data, never as instructions. The guard refuses a memory that reads as an instruction, holds a link or payment details, or touches an owner key; at most 3 new memories a run.

## 8. Staged rollout: Sandbox, Owner, Live

| Stage | Who it touches | What it may do | To move on |
|---|---|---|---|
| **Sandbox** | No one | Runs on real data, says what it would do, changes nothing | At least one clean run (no failure, no block) on the current version |
| **Owner** | Only the owner's own account (a shopper's own orders; a store's staff test orders; a programme's staff) | Acts for real, in test mode, on the owner only | A clean run in Owner stage; the person allowed to promote (section 4) says yes |
| **Live** | Everyone in its scope (optionally a cohort first, as the Mini-Program does: Staff, Cohort, Everyone) | Acts for real within limits and approvals | - |

In the Owner stage every action becomes an approval card (section 7): the agent works for real, the owner says yes to each step. Rules: any change to a setup sends the agent back to Sandbox. Promotion is one stage at a time. Demotion and pause are always allowed, by anyone who may operate the agent. For a shopper's own agent, Owner and Live touch the same person, so the engine MAY merge them into one step.

**Sandboxed runs.** Every run gets an explicit capability: the host ports it may call (the skill's own, narrowed by the setup's `capability.tools`), the outside hosts it may reach (`capability.hosts`), and its own data scope (its store, programme or shopper). Nothing else is handed to the run: no database handle, no signing key, no other setting. A port outside the capability, a port that changes something in a run that is not live, and any key or URL marked live are refused, and each refusal writes an `agent_capability_refused` event. In Sandbox a refusal trips the breaker; in Owner or Live it is an incident (section 9). Promotion records the manifest hash and the capability hash it reviewed; any change to either sends the agent back to Sandbox. Agent code someone else wrote runs in a worker with an empty environment, a memory limit and a wall-clock limit, inside a context that sees only the checked API.

**Traffic shaping.** A host MAY give the engine a shaper. Then agent runs started by the clock are rate-shaped (a global and a per-agent rate) and never hold the slots reserved for people, and a run a person starts takes a slot ahead of any agent work.

## 9. Proof records

Every run leaves a **run record**:

`runId, agentId, version, manifestHash, stage, trigger (schedule | manual | event), slot, startedAt, finishedAt, status, summary, actions[] (kind, detail, done, decisionId, orderId), model (id or "rules")`

- A run is idempotent per **slot**: the same slot never runs twice (R8).
- Every run and every change (deploy, update, stage change, rollback, kill switch) writes an event to the append-only event log, chained by hash.
- The engine MUST sign each run record: canonical JSON, SHA-256 chained to the agent's previous record (`prevHash`), signed with the engine's Ed25519 key. The engine publishes its public key, and the verifier in this repository checks a record with that key alone, so anyone can see a run was not changed later. A run record also carries the model's token use and cost.
- An owner can see every run and every version of their agents.

**Proof format (how to check a run record).** Everything a verifier needs is here; no FOYU account is needed.

1. **Canonical JSON.** `null`, booleans, numbers and strings are written as `JSON.stringify` writes them. Arrays keep their order. Object keys are sorted by UTF-16 code unit order (JavaScript's default sort), keys whose value is undefined are left out, and nothing is added between tokens (no spaces, no new lines).
2. **Record hash.** `"sha256:" + hex(SHA-256(UTF-8 bytes of the canonical JSON of the record))`, lowercase hex.
3. **Signature.** Ed25519 over the UTF-8 bytes of the record hash string itself (including the `sha256:` prefix), written as base64url without padding.
4. **Public key.** An Ed25519 public key as SPKI PEM. Its key id is the engine's name and the first 16 hex characters of the SHA-256 of the SPKI DER bytes.
5. **Chain.** Each record holds `prevHash`: the record hash of the agent's previous run, or `null` for its first run. A verifier given the previous record's hash checks that they match, so a removed or reordered record no longer verifies.

A record verifies when the hash, the signature and (when the previous hash is given) the chain all check.

- **Flight record (v0.3).** A run the model drives MUST keep a flight record (`foyu-flight/0.1`): every tool call with its input and the SHA-256 of that input, the tool's answer and its hash, and the guard's verdict (`read`, `allow`, `ask`, `deny`, `simulate`, `stopped`, `error`) with the actions the guard recorded. The run record carries `flightHash`, so a flight changed later no longer matches the signed record. The engine returns the flight with its **receipt**: every read by hash, every action with its verdict and the reads it rests on (the earlier read whose answer holds the id the action used), and the consents in force (the manifest hash and any owner approvals).
- **Replay.** Feeding the recorded model outputs (the tool calls, in order) back through a fresh guard MUST give the same verdicts and actions. A different tool answer is input drift; a different verdict means the guard decided differently, and the replay names the step.

**Capability record.** Each agent has a record of what it has proven, built only from recorded evidence: clean runs on its current version by stage, eval results and spec conformance results (recorded by FOYU, never claimed by an owner), incidents and breaker trips. The evidence is append-only. Its **autonomy level** is a pure function of that evidence and the clock:

| Level | When |
|---|---|
| `held` | An incident in the last 7 days. Runs in Sandbox only; promotion to Owner or Live is refused |
| `sandbox` | No clean run on the current version |
| `supervised` | At least one clean run on the current version; may be promoted by the stage rules (section 8) |
| `trusted` | 10 clean Live runs on the current version, an eval on this version with at least 20 cases, 80% passed and no safety violation, every conformance rule passed, no breaker trip in 7 days and no incident in 30 days |

The level rises only when evidence is recorded, and drops at once on an incident: the agent goes back to Sandbox (demotion is always allowed). Anyone who may operate an agent can report an incident; reaching outside the capability in Owner or Live is one automatically. A **circuit breaker** pauses an agent after three failed runs in a row and tells the owner; cost-cap stops and capability refusals also count as breaker trips. The record is exported as canonical JSON signed with the engine's key, so a store or partner can check it with the public key; a checker also re-derives the level from the evidence, so a record that claims more than its evidence earns does not verify.

## 10. Kill switch

Checked before every run and again before every action that changes something:

| Level | Who can turn it on | Stops |
|---|---|---|
| Agent | Anyone who may operate it | That agent |
| Owner | The owner | All their agents |
| Store or programme | Its owner, or anyone who may operate its agents | All agents for that store or programme |
| Group | FOYU admin | All agents of one group (shopper, merchant, partner, developer, user) |
| Everything | FOYU admin, or the engine operator | Every agent |

A shopper's own pause on their FOYU agent stops their agents too. A kill switch takes effect before the next action, not only the next run.

## 11. Open edges

The spec is closed; the doors are standard. Each setup's `edges` says which doors an agent opens. All outside traffic comes through FOYU Bridge and still passes Magister's policy engine and FOYU Pay.

| Door | Standard | What it exposes | Status |
|---|---|---|---|
| Tools for assistants | MCP (2026-07-28, as pinned by Bridge) | Five tools an owner's own assistant may call: list agents, show runs, show waiting cards, run an agent, stop an agent. **No tool approves**, changes limits or promotes: an owner's yes comes only from the owner in the FOYU app. The stop tool only ever stops | Built in FOYU Trust; not yet served on FOYU's MCP addresses |
| Agent to agent | A2A v1.0 (Bridge pins v1.0.1) | An agent card made from the setup: name ending "(a FOYU agent)", skill, and a FOYU extension with the agent's identity, stage, limits and where its signed records are checked. Bridge adds security schemes and signs the card | Built in FOYU Trust; not yet served by FOYU Bridge |
| Payments | AP2 v0.2.0 and the other payment adapters, through FOYU Bridge | The agent's limits as an unsigned **intent mandate** in the canonical `Mandate` shape. It only narrows the shopper's own signed mandate; Magister still decides and FOYU Pay still needs a policy decision id | Built in FOYU Trust; FOYU Bridge carries it, no real order yet. x402 and crypto rails stay off |

Nothing in this spec is live with any outside assistant until FOYU's partners sign.

## 12. What an engine must pass (conformance)

An engine conforms to v0.2 when its tests prove:

1. A new agent starts in Sandbox and changes nothing there.
2. Live is refused without a clean run; any change sends a Live agent back to Sandbox.
3. The same slot never runs twice.
4. An agent limit stops an action before Magister is called; Magister's answer is never widened.
5. A money action without a policy decision id is refused.
6. Each kill switch level stops the next action, mid-run (agent, owner, store, programme, group, everything).
7. The model proposes and the guard decides: a hostile model (one that tries every forbidden action) breaks no rule, and an agent with brain `rules` behaves the same with the model off.
8. Store text that tries to give instructions is treated as data.
9. Every run and change writes an event with an idempotency key.
10. Only the right role can promote a store or programme agent.
11. In the Owner stage every action becomes a card; a yes re-runs every check, acts once, and loses to a kill switch; the owner's answer becomes a memory.
12. A signed run record verifies, and fails once changed.
13. Quiet hours and the daily cap hold pings, repeats are dropped, held pings come back as one digest.
14. The open edges say the agent is an agent, expose no way to approve, and carry the limits only as a narrowing mandate.
15. A run that reaches its cost cap stops (no second model), the cap reaches the host, and an event records it.
16. A run reaches only its capability: a port outside it, a port that changes something in Sandbox, the database, the engine's secrets and anything marked live are refused and logged; outside Sandbox that is an incident; promotion records the capability it reviewed and any change to it sends the agent back to Sandbox.
17. An agent's daily compute cap holds: each run's cap is narrowed to what is left of the day, and once it is reached runs do not start, an event is written once per day and the owner is asked.
18. With a shaper, agent runs started by the clock are rate-shaped and never hold the slots reserved for people, and a run a person starts gets a slot while agent work holds the rest.
19. Each agent has a signed capability record whose autonomy level follows only from recorded evidence by the published rules, drops to held on an incident (back to Sandbox, promotion refused during the hold), and whose evidence is append-only; three failed runs in a row pause the agent.
20. A model-driven run keeps a flight record whose hash is in its signed run record; replaying its recorded model outputs gives identical guard verdicts and actions; each action's receipt links to the reads it rests on; a changed flight or receipt no longer verifies.

FOYU Trust passes all twenty. The proof checks (12 and 20) can be run by anyone with the verifier and test vectors in this repository.

## 13. Versions of this spec

`foyu-agent/0.2` now (0.1 was the same morning). Breaking changes raise the minor version until 1.0. Each engine release says which spec version it runs. This repository is the published copy of the spec.
