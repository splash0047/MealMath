# MealMath

**Android redesign preview** · [Install and test the offline hybrid pilot](pilot-android/README.md). Select **Scan offer → Compare two poha offers**. The pilot bundles Qwen for ARM64 Android 14+ and labels rules fallback. Explore uses fictional restaurants. The ticket icon opens provider access.

Which meal can you get delivered for ₹80? MealMath finds combinations that qualify for an offer, adds the charges and sorts them by what you would pay.

**v0.2 includes a read-only Swiggy web pilot and a separate interactive demo.** Live access is off by default. The demo uses fictional accounts, restaurants and prices. No feature adds items to a provider cart, applies coupons or orders food.

**[Compare two poha offers with local Qwen](docs/Hybrid.md)**. After installing the model and llama-server, run `npm run hybrid` and choose **Scan offer → Compare two poha offers → Confirm and compare**. The synthetic ₹200 poha and idli basket beats the ₹199 poha and dosa basket by ₹19.70 before fees. The [mobile design review](docs/Design-review.md) describes the branch UI.

Try **Scan offer → Try a poha scan → Confirm and compare** in the exported demo. The [scanner](docs/Offer-scan.md) reads a screenshot locally. Supported desktop browsers also offer a single tab or window frame. The [standalone Android pilot](pilot-android/README.md) ships the exported UI with a native one-frame sharing service. Phone testing is pending. The normal Expo release keeps capture disabled. Screen readings are unverified.

Try **Offers (ticket icon) → Try the poha example**. A ₹120 poha could cost ₹36 before fees. Adding a ₹40 side reaches the coupon cap but increases the conditional food cost to ₹60. Both results stay outside the budget list because eligibility and fees are unconfirmed.

Run `npm run pilot` after installing dependencies for the [local server and configuration guide](docs/Swiggy-pilot.md). Authorized users can choose a saved area, browse nearby outlets or look up a dish, and request an existing-cart check. The app uses a restricted list of six Swiggy reads. Zomato has an offline contract test only. Live sign-in has been exercised with a mock provider.

[Earlier UI comparison with the original three palettes](docs/preview.jpg)

## Try the ₹199 example

1. Keep **Baner**, **Swiggy** and **Account A** selected. Open **Rajma rice + Water**. The app found the ₹10 side that brings ₹189 of food up to the inclusive ₹199 minimum.
2. Compare the ₹63.80 estimate with **Rajma rice + Papad** at ₹68. The second basket reaches the full ₹160 discount but costs ₹4.20 more.
3. Switch to **Account B**. The original ₹199 basket now costs ₹103.70. The discount fell by ₹19.90 and delivery rose by ₹20.
4. Try **Zomato**, change the area, tap the budget or filter by vegetarian items, food subtotal, discount rate and cap. Meals with unknown fees appear under **Check in app**. The default search evaluates seven sample outlets per provider.
5. Tap the palette icon to switch themes. The heart saves a specific combination for this account, area and provider until you reload.

| Simulated bill | Food | Discount | Fees and tax | Estimate |
| --- | ---: | ---: | ---: | ---: |
| A · 80% up to ₹160 | ₹199 | ₹159.20 | ₹24 | **₹63.80** |
| A · 80% with papad | ₹204 | ₹160 | ₹24 | **₹68** |
| B · 70% up to ₹140 | ₹199 | ₹139.30 | ₹44 | **₹103.70** |

## Run locally

Use Node.js 24 and npm. The demo needs no API keys or database.

~~~sh
npm ci
npm run web
~~~

For mobile development run `npm start` and choose a compatible Expo target. For a downloadable single file run `npm run demo` and open `dist/MealMath-Demo.html`. This file embeds its fonts, illustration, generated dish photos and code. Only the optional provider links need internet access.

## Verify

~~~sh
npm run typecheck
npm test
npm run demo
npx playwright-core install chromium
npm run test:ui
npm run test:pilot
npm run test:scan
~~~

If Chromium is already available, set `CHROMIUM_PATH` to the executable and skip the browser download. The browser test disables network access for the single-file demo. It covers account isolation, fee changes, filters, receipts and eight viewport widths. Use `npx expo export --platform android` and `npx expo export --platform ios` to check bundles. A bundle export does not establish device compatibility.

## How it works

- [Pricing](src/pricing/engine.ts) uses integer paise and basis points. It considers up to three units per basket, respects quantity limits and requires a main. It distinguishes inclusive and strict thresholds and separates offer eligibility from the food subtotal.
- [Discovery](src/pricing/menu.ts) supplies account-specific examples. The demo inputs are local. A separate [pilot reader](server/discovery.mjs) handles authorized web sessions. Results are grouped by budget and missing charges, then sorted by price or delivery time. The per-outlet search limit is 40 eligible menu entries. The fixture menus fit inside that bound.
- [App](App.tsx) uses Expo, React Native and TypeScript. The [component layer](src/components/ui.tsx) follows the [shadcn/ui](https://ui.shadcn.com/docs) approach of owning the source. [RN Primitives](https://rnprimitives.com/) supplies the switch with Radix on web. [Lucide](https://lucide.dev/guide/packages/lucide-react-native) supplies icons. We use native views and controls throughout.
- [Theme tokens](src/theme.ts) give all four palettes the same content and layout. Peach & pistachio is the default on the redesign branch. Mint & lime keeps the budget bright against dark green while leaving orange and red for the provider markers. Text contrast tests cover nine pairs per palette. The dish photos are AI-generated illustrations.

## Project handoff

Start with [project memory](PROJECT_MEMORY.md) and [working instructions](AGENTS.md). The [PRD](docs/PRD.md), [TRD](docs/TRD.md) and [architecture](docs/Architecture.md) describe the intended product. See [implementation status](docs/Backlog.md), [access checks](docs/Provider-access.md), [decisions](docs/Decisions.md), [agent roles](docs/Agent-Playbook.md) and [validation](docs/Validation.md).

The next milestone is a controlled, authorized Swiggy account test to validate price units, option flags, coupon coverage and exact bill matches. The offline HTML and native builds do not contain the server or its credentials.
