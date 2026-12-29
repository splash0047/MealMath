# Android scan pilot

This is a standalone, internal Android 14+ APK. It hosts the same exported MealMath UI and bundled Tesseract engine in a local WebView. It compiles the Kotlin projection service shared with the Expo debug module. Expo's own debug path uses ML Kit. The regular Expo release stub stays disabled. The test APK requires no development server or account login. It is signed with a local test key and has a distinct application ID, app.mealmath.scan.

## First device test

1. Open [MealMath-Poha.html](MealMath-Poha.html) as a local file in a browser. Keep the sample visible in that browser. Use a test screen without any account details or private tabs.
2. Launch MealMath Scan. No sharing session should be active. Choose **Scan offer → Share one app**. First cancel Android's picker and confirm the app clears the pending job.
3. Repeat and choose just the app displaying the sample. If Android only offers full-screen sharing, cancel. This pilot cannot verify which scope the system picker returned. Never share payments, sign-in, private messages or protected screens.
4. Check that the system sharing indicator stops. Return to MealMath manually. A single capture can fail if the first frame is black, loading or has browser labels mixed in. Reopen with a fresh grant or select a cropped screenshot instead. The original image remains on your phone.
5. Expected output is 80% off, capped at ₹160 above ₹199. Select Poha and check **Confirm and compare**. Poha plus Idli is ₹200 before discount, leaving ₹40 before fees. Poha plus Dosa is ₹199 and must stay unconfirmed. If any number is misread, clear the scan.
6. Confirm that closing the panel clears the result. Also test locking the screen, rotation, quick cancellation, repeating a scan, photo selection and blank screens. Record counts and failure types only. Never retain provider screenshots or personal details in this repo.

## Boundaries

The OS asks before each projection. The service copies one frame, releases the display, projection and reader, then passes the bitmap to the host. The first-frame deadline is five seconds after display creation. A separate limit closes pending requests. The WebView bridge expects a matching random request ID and discards cancelled or late responses. Image recognition uses a local worker. Only the foreground service and projection permissions are declared. No internet, microphone, camera, accessibility, overlay or broad storage permission. Provider home links are user-triggered external intents. No OCR text or cart content is appended.

Use synthetic content only until device testing and provider scope reviews are complete. A visible offer has no proof of account ownership, freshness, location or final charges. This APK is for local testing and must not be distributed as a production build.

## Reproduce from the repository root

Use a Linux shell, Node 24, JDK 21, Android SDK Platform 37.0 in platforms/android-37, Build Tools 37.0.0, Gradle 9.4.1 unpacked, zip and unzip. Set ANDROID_HOME and GRADLE_HOME to the SDK and unpacked Gradle directories. The shell script calls the bundled Kotlin compiler, D8, AAPT2, zipalign and apksigner directly. Keep test signing keys outside the repository.

~~~sh
npm ci
npm run demo
bash pilot-android/build.sh
CHROMIUM_PATH=/path/to/chromium node tests/android-pilot.mjs
~~~

The output is dist/MealMath-Scan-Pilot.apk. The build checks the signature, alignment, permission allowlist and exact embedded HTML. It uses a local test store under ~/.android by default. A different test signing key requires uninstalling an earlier pilot before installation. The browser test uses a rendered sample JPEG and a simulated Android bridge. It cannot establish whether the Android picker, WebView, projection service or external links work on a real device.
