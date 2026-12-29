# Provider access review

29 December 2026 · B07 · Public documentation only

The local [Swiggy pilot](Swiggy-pilot.md) is implemented and disabled by default. No approved production connection has been confirmed. Public documentation describes possible integration paths. It does not establish access for this app. Keep production features disabled until the provider confirms scope and the behavior is tested.

| Capability | Swiggy | Zomato |
| --- | --- | --- |
| Sign-in | [Authentication](https://mcp.swiggy.com/builders/docs/start/authenticate/) documents OAuth 2.1 with PKCE and client allowlisting. MealMath has no configured client. | The [official disclaimer](https://github.com/Zomato/mcp-server-manifest#disclaimer) excludes third-party apps built on the public MCP. Request an approved path separately. |
| Personalized offers | [Food coupons](https://mcp.swiggy.com/builders/docs/reference/food/fetch_food_coupons/) require outlet and address context. The documented recommendations are limited to COD-compatible offers. Visibility and redeemability can differ. | Unknown for an independent app. Require explicit evidence of account, address, payment and outlet scope. |
| Combination search | Confirm permission to enumerate menus and model hypothetical baskets locally. [Production terms](https://mcp.swiggy.com/builders/access/) restrict competitive benchmarking and require clear attribution. Separate tabs alone do not grant rights. | Confirm permitted use of menus, prices and comparisons under a partner agreement. |
| Exact cost | Availability of a read-only hypothetical quote for the chosen basket is unresolved. Do not create carts for search. An eligible coupon alone cannot prove a payable price. | Exact fee coverage and a read-only quote are unresolved. |
| Handoff | Need validated outlet links, expiry and platform fallback behavior. No cart prefill assumed. | Same questions must be resolved independently. |

## Evidence to request

Use the [Swiggy production application](https://mcp.swiggy.com/builders/access/) and the integration guidance in [Zomato's repository](https://github.com/Zomato/mcp-server-manifest). No requests have been submitted.

1. Describe the exact consumer flow including separate provider views, attribution and the intended in-app redirect. Confirm whether multi-provider display is permitted.
2. Ask which offers, payment methods and channels are covered and how the API represents exclusions, fees, cart state, limits and expiry. Ask for permitted throughput and retention rules.
3. Request a read-only test of two authorized accounts on the same synthetic meal. Record timestamps and redacted evidence of how an item or fee change invalidates a result.
4. Ask which official links open the right outlet, how a total can be rechecked, and what proves a coupon is applied. Keep unconfirmed operations off.

A provider login authorized in another client is scoped to that client. MealMath must never collect passwords or OTPs, reuse browser sessions, or publish tokens, private addresses or order histories.
