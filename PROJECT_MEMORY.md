# MealMath | Portable project memory

**Revision 1.7 · Updated 29 December 2026 · ARM64 hybrid and UI branch**

This file is a self-contained handoff for a new ChatGPT account, another coding assistant or a teammate. Carry the latest revision forward. It contains no provider credentials, private account data or actual receipts. It does not transfer account connections, tool permissions, files outside this document or a repository checkout.

## Paste this in a fresh chat

> Continue MealMath from the attached PROJECT_MEMORY.md. Treat it as a project snapshot. Read my latest instructions and inspect any repository I provide before editing. State the current milestone, what is proven, the most important unknown and the next task in four short bullets. Preserve the offer-first, account-specific workflow. If I request implementation, complete one testable task at a time, verify it and return an updated checkpoint. Do not invent repository access, live data, approvals or test results. If other documents are absent, use this file as the starting brief.

## What we are building

MealMath is the working name of an India-focused mobile app. A diner connects their own Swiggy and/or Zomato account through an approved provider flow, selects a delivery area and sees meals they can afford. The app discovers the offers, retrieves the relevant menu items, computes eligible combinations, shows the final payable amount where supported and redirects to the original delivery platform. It should work without knowing what dish to order first.

**Do not change the idea into a manual coupon calculator.** The user never has to type menu prices, offers, thresholds, coupon codes or fees. Dish, diet and spending limits are optional filters. The product is meant for both providers even when one launch is delayed.

## Development context

