# MealMath | Product requirements

Planning baseline 1.0 · 28 December 2026 · Proposed pilot · All examples are fictional

## Current pilot

The [v0.2 local web pilot](Swiggy-pilot.md) supports address-first discovery without manual menu or coupon entry. A price with missing fees or eligibility stays outside the delivered-budget list. The optional existing-cart check never changes the basket. The following requirements describe the full product target.

## 01 The meal comes first

“What can I get delivered for ₹80 using the offers available to me right now?” A person should be able to answer that question without building several carts.

### The problem

A headline such as “80% off up to ₹160” leaves out three things the diner needs to know. Which dishes qualify? What is the cheapest combination that meets the minimum? How much will the app charge after packaging, tax and delivery?

MealMath looks up offers for the signed-in account and delivery area, finds eligible combinations from the menu and ranks them by the amount due. The diner finishes in the original delivery app.

> Core promise | No typing in menu prices, coupon rules, minimum spends or charges. Selecting a delivery area and optional preferences is enough to begin.

### One restaurant, two possible outcomes

| Same food worth ₹199 | Account A | Account B |
| --- | --- | --- |
| Coupon at an inclusive ₹199 minimum | 80% up to ₹160 | 70% up to ₹140 |
| Discount on ₹189 rice and ₹10 water | ₹159.20 | ₹139.30 |
| All mandatory charges in this example | ₹24.00 | ₹44.00 |
| Amount due | ₹63.80 | ₹103.70 |
| Result for an ₹80 budget | Within budget | ₹23.70 over |

Both the discount and fees differ in this illustration. A real comparison needs each account’s current terms. A change in device alone does not establish why a price changed.

### First audience and market

Start with budget-conscious solo diners in one Pune delivery area. They may want any filling meal, a particular dish or a repeat order. India and INR are the initial scope. A second city follows only after the local search and checkout comparison work.

## 02 The first release

The intended product supports both Swiggy and Zomato. Each provider can be enabled independently as its permissions and available data allow.

### Requirements in priority order

| ID | User need | Acceptance condition |
| --- | --- | --- |
| P01 | Connect an account | Provider handles sign-in. User can choose a saved area, change it and disconnect. |
| P02 | Discover offers first | An area-only search starts without a restaurant, dish or code. Show provider, outlet, coverage and check time. |
| P03 | Narrow the results | Budget, food limit, discount, cap, minimum, dietary and optional dish filters work together. Reset restores all supported offers. |
| P04 | Find combinations | Show quantities, qualifying products and item prices. Include allowed repeats. Require at least one main dish. |
| P05 | Understand the bill | Show subtotal, eligible value, discount, mandatory fees and final amount or a clear reason it is unknown. |
| P06 | Trust the result | Keep verified totals, estimates and incomplete offers separate. Recheck when the context changes. |
| P07 | Finish in the provider app | Open the correct outlet when a verified destination exists. Preserve the existing cart. Explain any remaining steps. |
| P08 | Recover safely | Expiry, missing access, outages, no matches and revoked consent have distinct recovery actions. |

### Later, if access permits

A user can opt in to reordering shortcuts. Past meals influence which outlets to look at first. Saved preferences, price alerts, combined provider sorting and prefilling a cart require separate decisions. An account connection does not imply consent to import personal history.

> Out of scope | No in-app payment, automatic order placement, silent changes to a live cart, mailbox access by default or claims about every offer in a city.

## 03 From sign-in to checkout

The first useful result should appear without a required text search. A diner who already knows what they want can pin a dish and compare combinations containing it.

### Screen contract

| Screen | Primary action | What the user sees |
| --- | --- | --- |
| 01 · Connections | Choose a provider | Available, connected, reconnect or unavailable. Explain what will be read. Keep fixtures in developer tests. |
| 02 · Delivery area | Select an address | Saved labels from that provider. Confirm ambiguous choices. Never assume a matching name means a matching location. |
| 03 · Discover | Find meals | Offer cards with outlet, account context, price status, qualifying dishes and freshness. Partial results show scope. |
| 04 · Filters | Refine the list | Optional dish and dietary filters, sortable final price and separate controls for food total and final spend. |
| 05 · Basket | Compare choices | Show the best qualifying basket and alternatives, the eligible subtotal, discount limit, fees and any required options. |
| 06 · Continue | Open provider | Refresh on selection. Show changes and the target outlet. Let the diner make the final checkout decision. |

### Suggested starting controls

Offer an editable “Meals up to ₹80” preset. Start with food up to ₹210. Make “70% or more” and “cap at least ₹140” optional shortcuts. Include qualifying ₹149 offers and flat discounts in the broad search. A ₹199 minimum is never a global rule.

### Interaction requirements

Make price, item quantities and expiry readable with large text. Use words as well as colour for status. Controls need accessible names, sensible focus order and large tap targets. Keep selected filters when returning from basket detail. Clear account-bound results immediately on a switch.

## 04 What counts as a good deal

The price the diner pays is the main ranking criterion. A higher discount ceiling or a larger food subtotal can make the final bill worse.

### Three decisions the app must explain

| Situation | Decision |
| --- | --- |
| 80% up to ₹160 from ₹149 | A ₹150 main leaves ₹30 before fees. A ₹200 basket leaves ₹40. Prefer the smaller meal when both satisfy the diner and fees are equal. |
| ₹189 main and ₹10 water | An inclusive ₹199 minimum works only if the water counts towards it. With an eligible-items-only minimum that excludes water, the basket fails. |
| 70% up to ₹140 on ₹200 | ₹60 remains before fees. There is ₹20 left for charges on an ₹80 budget. At ₹20.01 in charges, the basket is over budget. |

