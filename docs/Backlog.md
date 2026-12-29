# Delivery backlog

Revision 1.3 · 30 December 2026 · All demo evidence uses synthetic data.

| ID | Task and primary role | Depends on | Completion evidence | State |
| --- | --- | --- | --- | --- |
| B01 | Inspect the supplied repo and reconcile documentation · A1 | Owner supplies repo | Record branch, instructions, existing stack and clean integration plan. No destructive replacement. | Done, empty main initialized |
| B02 | Define provider, result and pricing contracts · A3 | B01 | Types for unknowns, price states, units and scoped IDs. Synthetic fixtures validate. | Pilot scope, unknowns, session handles and expiry implemented. Production contract pending |
| B03 | Implement pure pricing and search · A5 | B02 | Pass all reference vectors and a small-menu exhaustive comparison. Include permitted repeats. | Done for simple fixture menus |
| B04 | Build account-switching simulator · A3 | B02 | Simulate two accounts and two providers. Reproduce stale replies, revocation and partial feeds. | Passed simulated replies, revocation, partial rows and stale requests |
| B05 | Create mobile navigation and sample screens · A2 | B02 and UI decisions | Area-only discovery, filters, basket detail, check time, budget states and safe return path. | Demo and web pilot done. Device testing pending |
| B06 | Deliver first end-to-end simulated meal · A6 | B03–B05 | Switch A to B without stale totals. A ₹199 basket changes from ₹63.80 to ₹103.70. No external writes. | Passed in Chromium |
| B07 | Confirm provider capabilities and evidence · A4 | Can begin independently | An answer per provider to the questions below. Record unapproved operations as disabled. | [Initial review](Provider-access.md) done. Provider confirmation pending |
| B08 | Connect approved Swiggy read path · A4 | B02, B07 and access | Sign-in, account-owned area and offers. No live price if fees or item eligibility are missing. | Web reader implemented. Authorized account validation pending |
| B09 | Validate destination and evidence labels · A3 | B06 and provider data | Handle a changed total, expired result, unsupported quote and wrong outlet. Verify Android and iOS routes. | Host and outlet checks tested. Device handoff pending |
| B10 | Run controlled pilot and privacy review · A6 and A7 | B08–B09 | Publish aggregate denominators, accuracy, coverage, incidents and a rollback decision. | Planned |
| B11 | Connect Zomato independently · A4 | Approved partner path | Repeat B08–B10 for Zomato under its own contract. Never reuse another client’s access. | Fixture normalizer only. Partner access pending |
| B12 | [Visible offer scan](Offer-scan.md) · A2, A5, A7 | B03 | Read a synthetic image offline, check consent and cleanup, compare baskets and retain unknown totals. | Browser and simulated Android bridge tested. Standalone Android pilot APK built and signed. Device and provider scope review pending |
| B13 | [Hybrid offer comparison](Hybrid.md) · A3, A5, A6 | B12 | Check model fields against the banner, compare supported baskets to an exhaustive oracle and rank two poha offers in Chromium. | Passed with local Qwen and synthetic OCR. Phone inference and live checkout remain untested. |
| B14 | [Android hybrid and UI preview](../pilot-android/README.md) | B13 | Build an offline ARM64 APK with the new home, optional single-frame capture and native Qwen comparison. | Feature branch. Physical-device validation pending. |
| B15 | Phone feedback and repeatable tests | B14 | No fictional listings or homepage fallback. Test saving, consent, scan failure and return to the app. | Browser, Kotlin filter and Linux host passed. Android picker, real device handoff and live discovery remain unverified. |

## Next implementation task

Validate B08 using an approved client and registered localhost callback. Check that menu item units, delivery charges and discount bases match the mobile application. Document the number of unresolved coupons and unavailable outlets without retaining personal payloads. Keep provider cart writes disabled.

## Access questions for each provider

1. Is personalized offer discovery and local basket optimization allowed? Are separate provider tabs permitted? Does cross-provider ranking need additional permission?
2. Can an approved session retrieve the account-specific minimum, comparator, cap, expiry, eligible products, excluded extras and current redemption status?
3. Can we get item, packing, delivery, tax, platform fee, membership and payment information for an exact basket without modifying a cart?
4. Which channels and offers are absent? How should rates, pagination, branding, attribution, storage, revocation and deletion be handled?
5. Are exact outlet links or prefilled baskets supported? Which provider response establishes that a code was actually applied?

No provider has been contacted. Keep permissions separate from a user’s consent to connect their own account.

## Acceptance trace

| Requirement | Technical section | Test evidence |
| --- | --- | --- |
| P01 · Connection | TRD 02–03 | Ownership, callback replay and account-switch cases |
| P02 · Discovery | TRD 02, 06 | Area-only search and partial-coverage check |
| P03 · Filters | TRD 04–05 | ₹80 and ₹80.01, pinned main, excluded diets |
| P04 · Combinations | TRD 04 | V01–V10, V13–V16 and exhaustive comparison |
| P05 · Bill | TRD 04–05 | V02, V04–V05, V09 and V11–V14 |
| P06 · Evidence | TRD 03, 05 | Expiry, rejected coupon, missing fee and quote binding |
| P07 · Handoff | TRD 05–06 | Destination, changed price and untouched cart checks |
| P08 · Recovery | TRD 06–08 | Timeout, disconnect, partial provider and rollback drills |
