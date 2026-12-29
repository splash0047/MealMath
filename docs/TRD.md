# MealMath | Technical requirements

Revision 1.2 · 30 December 2026 · Target architecture and test builds

## 01 Architecture and ownership

Build a mobile client and one modular backend. Keep offer evaluation independent of network calls, the UI framework and any language model. See the three diagrams in Architecture.md.

### Proposed technology choices

| Area | Choice | Why it fits |
| --- | --- | --- |
| Mobile | Expo and React Native with TypeScript | Local controls, RN Primitives, Lucide and React Native Web support both app and preview. Sign-in remains a future capability. |
| API | Node.js with TypeScript and Express | Single service with separate modules for identity, provider reads, pricing and handoff. |
| Pricing | Pure TypeScript package | Deterministic paise arithmetic, reproducible test vectors and no network dependency. |
| Storage | PostgreSQL and a secret vault | Store consent and preferences separately from provider credentials. |
| Fresh data | Request memory first | Keep session results short-lived. Consider Redis only with permission and a measured need. |
| Delivery | CI on GitHub and a managed runtime | Run tests with fixtures. Hosting and deployment remain open. |

### Module boundaries

The mobile app owns intent and rendering. The API establishes identity and supplies opaque result handles. Adapters translate only authorized responses. The optimizer enumerates baskets. A quote validator determines price status. The handoff module returns a validated destination and instructions.

### Suggested repository layout

~~~text
apps/mobile          screens, accessibility, navigation
apps/api             sessions, provider reads, handoff
packages/contracts   request schemas and provider types
packages/pricing     rules, combinations, evidence states
tests/fixtures       synthetic payloads and expected totals
docs                 requirements, diagrams, decisions, pilot
~~~

> Implementation status | The current client starts at App.tsx, with components and pricing under src. The layout above describes a possible expansion after provider access is established. The optional v0.2 [loopback service](Swiggy-pilot.md) runs independently of the offline demo and uses short-lived memory. No database or persistent token vault is configured. See [provider access](Provider-access.md).

## 02 Account and provider connections

A provider connection belongs to exactly one authenticated MealMath user. Scope all reads to the active connection and delivery context. Never infer access from a ChatGPT integration.

### Sign-in sequence

1. Establish the app session. Start an authorization transaction bound to the app user, requested provider, exact callback, random state and single-use PKCE verifier.
2. Open the provider consent page in the system browser. For Swiggy, use the approved OAuth 2.1 flow with S256. Phone and OTP input stay on the provider page.
3. On the backend, validate state, expiry, callback, provider and single use. Exchange the code once. Keep provider tokens in the vault. Return an opaque app result, never a bearer token in a URL.
4. Resolve the selected provider account and list saved areas. Validate that the chosen address belongs to the connection. Abort late requests when the active context changes.
5. On disconnect, invalidate local access first, cancel requests and purge results. Revoke at the provider where supported. A failed remote revocation must be visible and retried safely.

### Provider capability matrix

| Capability | Swiggy | Zomato |
| --- | --- | --- |
| Login | Registered OAuth callback and approved scope required. | Live adapter disabled pending a separate agreement. |
| Discovery | Search and menu reads through permitted tools. Coupon results are COD-compatible. | Synthetic responses and contract tests only. |
| Quote | Treat as unavailable until a permitted non-mutating quote path is demonstrated. | No quote endpoint assumed. |
| Handoff | Validated destination per outlet. No writes in discovery. | Only enable documented partner destinations. |

> Enforce in code | The Swiggy tools scope can cover more than reads. Explicitly allow only approved read operations. A cart update at another outlet may replace existing items. See references S1–S5.

## 03 Data contracts and isolation

Every response carries an origin and expiry. Provider strings are untrusted display text. A marketing banner alone cannot establish account eligibility, a product restriction or a final price.

### Normalized records

