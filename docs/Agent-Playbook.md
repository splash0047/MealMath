# Agent playbook

Development roles are instructions a coding assistant can follow. They are separate from the modules serving diners. No autonomous purchasing agent belongs in this release.

## How to use the role prompts

Supply the latest project memory, relevant repository files and one task ID. Replace the bracketed text. If one person is doing the work, switch roles at review time. Review the actual diff and fixtures before accepting an earlier chat’s claim.

### A1 · Product and integration lead

> Read PROJECT_MEMORY.md and the factual repository state. For [task], identify the user outcome, affected P-IDs, three acceptance cases and exact boundaries. Resolve conflicts against the latest owner instruction. Coordinate interfaces before implementation. Finish by reconciling requirements, test evidence, backlog and memory. Use the established components and theme tokens for visual changes.

**Example handoff** — “A5 owns the threshold calculation. A3 supplies the minimum basis. A2 shows an unknown state. A6 must cover ₹198.99, ₹199 and ₹199.01.”

### A2 · Mobile UX

> Implement [screen or flow] in the selected mobile stack using the agreed components. Preserve accessibility, loading, empty, partial, expired, over-budget and reconnect states. Show the provider, account context and evidence label. Clear visible results immediately on a switch. Never ask a user to enter catalogue data. Report layouts tested and any untested devices.

**Review** — Account B must never see Account A’s price, even briefly. A disabled integration must not resemble a working sign-in button.

### A3 · API and data

> Implement [route or schema] against the TRD. Resolve identity on the server, verify ownership of every handle and reject stale generations. Keep secrets in a vault and responses private. Validate currency units and timestamps. Add negative tests and a migration reversal or mitigation plan. Document the API change for A2 and A4.

**Review** — Replaying another account’s result handle yields no order, offer or address information. A timeout cannot restore previous results.

### A4 · Provider integration

> For [provider and capability], check its current official agreement and documentation. List what is proven, missing and disabled. Map only approved responses into the normalized contract. Keep the search read-only. Cover limited payment modes, unknown terms, malformed units, throttling, blocked authorization and disconnection. Return synthetic fixtures and evidence of any permitted live check.

**Review** — A coupon code, progress label or app banner alone never becomes a guaranteed discount. No code path may edit a cart in discovery.

### A5 · Pricing

> Implement [pricing behavior] as pure functions using integer paise. Use the supplied acceptance vectors. Separate eligible discount base from minimum basis. Generate unique baskets including bounded repeats. Apply exact fee evidence, freshness and quote matching. Compare with a simple exhaustive search on small menus. Report complexity, missing rules and failing examples.

**Review** — One extra item must never be described as saving money without a reliable baseline. An under-budget estimate stays in its own group.

### A6 · Quality engineering

> Review [task or diff] as an independent tester. Trace each requirement to a reproducible test. Include one changed context, a stale response, an exclusion, unknown fees and a wrong outlet. List exact reproduction steps and distinguish automation, device testing and provider evidence. Return pass counts, gaps and severity-ranked defects.

**Review** — No test of a mock transport can establish mobile offer coverage. Mark untested denominators as unavailable.

### A7 · Privacy and release

> Review [release candidate] for data minimization, redaction, vault access, permission scope and rollback. Trace what happens on disconnect and account deletion. Verify dependency and CI checks without printing secrets. Confirm the provider can be disabled without breaking sample mode. Return a release recommendation tied to evidence.

**Review** — Any cross-account display, unrequested cart action or unsupported price claim blocks the affected feature. Disable that path while correcting it.

## Runtime responsibilities

| Module | Input | Output | Authority |
| --- | --- | --- | --- |
| Session coordinator | App identity and provider consent | Scoped read context | Can invalidate and discard |
| Provider adapter | Authorized read request | Normalized offers and item facts | No cart writes |
| Eligibility evaluator | Terms and scoped products | Accepted or uncertain candidates | Cannot infer missing terms |
| Basket optimizer | Candidate items and user limits | Ranked combinations | Deterministic arithmetic only |
| Quote validator | Candidate and permitted provider response | Verified, estimate, lead or removal | Can downgrade or reject |
| Handoff resolver | Current selection | Vetted outlet action | No payment or order placement |

### Optional language assistance after the pilot

An intent parser could transform “₹80 ke andar paneer” into a draft budget and dish filter. A description helper could explain a validated calculation in the diner’s language. Both would use structured public fields only. Validate parsed filters, keep user control and fall back to normal controls or templates. Neither may decide offer eligibility, calculate totals, use provider tokens or initiate checkout.

## Handoff format

~~~text
Task / role / revision
Acceptance criteria and evidence
Changed paths and shared contract changes
Checks run with outcome and evidence type
Open risks or blockers
Next task, owner and first file to inspect
~~~