- The canonical copy is in [splash0047/MealMath](https://github.com/splash0047/MealMath) on main. This revision is on feature/ui-redesign. Inspect the latest branch and diff before editing. A new chat needs its own access or an exported copy.
- The owner suggested shadcn/ui and asked to compare colours. The Expo client uses locally owned React Native controls, RN Primitives and Lucide. The palette icon switches among Peach & pistachio (branch default), Mint & lime, Chilli & apricot and Plum & lilac.
- Development is AI-assisted. Use small, testable increments. Read AGENTS.md and docs/Agent-Playbook.md for the seven development roles. English or conversational Hinglish is fine. Explain risks directly.

## Product behavior to preserve

1. Connect each provider separately. Sign-in and OTP entry stay on the provider’s own page. Never collect provider passwords, tokens or OTPs in a chat or MealMath form.
2. Read offers for the active user, delivery address, outlet, membership, payment method, channel and time. Recheck after every relevant context change, including a cart revision. Never share one person’s offer feed with another. A device effect is an untested hypothesis.
3. Start with offers. Search the associated menus automatically. Let the diner filter by final budget, food subtotal, minimum, rate, cap, platform, diet and an optional main dish.
4. Evaluate single dishes, combinations and allowed repeated quantities. Include a main dish. Resolve variants, excluded items and add-ons. Never treat a bottle of water as a meal.
5. Rank by amount due within each evidence group. Separate verified provider bills, estimates and incomplete offer leads. Unknown charges stay unknown. Show the outlet, basket, fees, discount, total, check time and coverage.
6. Recheck before handoff. If the amount changes, show the difference before continuing. Open an exact trusted outlet link when available. Opening an outlet does not apply a code or populate a cart. No silent changes to a real cart, placing orders or payments.

## Examples that define correctness

All amounts below are synthetic. The optional starting preset is ₹80 delivered and up to ₹210 in food. A 70% discount and ₹140 cap are optional strong-offer filters. Do not remove flat discounts or smaller eligible baskets from general discovery.

| Case | Expected result |
| --- | --- |
| ₹189 rice + ₹10 water, inclusive ₹199 minimum, 80% up to ₹160, ₹24 charges | ₹159.20 discount and ₹63.80 due |
| Same food, 70% up to ₹140, ₹44 charges | ₹139.30 discount and ₹103.70 due |
| Water excluded and minimum counts eligible items only | Eligible ₹189. The ₹199 threshold fails. |
| Two ₹100 mains, 70% up to ₹140, ₹20 charges | ₹80 qualifies. An extra ₹0.01 fails the budget. |
| 80% up to ₹160 from ₹149 | A ₹150 meal leaves ₹30 before fees. A ₹200 meal leaves ₹40. Reaching the cap can cost more. |

Represent money in integer paise and rates in basis points. Discount uses the eligible product value. The minimum may apply to eligible value or all food depending on explicit terms. Distinguish greater-than, greater-than-or-equal and ambiguous thresholds. Include delivery, tax, packaging, platform charges, required extras and explicit rounding exactly once. Never infer the minimum from a progress message.

## Proposed architecture and limits

The client uses Expo, React Native and TypeScript. A modular Node.js/Express backend, PostgreSQL and a secret vault are proposed. The demo holds synthetic results in memory. Redis, deployment and app identity remain open. Use deterministic pricing without LLM calls. No autonomous ordering agent.

Initial search bound is 40 simple products and three units with permitted repeats. Sort canonical product, option and quantity keys to deduplicate. Use the shorter of provider expiry or a proposed 120-second local limit. Discard late responses. Missing evidence prevents a verified claim. Expose partial coverage. Search one provider at a time until comparison rights are established.

## Access reality

- [Swiggy authorization](https://mcp.swiggy.com/builders/docs/start/authenticate/) documents OAuth 2.1 with PKCE. [Coupon coverage](https://mcp.swiggy.com/builders/docs/reference/food/fetch_food_coupons/) is COD-compatible and depends on cart context. Confirm [permitted use](https://mcp.swiggy.com/builders/access/), a read-only quote and outlet links. Do not assume all app-only deals are visible.
- [Zomato’s MCP disclaimer](https://github.com/Zomato/mcp-server-manifest#disclaimer) currently excludes third-party apps. Seek a separate approved partner connection. Keep its live adapter disabled until then. Recheck these sources before enabling features.
- The [access review](docs/Provider-access.md) separates public documentation from app approval. Do not use accounts from a chat as app credentials. Historical orders cannot demonstrate current eligibility. Do not include customer data in the repository.

## Implementation checkpoint

| Field | Current state |
| --- | --- |
| Repository | splash0047/MealMath on feature/ui-redesign based on fe976fc949212004b3d16185f2d41f55cf36d3f1. Implementation at 7e432397cceafe6cb36e94a96fdbb05f29ff67d6. No merge into main. Check the current head. |
| Client | Seven demo outlets, four themes, search, budget, filters, bills and saved combinations. The ticket icon opens provider access. The poha demo distinguishes a ₹36 conditional food amount from the ₹60 capped alternative. |
| Pilot | server/index.mjs handles local sessions and same-origin HTTP. server/swiggy.mjs uses PKCE and a six-read MCP allowlist. server/discovery.mjs handles partial search, unbound coupons, validated destinations and exact existing bills. See docs/Swiggy-pilot.md for setup. |
| Evidence | src/providers/evidence.ts rejects stale and mismatched records. The Zomato adapter validates normalized fixtures only. The real web flow is off until configured. No provider writes, no automatic ordering and no customer records in git. |
| B12 · Android pilot | [Standalone Android 14+ test APK](pilot-android/README.md) embeds the existing web UI and local OCR model. Single-frame MediaProjection, fresh grant per request, no internet, camera, broad storage or audio permission. Expo debug uses a separate ML Kit adapter with the shared Kotlin service. The regular Expo release and native iOS keep capture disabled. Never treat an image as a verified offer. |
| B13 · Local hybrid | [Desktop setup](docs/Hybrid.md). npm run hybrid enables local Qwen2.5 0.5B through llama-server with provider access off. server/extract.mjs and src/scan/offers.ts check each phrase. src/pricing/optimize.ts ranks up to three units against up to four offers, one coupon per basket. The scanner shows the winning terms. The previous APK has no Qwen or new UI. [Design review](docs/Design-review.md) covers the reference supplied for a separate UI branch. |
| B14 · Android and UI | Standalone 0.3 test APK with a local Kotlin and C++ bridge to Qwen2.5 0.5B Q4_K_M and the same TypeScript optimizer. Android 14+, ARM64, no internet permission. See pilot-android/README.md. The main Explore list uses demo data. The scanner reads visible offers only. The new default uses peach, cream, a lime feature card and a floating dock. The ordinary Expo release has no native Qwen bridge. |
| Verification | Node 24. npm run typecheck, npm test (68 passed), npm run build:web -- --max-workers 2, node scripts/standalone.mjs and node tests/{web-flow,scan-flow,pilot-flow,android-pilot}.mjs (run individually) passed. Both build scripts in pilot-android/README.md passed. bash tests/android-host/run.sh read the APK's own HTML and model, used real OCR and Linux JNI with simulated Android transport, and ranked ₹40 ahead of ₹59.70. APK signature, alignment, permission allowlist, model and library verified. No physical Android device, real picker, signed-in provider or live checkout tested. |
| Next task | On an ARM64 Android 14+ phone, open Scan offer → Compare two poha offers in airplane mode. Record reading methods, elapsed time and the ₹40 and ₹59.70 results before fees. Record any fallback separately. |
| Blockers | Approved commercial scope and hypothetical quote support unknown. Zomato requires separate authorization. No application or message was sent. |

Further reading in docs includes PRD.md, TRD.md, Architecture.md, Decisions.md, Backlog.md, Validation.md and pricing-vectors.json. The production diagrams represent goals. The first diagram covers the running demo.

## Keeping this useful between accounts

After each substantial session, replace the checkpoint with the latest date, revision, repository, branch, known commit or base, completed task, files changed, decisions, tests actually run, blockers and one next action. Increment the revision. Keep it short and remove sensitive data. Keep the canonical copy on main and carry a fresh export to the next chat. If two copies disagree, reconcile against the owner’s instructions and actual repository history. Never claim automatic synchronization.
