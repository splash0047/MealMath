# Decision log

Revision 1.1 · 29 December 2026

“Confirmed” reflects the product direction. “Proposed” is an engineering choice that can be revised. “External” requires evidence from the provider.

| ID | State | Decision | Reason or revisit trigger |
| --- | --- | --- | --- |
| D01 | Confirmed | Search personalized offers without requiring any menu or offer data entry. | A manual discount calculator would change the product. |
| D02 | Confirmed | Evaluate qualifying items and baskets across Swiggy and Zomato and redirect to the original platform. | Preserve the two-provider product goal even if one connection launches later. |
| D03 | Confirmed | Rank using actual payable amounts where verifiable and include mandatory fees. | Headline percentages alone are misleading. |
| D04 | Confirmed | Use the supplied splash0047/MealMath repository. The owner suggested shadcn/ui. | Keep the app and portable handoff together on main. |
| D05 | Proposed | Node.js and Express, PostgreSQL, vault and optional Redis for the future service. | The Expo client can demonstrate pricing before a service is available. |
| D06 | Proposed | One modular backend with deterministic pricing and separate provider tabs. | Easier to validate and isolate. Reconsider combined ranking after authorization. |
| D07 | Proposed | Pune pilot, adjustable ₹80 budget and ₹210 food limit, optional strong-discount filters. | Defaults are hypotheses. A lower qualifying cart can win. |
| D08 | Proposed | Search up to 40 simple SKUs and three units with a 120-second maximum local lifetime. | Tune from coverage, latency and provider expiry. Always report truncation. |
| D09 | External | Swiggy requires approved scope. Its documented coupon tool is COD-filtered. | Verify exact eligibility, quote and handoff capabilities before rollout. |
| D10 | External | Zomato’s public MCP currently excludes third-party apps. | Revisit with written partner scope or a published change. |
| D11 | Proposed | Use seven development roles and no runtime language model for prices. | Add language assistance only after measuring a user need. |
| D12 | Proposed | Keep app session identity separate from provider identity. | Choose the app authentication service, cloud and retention policy before production. |
| D13 | Implemented | Expo, TypeScript, local native components, RN Primitives and Lucide. Mint & lime is the default of three switchable themes. | The web and native builds share controls and tokens. Test with users before treating the default as final. |
| D14 | Implemented | No provider SDK or live session in the demo. Exact combinations can be saved in memory. | Show the account effect without storing a real identity. [Access review](Provider-access.md) tracks open questions. |

## 29 December 2026 · Pilot

D15. Ship an opt-in loopback web pilot and keep provider tokens off Expo clients. Use a bounded search with optional dish input, account-scoped results and a separate, user-triggered current-cart read. Conditional food amounts must never enter the verified delivered-budget list.

D16. Keep native sign-in and Zomato live access disabled until their individual connection and provider requirements are met. Only a provider-issued, validated outlet URL may bypass the homepage.

## Updating decisions

Append a dated decision with ID, state, evidence and impact. If it supersedes another decision, name the earlier ID. Update PROJECT_MEMORY.md, related tests and affected requirement pages. Do not erase the rationale or copy private correspondence into the repository.

D17. Keep [screen reading](Offer-scan.md) optional. Capture a single frame per grant, perform recognition locally and ask the diner to review it. A user can see personal terms without the app knowing all available offers or the checkout total. Use screenshots first and keep native projection in the Android debug variant until device and permission reviews pass.

D18. Ship an internal offline Android test package using the existing exported interface, its local OCR worker and the same projection service as the Expo debug module. Separate its package name and test signing key from ordinary releases. The pilot has no internet permission. Keep UI alternatives for a later branch after the owner supplies references.

D19. 29 December 2026 · Implemented for local web. Keep small-model extraction optional, validate roles and amounts against visible terms and use deterministic branch and bound for ranking. A test run swapped a minimum and cap, which the validator rejected. Even a valid reading remains conditional. The model stays outside the app bundle. See [hybrid verification](Hybrid.md) and the separate [design review](Design-review.md).

D20. 29 December 2026 · Android preview on feature/ui-redesign. Package the quantized Qwen model and ARM64 runtime in the internal WebView APK for offline testing without account access or a laptop. Keep the GGUF uncompressed and 64-byte aligned through signing. Verify alignment after signing, since a default signer can move the asset. Keep the native library aligned to 16 KiB. Use independent numeric checks and visibly mark fallback. Check latency, cancellation, memory and energy use on real devices before considering wider distribution.

D21. 29 December 2026 · Home redesign. Add Peach & pistachio, a prominent editable budget, a featured basket, a vegetarian shortcut and a compact floating dock. Preserve sample labels and all three previous themes. Keep the redesign on its own branch for testing.

D22. 30 December 2026 · Supersede D21 and the screenshot input in D17. The owner found example meals misleading and reported no reading after Android sharing. Move examples to developer tests. Start at Scan offer, keep explicit bookmarks on the device and present no generic provider links. Use the delivery address selected in the provider or the authorized web session. No GPS prompt in an offline reader. Diagnose capture separately from OCR with a browser lab and fixed USB stages. A simulated frame is insufficient evidence of a device fix.
