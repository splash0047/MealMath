# Offer scan pilot

29 December 2026 · Experimental · Use synthetic screens for development

A diner who can already see a deal can compare the visible combinations without typing prices. This flow cannot enumerate hidden offers, check which account owns the offer, confirm menu variants, read fees or apply a coupon. An image could be old or edited. Always recheck the original checkout.

## Try the web build

1. Use Node 24. Run `npm ci`, then `npm run demo`. Open `dist/MealMath-Demo.html` in a browser, or run `npm run serve` and open its localhost address. The portable file includes the OCR model. The normal Metro development server skips this export step.
2. Tap **Scan offer → Try a poha scan → Confirm and compare**. The demo renders an image, runs Tesseract locally and parses the result. At 70% off capped at ₹100 above ₹99, ₹120 poha leaves ₹36 before fees. Adding ₹40 of vada pav leaves ₹60. The larger discount costs ₹24 more.
3. To test your own permitted content, choose a tightly cropped PNG, JPEG or WebP. Supported desktop browsers also show **Share one tab or window**. Put the test offer in view first. The browser asks for a surface. The client stops all tracks after copying the first frame, on rejection or on timeout. It rejects monitors and unknown surfaces. No audio request. Use a screenshot if tab sharing is unavailable.
4. If only the banner is present, confirm the cart target or add a separate menu image for the same account, outlet, time and location. Tap the item to keep in every basket. Verify all recognized values before continuing. A single item can appear once. The preview shows up to four qualifying combinations of up to three distinct items. Home links open the original provider without sending scan data.
5. Clear the scan or close the panel. The app drops its result after two minutes of active time, subject to OS timer suspension. This timer limits retention, it cannot certify freshness. The original screenshot remains in the user's photo library.

## Test card

Render these lines in large, high contrast text on a blank local page. The first line works alone. The other lines can be a separate crop.

```text
80% OFF UP TO RS 160 ABOVE RS 199
Poha Rs 120
Idli Rs 80
Dosa Rs 79
```

Expect ₹40 before fees for poha and idli. A ₹199 combination is withheld because “above” at the boundary is unresolved. A provider may calculate eligibility or rounding differently.

## Standalone Android pilot

The [offline APK](../pilot-android/README.md) packages this web export and its local OCR worker with the Android projection service. No Metro server is required. Its two manifest permissions are limited to foreground service and media projection. Use the included synthetic sample to test a single-app grant, cancellation and teardown on a physical device. The following instructions describe the separate Expo build.

## Native Android development

Use an Android SDK, JDK and physical Android 14+ device that offers single-app sharing. Run `npm ci`, then `npx expo run:android --device`. The local module is absent in Expo Go. Only debug builds contain the foreground service, projection permissions and bundled ML Kit dependency. The release stub reports unsupported. No iOS native capture code is shipped.

1. Open the synthetic test card in a separate app. Return to MealMath. Tap **Scan offer → Share one app**. Select the test app in the system picker. **Cancel if single-app sharing is missing**. Android may offer the entire display. The native prototype cannot independently verify which scope the user chose. Use synthetic screens on a test device only.
2. Check the sharing indicator stops promptly and return to MealMath. No overlay, background navigation or automated scrolling is used. The service releases projection before recognition. An unreadable first frame can fail. Retry only with a new explicit grant. Respect blank or protected surfaces.
3. Test refusal, immediate stop, rotation, slow first frame, lock, activity recreation, repeated scans and closing the sheet. Check no result crosses sessions, no remaining projection, no scan file and no sensitive logs. Inspect release manifest and traffic separately. Do not distribute the debug build to diners.

## What the scanner accepts

Up to four complete English offers from the same outlet. Each needs a minimum and either a flat amount or a percentage with a cap. Use ₹, Rs or INR. Item lines should have one English dish name and one whole-rupee price. Complex terms, modifiers, multilingual text, crossed-out prices, multi-column layouts and overlapping offers can fail. Up to ten item rows are accepted. The scan may omit other rows. Suspect currency substitutions require review. Personal-data keywords are a last check and can miss details. Exclude login, account, address, payment and notification screens before capture.

No scanner endpoint, provider session, receipt store or analytics pipeline receives the frame. The web worker runs packaged WASM and traineddata in memory. Android uses bundled Latin recognition and passes a filtered subset of lines to the parser. Default builds use rules. The optional [local web pilot](Hybrid.md) and the [ARM64 Android 0.3 pilot](../pilot-android/README.md) forward filtered phrases to local Qwen. The Android pilot uses JNI without a server. The UI does not join this evidence to saved meals or verified quotes. OCR is imperfect, and user confirmation cannot supply provider verification.

## Evidence and next decision

`npm test` covers parsing and pricing. After `npm run demo`, `npm run test:scan` uses Chromium with real OCR, synthetic images, a simulated browser chooser and real canvas media tracks. It checks two images, tab and window selection, full-monitor rejection, refusal, release and the local server's content security policy. These checks do not validate a real picker, Android binary, real phone or any provider.

Next, build the debug target and measure exact extraction of the rate, cap, minimum, comparator and prices on synthetic layouts with realistic font sizes, banners, dark mode and cropped text. Count rejection separately from wrong accepted values. Stop if a capture survives cancellation or if sensitive information reaches logs or persistence. Keep provider-specific rollout off until access terms, store requirements, device privacy and actual accuracy are reviewed.

## Platform references

- [Android MediaProjection](https://developer.android.com/media/grow/media-projection) and [on-device text recognition](https://developers.google.com/ml-kit/vision/text-recognition/v2/android)
- [Browser display capture](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getDisplayMedia) and [Google Play secure window policy](https://support.google.com/googleplay/android-developer/answer/16559646)
- [Swiggy builder scope](https://mcp.swiggy.com/builders/access/) and [Zomato MCP disclaimer](https://github.com/Zomato/mcp-server-manifest#disclaimer) apply to their integrations. Neither page grants permission for commercial screen extraction. Seek a specific provider decision before using this on their content.

## Android verification checkpoint, 29 December 2026

- The standalone package compiled with the Android SDK and Kotlin compiler using `bash pilot-android/build.sh`. APK v3 signature verification and zip alignment passed. The package declares only foreground service and media projection permissions. Extracting its HTML produced a byte-for-byte match with the tested standalone web export.
- `node tests/android-pilot.mjs` passed twice, including cancellation, denial, stale response rejection and the ₹40 sample result. This exercises a simulated Android handoff. No device was listed by `adb devices`. The Android chooser, single-app scope, live frame, WebView behavior and teardown on device are unverified.
- The optional real-tab smoke test could not run. The lightweight Chromium runtime returned NotSupportedError for display capture. Full Chrome for Testing could not launch because the environment denied a local socket. The simulated browser picker tests passed.
- The separate Expo check `gradle :meal-scan:compileDebugKotlin` stopped before module compilation. The Android SDK manager requested license acceptance to install Build Tools 36.0.0 and Platform 37.0. Repeat in a configured developer SDK. This check is independent of the signed offline pilot built with Build Tools 37.0.0.
