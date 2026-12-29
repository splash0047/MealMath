# MealMath

MealMath compares combinations from a restaurant offer you can see. It checks the minimum spend, cap and discount on each basket. Results show **food cost before fees** until the delivery platform verifies the bill.

## Test on a laptop

Use Node 24 and VS Code. In the project folder, run these commands once.

```powershell
npm ci
npx playwright-core install chromium
```

Then choose **Terminal → Run Task** or use the commands below. No APK is required.

| Command | What you can check |
| --- | --- |
| `npm run phone:lab` | A 390 × 844 touch viewport with a clearly marked synthetic share. Choose Scan offer, confirm the reading, save a combination and reload the tab. |
| `npm run phone` | The same viewport with the desktop browser’s actual tab or window picker where supported. Use a non-sensitive test tab. |
| `npm run phone:test` | Rebuild and run the phone lab, layout, persistence, offline OCR, simulated Android bridge and mock Swiggy flow headlessly. |
| `npm run typecheck` and `npm test` | Check TypeScript and run the pricing, parsing, storage, link and server tests. |
| `npm run phone:usb` | Observe fixed scan stage names from an open 0.4 test build using adb. See [Android verification](pilot-android/README.md). |

A browser can simulate a phone layout and the message bridge. Only Android can verify the system chooser, projection, app switching, WebView and hardware performance. Each preview starts with a fresh browser profile. Saved items survive reloads within that profile. The standalone Android test app uses its own device storage. Web exports replace dist, so build the APK after browser checks.

## What is connected

- **[Android 0.4](pilot-android/README.md)** runs offline. Open the correct delivery address and offer in the original app. Choose **Scan offer**, select one app, wait for sharing to stop and return to MealMath. Check the reading before comparing. If needed, capture the matching menu separately. The screen reader cannot search other restaurants or verify fees.
- **[Restaurant links](docs/Offer-scan.md)** require a full ordering URL. On Android, share the link to MealMath before scanning. Confirm that the restaurant matches. No homepage fallback, automatic coupon redemption or cart changes.
- **[Swiggy web pilot](docs/Swiggy-pilot.md)** supports a saved address when enabled and authorized. The web integration has been tested with a mock provider. Zomato account discovery remains unavailable. Neither service is connected to the offline APK.
- **[Hybrid extraction](docs/Hybrid.md)** uses local Qwen with independent checks and a deterministic optimizer. The phone lab uses rules unless running the separate model tests. Its synthetic ₹200 basket costs ₹40 before fees. It does not establish current prices or eligibility.

## Project handoff

Start with [project memory](PROJECT_MEMORY.md) and [working instructions](AGENTS.md). The [PRD](docs/PRD.md), [TRD](docs/TRD.md) and [architecture](docs/Architecture.md) describe the intended product. See [implementation status](docs/Backlog.md), [access checks](docs/Provider-access.md), [decisions](docs/Decisions.md), [agent roles](docs/Agent-Playbook.md) and [validation](docs/Validation.md).