### Price labels and placement

| Label | Evidence required | Placement |
| --- | --- | --- |
| Verified | Fresh provider quote matches this account, outlet, basket, discount and all charges. | Eligible for the verified budget list. Show check time. |
| Estimate | Terms are known and every mandatory fee has a supported estimate. | Separate estimated results. May be filtered by estimated total. |
| Check in app | Terms, eligibility or charges are incomplete. | Separate offer leads. Never count towards a budget promise. |
| Refresh required | Context changed or an earlier value expired. | Hide the old total. Let the user refresh. |

Within a price group sort by total, then fewer extra items and then a stable outlet and basket key. Respect dietary exclusions before ranking. Never claim an extra item saves money without comparing the same main alone under equivalent conditions.

> Sample result | Rice plate + water · Food ₹199 · Coupon −₹159.20 · Charges ₹24 · Estimated total ₹63.80. Open the restaurant to confirm the offer.

## 05 When the provider returns less

Access and coverage determine what the app can honestly show. An incomplete response is useful if the customer can see what still needs checking.

### Required behavior

| Condition | On-screen response | Action |
| --- | --- | --- |
| Provider has no approved connection | “Connection unavailable.” | Keep its tab informational. Other approved providers can still work. |
| Some outlets timed out | “Checked 4 outlets. More may be available.” | Show the returned subset and permit a later retry. |
| Only a progress message is available | “Check the minimum in the app.” | Keep as an offer lead. Never turn “Add ₹199 more” into a minimum. |
| No eligible basket fits | “No checked meals fit ₹80.” | Offer wider filters. Do not silently relax dietary choices. |
| Recheck changes ₹78 to ₹86 | “Price changed by ₹8. Now ₹6 over budget.” | Show the new bill and offer alternatives before opening the provider. |
| No reliable outlet link | “Find this outlet in the app.” | Show provider, outlet and dish list. Label any general app link accurately. |

### Current feasibility

Swiggy documents a sign-in path and a coupon interface limited to cash-on-delivery-compatible offers. A mobile app may show additional offers. Zomato’s published MCP policy currently excludes third-party apps. Seek a separate approved integration. See the technical references in TRD section 08.

### Do not mix these actions

Opening the provider, opening an outlet, transferring a basket and applying a coupon are different outcomes. Pilot success means opening the correct outlet. Only a provider confirmation can support a stronger claim. No cart transfer is enabled in the pilot.

## 06 How to validate the product

The pilot should measure how often MealMath finds a meal that still fits the budget when the diner reaches checkout. These are proposed test gates, not measured performance.

### Milestones

| Stage | Required evidence | What may be shown |
| --- | --- | --- |
| M0 · Simulation | Both sample accounts, expiry, repeated products and fee edge cases pass. | Clearly labelled examples. |
| M1 · Discovery | Approved sign-in works. A real search returns account-scoped offers and coverage. | Live offer leads for the approved provider. |
| M2 · Price pilot | At least one real basket can be reproduced. Complete the matched checks below. | Only the price states supported by the evidence. |
| M3 · Expansion | Independent permission, technical tests and coverage report for a second provider. | Its own results. Combined sorting needs explicit scope. |

### Trial design

Run 30 matched checkout checks per enabled provider across at least two consenting accounts and five outlets. Include below-minimum, equal-minimum and above-minimum baskets, repeated dishes and unknown charges. Check both accounts on the same device, then one account on two devices. Match address, meal, time and payment as closely as possible. No purchase is required.

### Proposed release gates

- Zero cross-account results, unauthorized cart writes or verified under-budget claims that fail a matched check. Investigate any failure before release.
- At least 90% of matched verified totals within ₹1 of checkout and at least 95% correct outlet opens in tested handoffs. Report counts and untestable cases separately.
- Report eligible offers seen in the integration divided by those observed in the same mobile context. Keep unknown or unavailable quotes visible in the coverage report.

> Decision rule | If a provider cannot supply enough evidence for an exact price, release discovery only for that connection. A zero denominator is “untested”, never a pass.

## P09 · Optional scan experiment

A user can scan one visible offer and matching menu without entering the text. Show what was recognized, allow the user to discard it and require confirmation before comparing. A second menu needs a separate action and confirmation of the same outlet and account. Display conditional food costs separately. Never infer delivery cost, coupon validity or verified account ownership from an image. [Pilot and acceptance checks](Offer-scan.md).

## Visible offer comparison pilot

For one outlet, let the diner scan up to four supported offers and select a dish to keep. Flag a rules fallback when the local model is enabled, permit a review before pricing and show the best individual offer for each qualifying basket. Show the cheaper plain dish when relevant. Keep missing charges and eligibility visible. The [two-offer poha case](Hybrid.md) must rank the ₹200 basket at ₹40 before fees ahead of the ₹199 basket at ₹59.70. Neither result qualifies as a verified budget match.

## B15 · Phone acceptance

Open directly to the scan action and Saved. Show no preset budget, example meal, provider configuration, image picker or fictional account. Nearby appears only with a configured address-based service. An offline scan uses the original app's selected address. GPS cannot establish eligibility.

After consent, end capture, show progress or a specific recovery message and allow cancellation. A confirmed combination can be saved, reopened after relaunch and removed. Treat the price as historical. A full ordering link supplied through Android sharing is optional. Never substitute a homepage or imply the provider has added a coupon. Test the paired poha fixture in developer tooling only. A rejected or cancelled model result can never become a verified quote.