| Record | Required fields and invariants |
| --- | --- |
| SearchContext | Server session, provider, account reference, area reference, membership, payment mode, channel, cart revision and request generation. Capture unknowns explicitly. |
| Outlet | Provider and outlet ID, display name, serviceability, open status, observed time and optional verified destination. Never merge by name. |
| SKU | Stable key including variant and mandatory modifiers, pricePaise, packPaise, active stock, max quantity, dietary tags, allowed flag and main-dish flag. |
| Offer | Offer ID, account eligibility, validity, rule type, rateBps or flatPaise, capPaise, minimumPaise, comparator, minimum basis, eligible SKU set and payment restrictions. |
| Basket | Outlet, canonical sorted SKU and quantity tuples, rule ID, menu revision, subtotal, eligible base, proposed discount and context binding. |
| Quote | Exact basket and context, applied status, discount, charge lines, explicit rounding, amount due, checkedAt, expiresAt and source evidence. |
| Coverage | Outlets checked, pages read, incomplete reasons, provider capability flags, last refresh and whether more pages exist. |

### Freshness and concurrency

Use a new generation for each refresh. A response from any earlier generation is dropped even if it arrives last. Reject a different account, outlet, payment, membership, channel, menu or cart revision. Treat an unavailable context component needed to prove eligibility as unknown.

Expire the feed at the earlier of provider expiry or 120 seconds after observation, a proposed local ceiling. Recheck on return from the background and before a handoff. Without reliable timing or binding, downgrade to an offer lead. Never extend freshness by reading a cached copy.

## 04 Combination search and discount rules

Generate combinations locally for one outlet and one offer at a time. Changing the order of the same items cannot change the result. Quantity, variant and modifier changes can.

### Search procedure

1. Remove closed outlets, unavailable products and unresolved mandatory choices. Enforce diet and any pinned dish first. Normalize integer paise and fail closed on ambiguous units.
2. Start with up to 40 eligible simple SKUs and one to three units, including allowed repeats. Select deterministically and flag truncation. Never use a drink alone as a meal.
3. Enumerate nondecreasing SKU indices. Prune a branch when its food total exceeds the requested limit. Evaluate every nonempty basket containing the required main.
4. Calculate the threshold and discount on their respective bases. Do not stack coupons. Keep a no-coupon baseline for the same main when available.
5. Retain the best candidates per main and price state. Recheck a bounded shortlist only when permitted. Re-sort after a quote changes. Expose incomplete coverage.

### Integer arithmetic

~~~text
S = sum of selected food prices times quantity
E = sum of food value eligible for this offer
B = S or E, according to the provider minimum rule
eligible = B >= minimum or B > minimum, as specified
percent = floor(E * rateBps / 10000)
discount = min(E, cap, percent) or min(E, flat)
payable = S - discount + mandatory charges + rounding
~~~

For an ambiguous minimum, withhold the equal-value case. Never treat “add ₹199 more” as an absolute threshold. Use provider rounding where specified. The floor rule is for estimates. Reject unsupported stacked discounts, unconfirmed variants and missing charge lines from verified pricing.

> Complexity bound | With 40 SKUs and unrestricted repeats, there are at most 40 + 820 + 11,480 = 12,340 baskets per offer. Stream candidates into a bounded shortlist. Never issue one provider call per combination.

## 05 Price evidence and handoff

Each result has one price state. An integration can expose an offer without supporting a final bill. Availability of a provider link is independent of price verification.

### Decision table

| Evidence | Output | Required behavior |
| --- | --- | --- |
| Expired or wrong context | STALE | Remove the old result. Request a fresh search. A foreign handle yields no data. |
| Explicit rejection | INELIGIBLE | Suppress the affected offer and basket. Never replace an explicit denial with a local estimate. |
| Incomplete rules or fees | LEAD | Show known terms and missing fields. No final amount or budget match. |
| Known rules and costs | ESTIMATE | Show an approximate total with a timestamp in its own group. |
| Fresh exact provider bill | VERIFIED | Check positive applied discount, binding and arithmetic. Use the provider total and short expiry. |

### Charge handling

Keep platform, tax, delivery, packaging and mandatory extras separate. Treat a waiver as zero only when confirmed. Avoid double counting included tax or modifiers. Store a signed rounding adjustment only when supplied. Check the total to the paise. An unexplained mismatch goes to LEAD.

