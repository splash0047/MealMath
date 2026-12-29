# Offer scan

Open the offer at one restaurant. Use **Scan offer** and choose just that app on Android or a single browser tab or window on desktop. Leave the offer visible until sharing stops. Return and check the reading. When prices are missing, use **Scan menu** with the same restaurant, address and account. A new permission is required. Clear mismatches. No screenshot picker or background feed is available.

The scanner supports up to four simple offers, ten distinct priced rows and combinations of up to three distinct items. It can pair a dish with a price immediately below it. It rejects incomplete promotions, sensitive text and certain restricted offers. English recognition can miss currency symbols, names or restrictions. Check every price. Review does not verify eligibility, tax, packaging, delivery or final payment. Scans clear after two minutes from the first successful reading.

## Return to a restaurant

Share one full ordering link to MealMath from Android before scanning. Accepted HTTPS paths include Swiggy city restaurant links with an outlet ID, Swiggy menu links with a numeric ID and Zomato restaurant paths ending in /order. Tracking queries are removed. Homepages, short links and ambiguous destinations are rejected. A link is supplied by the user and is never proof of the restaurant in the frame. Check the match before saving. The app cannot automatically apply a coupon.

Only an explicitly saved combination persists. The last 30 are stored locally with the price before fees, date, terms and optional ordering URL. Recheck before use. Remove entries individually in Saved. Avoid saving personal offers on a shared device. Screen pixels, the full OCR text and credentials are excluded.

See [browser checks](../README.md), [Android diagnostics](../pilot-android/README.md) and [model verification](Hybrid.md).

## Platform references

- [Android MediaProjection](https://developer.android.com/media/grow/media-projection) and [on-device text recognition](https://developers.google.com/ml-kit/vision/text-recognition/v2/android)
- [Browser display capture](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getDisplayMedia) and [Google Play secure window policy](https://support.google.com/googleplay/android-developer/answer/16559646)
- [Swiggy builder scope](https://mcp.swiggy.com/builders/access/) and [Zomato MCP disclaimer](https://github.com/Zomato/mcp-server-manifest#disclaimer) apply to their integrations. Neither page grants permission for commercial screen extraction. Seek a specific provider decision before using this on their content.
