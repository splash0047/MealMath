# MealMath mobile design review

29 December 2026 · First implementation on feature/ui-redesign

I reviewed the published preview for [AI Food Assistant App by SM Rubel](https://dribbble.com/shots/28016549-AI-Food-Assistant-App-Healthy-Eating-Nutrition-Tracking). The peach and cream backgrounds, large food photography, dark navigation and white detail sheet make the sequence easy to follow. The nutrition product and MealMath answer different questions. A diner here needs to see how much to pay and what the estimate excludes.

## Suggested first screen

Lead with the area and spending limit. Use a compact headline such as “What fits ₹80 today?” Keep Scan offer visible next to the optional dish search. Put a short row of filters below it. Give the cards space for a price, restaurant, provider, basket contents and verification status. A large photo can work on the first recommendation. Use shorter rows for alternatives so the next price is visible without scrolling.

## Adapting the detail sheet

| Reference element | MealMath treatment |
| --- | --- |
| Warm gradient and orange headline | Use a light cream surface, one warm accent and high-contrast dark text. Reserve green for confirmed budget matches. |
| Diet chips | Use provider, veg, total budget and food subtotal controls. Keep coupon thresholds optional. |
| Nutrition summary | Show food subtotal, best qualifying coupon, fees and amount due. Keep unknowns visible. |
| Advice card | Explain the next cheapest useful choice, e.g. “Idli costs ₹1 more than dosa but lowers the food bill by ₹19.70.” |
| Primary action | Use “Review combinations” before approval. Offer an original-app link only after the user reviews the result. |
| Floating dock | Keep Explore, Saved and Account reachable without covering a coupon row or confirmation button. |

For the two-offer poha test, the price should read **₹40 before fees** as one unit. A user should see the ₹200 subtotal, ₹160 discount and **check eligibility** label without opening another screen. Avoid a green “within budget” badge until the provider verifies all charges.

## Before merging design work

Use original or owned visuals. Test 320, 390 and 430 px screens, large text, dark-on-light contrast, keyboard navigation, denial, stale scans, missing fees and saved meals. Measure whether a new user can identify the better basket and name what remains unknown without instructions. The first build adds Peach & pistachio, a four-action dock, a featured dish and a sample scan. The original three palettes are still selectable. Use the ticket icon for provider access.