### Handoff protocol

On selection, resolve a short-lived server-side handle and revalidate the current scope. If the bill changes, show the delta and ask the user to choose again. When no quote is available, provide an explicitly labelled outlet-only action without a price guarantee.

Validate provider identity, HTTPS origin, route and exact outlet binding. Do not accept destinations from the client or follow an arbitrary redirect. If no trustworthy route exists, show outlet and item instructions. Do not report that an app opened until there is reliable evidence.

> Sorting rule | Partition by evidence. Sort by payable amount, then fewer extra units, outlet ID and canonical key. A cheaper estimate stays distinct from a verified quote.

## 06 Backend interface

These are proposed MealMath routes. They do not describe endpoints granted by either delivery platform. All business routes require the current app session.

### Internal API v1

| Method and route | Input and response |
| --- | --- |
| POST /v1/connections | Provider enum. Return a short-lived authorization URL only for an enabled adapter. |
| GET /v1/oauth/callback | One-use state and code bound to the original transaction. Exchange and return a clean app redirect. |
| GET /v1/areas | Owned connection handle. Return scoped address handles and display labels. |
| POST /v1/discover | Area handle, connection, filters and optional dish. Return search handle, checked time, coverage and grouped results. |
| POST /v1/recheck | Owned search and basket handles. Return new evidence, expiry, price delta and an updated handle. Read-only. |
| POST /v1/handoffs | Current result handle. Return validated destination kind and outlet instructions. Never write the cart. |
| DELETE /v1/connections/{id} | Invalidate connection and pending work. A repeat has no additional effect. |

### Example budget request and partial response

~~~json
{"connection":"c_demo","area":"a_demo","maxFoodPaise":21000,
 "maxPayPaise":8000,"diet":"any","maxUnits":3}
~~~

~~~json
{"search":"s_demo","checkedAt":"2026-12-28T12:00:00Z",
 "coverage":{"checked":4,"partial":true},"verified":[],
 "estimates":[],"leads":[{"outlet":"o_demo","total":null,
 "reason":"FEES_UNKNOWN","destination":"OUTLET_ONLY"}]}
~~~

Use 400 for malformed input, 401 for missing app auth, 404 for unavailable or unowned handles, 409 for changed context, 410 for expiry, 429 for throttling and 503 for a disabled provider. Return partial success only with explicit coverage.

## 07 Storage, security and operations

Minimize persisted data. A server-side reference must resolve only for its owner. Never put account-specific search responses into shared caches, analytics payloads or code repositories.

### PostgreSQL plan

| Table | Fields and constraints |
| --- | --- |
| users | id UUID primary key, created_at, deleted_at. Account deletion disables reads before cleanup. |
| provider_links | id, user_id FK, provider, opaque_subject, vault_ref, scope, status, consent_at, revoked_at. Unique active link per user and provider in the pilot. |
| preferences | user_id PK and FK, budget_paise, food_limit_paise, diet, updated_at. Enforce safe nonnegative amounts. |
| consent_events | id, user_id FK, purpose, version, action, recorded_at. Keep the minimum authorized audit trail. |
| pilot_metrics | Day, provider, build, scenario, aggregate counts and error buckets. No customer identifiers or raw baskets. |

### Data lifetime

Keep callback state single-use and short-lived. Store credentials in a secret vault under per-user access controls. Keep offers, item lists, addresses and quotes in request or session memory. If the process restarts, return an expired handle and refresh. No Redis dependency for the initial single-instance pilot.

Keep preferences until reset or account deletion. Define consent retention, allowed analytics, deletion deadlines and any mandatory exceptions with the provider before a live launch. Never log tokens, OTPs, callback URLs, raw addresses, provider bodies or user histories.

### Resilience targets for the pilot

Aim for p95 under 250 ms per 40-SKU offer search in a documented benchmark. Return the first useful partial response or an actionable status within five seconds. Bound request fan-out, honor Retry-After, stop on authorization errors and add a per-provider off switch. Measure timeouts, coverage, stale drops and mismatches separately.

## 08 Verification and release

