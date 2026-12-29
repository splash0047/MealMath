# Swiggy read-only web pilot

**v0.2 · 29 December 2026**

The local web app has a Swiggy connection flow. Live mode defaults to off. Browser tests use a synthetic upstream. Neither a production integration nor parity with the provider's mobile checkout has been verified.

## Run the demo

Use Node 24, install with `npm ci` and start `npm run pilot`. Open [the local app](http://localhost:43127), select **Check my offers**, then **Try the poha example**. To test the entire connection flow with no account and no requests to a real provider, build the web export and run `npm run test:pilot` with Playwright Chromium installed.

## Enable an authorized pilot

Use a registered Swiggy client with the exact callback `http://localhost:43127/api/callback` and confirm the price units used by the integration. The [authentication guide](https://mcp.swiggy.com/builders/docs/start/authenticate/) covers client registration and callback requirements. The [delegated flow](https://mcp.swiggy.com/builders/docs/start/enterprise/delegated-auth/) covers per-user consent. Supply the following to the Node process only.

| Variable | Meaning |
| --- | --- |
| SWIGGY_ENABLED | Set to true only for an authorized test. |
| SWIGGY_CLIENT_ID | Registered client identifier. No password, OTP, browser session or user token belongs here. |
| SWIGGY_PRICE_UNIT | Set to INR or PAISE after confirming menu and cart units. Mixed or ambiguous units require a new adapter. |

The server reads the process environment. A file named .env is not loaded by the server. For a local configuration file, use `node --env-file=.env server/index.mjs` after `npm run build:web`. Never use an EXPO_PUBLIC variable for provider configuration or credentials.

1. Open the site using **localhost**. Select **Check my offers → Connect Swiggy**. Swiggy handles authentication and redirects to the pilot. Session state stays in server memory for at most 30 minutes or the earlier token expiry. Closing the page does not disconnect the session. Use **Disconnect Swiggy** to clear the local session and request revocation.
2. Select the intended saved address. The server returns only a category, ordinal and random lookup key. If you cannot distinguish duplicate labels, do not guess.
3. Leave the dish field empty to check nearby restaurants, or type a dish such as poha. Use the demo filter panel to set the food limit and vegetarian preference. These two settings apply to provider reads. Delivered-budget filtering stays separate because hypothetical totals lack mandatory charges.
4. Inspect possible combinations. Tap **Check my existing cart** only if you want to compare the selected outlet with an already populated cart. A mismatch with the listing, amount, outlet, item, address, availability or expected response format hides the total. No basket is built for you.
5. A provider-issued link is offered only if its HTTPS host, path and outlet ID validate. Otherwise open the Swiggy homepage and confirm the outlet, items, coupon and final charges in Swiggy.

## What the pilot calls

Only the six named reads below can be invoked, even if the server advertises writes. The browser cannot forward arbitrary tool names or arguments. The provider connection opens only on demand through the Node server.

| Action | Read | Bound |
| --- | --- | --- |
| Address choice | get_addresses | Up to five pages, ten addresses each |
| Browse | search_restaurants | One page of open candidates |
| Dish search instead of browse | search_menu | One page |
| Menu | get_restaurant_menu | Up to three outlets, first five categories each |
| Discount | fetch_food_coupons | Once per shortlisted outlet, COD-compatible coverage |
| Existing cart | get_food_cart | Only after an explicit check |

Nearby discovery recognizes a limited set of common mains, inspects up to six per outlet and marks coverage partial. Each candidate can include up to three simple items. The pilot assumes no repeats unless a future provider contract supplies quantity limits. The offline demo separately exercises repeat quantities. Missing variant evidence makes an item ineligible for automatic combination search. No payment offers or coupon stacking are modeled.

## Price evidence

- A listing is a menu price. A generic progress message cannot establish an offer minimum. The scan suppresses repeated coupon signatures, ignores unbound cart hints and requires recognizable terms. An independent outlet banner can still supply a conditional calculation.
- A conditional subtotal assumes the selected items qualify. It excludes mandatory charges. No such subtotal enters a delivered-budget list.
- An existing-cart total requires a matching basket, an available cart, a positive applied discount and arithmetic that reconciles with the provider's bill. The pilot deliberately supports only simple lines with pre-discount item totals and explicit stock evidence. A matched existing cart is distinct from a verified future checkout. Changes to membership, device, payment method or time can affect the latter.
- Results expire after two minutes or earlier session expiry. On account, location or query changes the UI clears earlier results. The server rejects stale or wrong-session handles. A provider refusal triggers reconnect or a cooldown. Failed reads never substitute sample data.
- The generalized quote verifier in src/providers/evidence.ts is tested against synthetic fully bound bills. The pilot does not fabricate a verified hypothetical quote from the smaller current-cart response.

## Release limits

This server binds to loopback and uses a local HttpOnly cookie. It is a development pilot only. Do not expose it to the internet. Public release requires provider review of the complete use case, HTTPS, production session management, approved credential storage, retention and revocation procedures, explicit scope for handoffs, physical device checks and an independently validated price-accuracy pilot. See [access questions](Provider-access.md). The Zomato module accepts normalized test records only. No Zomato network route exists.
