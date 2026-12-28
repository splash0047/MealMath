# Validation plan

Run synthetic checks on every change. Run provider checks only with authorized accounts and permitted features. No purchase is necessary. The proposed pilot is a decision aid, not a guarantee of future accuracy.

## Current demo evidence

As of 29 December 2026, the 24 Node checks cover 16 pricing vectors, account and area changes, search filters, excluded items, a separate exhaustive search, three palette checks and saved combinations. See [the test suite](../tests/discovery.test.mjs). TypeScript and the Android, iOS and web exports also passed.

The [Chromium flow](../tests/web-flow.mjs) runs the standalone demo offline. It checks loaded images, theme selection, saved meal isolation, Account A and B totals, basket alternatives, provider and area changes, sort and search, budget validation and filters. Widths checked in CSS pixels were 320, 360, 390, 620, 768, 900, 950 and 1290. This includes a regression check that the first estimate fits above navigation.

Physical devices, screen readers, provider authentication, real quotes, handoff destinations and payment behavior remain untested. The checks below include target behavior for future work.

## Reference vectors

[pricing-vectors.json](pricing-vectors.json) contains 16 independent synthetic basket checks. Monetary fields use integer paise. Every line is an explicitly selected SKU, with a unit price, quantity and eligible flag. The discount applies only to the eligible portion. The minimum can use eligible value or total food. Fees here are an aggregate testing input. Real quotes need the breakdown and context required by the TRD.

The fixture states are ESTIMATE for known costs, LEAD for missing evidence and INELIGIBLE for a failed rule. No synthetic case should appear as a verified live price. Unknown budget status is null. Use floor for percentage arithmetic before capping. Never hardcode the expected answers in production.

## Behavior beyond the fixtures

| Scenario | Expected result |
| --- | --- |
| Main costs ₹150 or ₹200 under an 80% offer capped at ₹160 from ₹149 | With equal fees, the ₹150 meal wins. Ask for a specific main only when the user pins one. |
| Same inputs in different order | Canonical basket key and amount stay equal. Two distinct allowed units still count twice. |
| Water alone qualifies for a broad offer | Exclude it as a standalone meal. |
| Pinned vegetarian dish has unknown dietary status | Hide it from strict vegetarian results. Never infer dietary status from the dish name. |
| Coupon code or “Add ₹199 more” is all that is known | Show an incomplete offer without a guessed minimum. |
| Account A search finishes after switching to B | B receives no rows from A. No old amount is visible while loading. |
| Same account changes payment, area, membership or variant | Invalidate the old amount and reject the prior handle. |
| Account revokes access or a callback repeats | Drop results, reject the replay and show a safe reconnect option. |
| Provider returns a rejected coupon or contradictory total | Suppress a rejection. Show no price for unexplained arithmetic. |
| Exact quote is 120 seconds old or provider expiry passes earlier | Remove verified status and recheck. |
| One provider times out or returns no more pages | Show actual coverage. Do not replace an outage with a synthetic deal. |
| Provider link is for a different outlet or an untrusted host | Block the link. Show manual navigation instructions only. |
| Existing cart contains a different outlet | Search leaves the cart unchanged and never attempts a trial transfer. |

## Matched checkout trial

1. Use two consenting accounts and five or more outlets per provider. Fix a delivery area, exact outlet, item options, quantity, membership, app version, payment and observation time where possible. Label any uncontrolled differences.
2. Within each account compare the app’s result with the provider checkout for the identical basket. Repeat representative cases across accounts on one device. Then repeat one account on two devices. Do not assume identity or device is the cause of any difference.
3. Collect 30 matched checkout checks per enabled provider, including threshold boundaries and missing offers. Count unmatchable attempts as coverage gaps. Do not silently discard failures. Use only a permitted quote or a consenting user’s own checkout review. Do not automate cart mutation.
4. Keep matched records in a restricted temporary analysis workspace with explicit consent. Publish only aggregates. Never store names, phone numbers, delivery addresses, raw screenshots, live codes, session identifiers or receipts in Git.
5. For each build and provider, report attempted, matched, unmatchable, verified, estimate and unknown counts. Separate the payment and channel scopes.

| Metric | Numerator and denominator | Proposed gate |
| --- | --- | --- |
| Verified price accuracy | Verified matched bills within ₹1 divided by verified matched bills | At least 90% |
| False budget promise | Verified under-budget results whose matched checkout exceeded budget divided by all matched verified under-budget results | Zero observed |
| Outlet success | Correct outlets opened divided by tested outlet handoffs | At least 95% |
| Offer coverage | Mobile-eligible offers found in the same context divided by all comparable observed mobile-eligible offers | Report scope and rate |
| Isolation and cart integrity | Incidents per tested account-switch or read-only scenario | Zero observed |

Zero denominator means untested. Show raw counts beside every rate. A single breach of isolation or an unexpected cart change disables the affected path immediately. A small pilot cannot establish universal coverage.