Ship capabilities independently. A successful authorization test establishes access to the tested operation only. More advanced actions require their own evidence.

### Engineering checks

| Layer | Evidence required before enabling it |
| --- | --- |
| Rules | Run the synthetic acceptance vectors. Compare small menus against exhaustive enumeration. Test repeated SKUs, excluded sides, cap and threshold boundaries. |
| Session | Reject stale replies, mismatched provider or address, account swaps, revoked access and replayed callbacks. Verify logs are redacted. |
| Mobile | Check screen reader labels, large text, loading and failure states. Test installed and missing provider apps on Android and iOS. |
| Live provider | Establish permission, document scope and reproduce an outlet and bill. Run the pilot protocol. Disable any unsupported capability. |
| Recovery | Rehearse account revocation, upstream failure and rollout rollback. Restore discovery-only mode without preserving a stale price. |

### Implementation references

These public pages were reviewed on 28 December 2026. Recheck them before enabling a production connection. Provider access terms can change.

- [S1 · Swiggy authorization and redirect requirements](https://mcp.swiggy.com/builders/docs/start/authenticate/)
- [S2 · Swiggy coupon coverage and current-cart applicability](https://mcp.swiggy.com/builders/docs/reference/food/fetch_food_coupons/)
- [S3 · Swiggy cart update behavior and replacement risk](https://mcp.swiggy.com/builders/docs/reference/food/update_food_cart/)
- [S4 · Swiggy access and restrictions on benchmarking](https://mcp.swiggy.com/builders/access/)
- [S5 · Zomato MCP disclaimer and integration discussions](https://github.com/Zomato/mcp-server-manifest#disclaimer)
- [S6 · RFC 8252 on native app authorization](https://datatracker.ietf.org/doc/html/rfc8252)
- [S7 · RFC 9700 on OAuth security practices](https://datatracker.ietf.org/doc/html/rfc9700)

> First deployment decision | Until a provider grants the intended use and exposes the required data, keep that connection in simulation or discovery-only mode. A separate agreement is needed for Zomato. Confirm cross-provider display rights before comparison.

## 09 Local scan boundary

The [scanner](Offer-scan.md) uses a local OCR worker on web or a debug-only projection service on Android. Each grant delivers at most one image for recognition. Release media before recognition, bound the job, close on cancellation and discard stale results. The parser delegates to the existing headline and basket functions. Preserve null total and budget fields. Never join scanner state to provider records. Browser CSP permits a blob worker and WASM for this purpose. Native release builds have a disabled stub.

## B13 · Local model experiment

Use [the hybrid launcher](Hybrid.md) for an opt-in loopback service. Only a constrained offer phrase of up to 150 characters can enter inference. Validate the numeric roles and derive threshold semantics independently. Reject unsupported terms and preserve a rules fallback for simple banners. Limit the scan to ten rows and three units per basket. The optimizer must match exhaustive enumeration within the configured bounds. Reproduce the synthetic OCR and real inference path with the browser test described in the guide. Keep all provider connections off in this mode.

## B14 · Android preview

Target ARM64 Android 14+ in the standalone pilot. Bundle the original GGUF as a stored APK entry, verify it during packaging and preserve alignment at signing. Bind the local WebView document to an offer-only interface. Run one native prediction per phrase off the UI thread. Cancel stale work, enforce the 75-second client timeout and validate every field before pricing. See the [build and host integration checks](../pilot-android/README.md). The normal Expo release remains independent.

## B15 · Phone handoff

The standalone Android service samples for a detailed frame, stops projection and queues one JPEG until the host resumes. The display deadline is 12 seconds. Clear queued pixels after 60 seconds and expire web requests after 90 seconds. Use 64 KiB ASCII chunks and a random request key. Discard late replies. Restrict USB diagnostics to fixed stages. Use a dedicated local storage key for up to 30 explicit bookmarks. Validate ordering URLs at receipt, reload and dispatch. Disallow arbitrary navigation. The web pilot may use opt-in public client registration only with authorized scope and a confirmed currency unit. See [Android checks](../pilot-android/README.md) and [web setup](Swiggy-pilot.md).
