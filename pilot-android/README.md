# MealMath 0.3 · Android hybrid pilot

This is a standalone, internal Android 14+ ARM64 APK. It hosts the same exported MealMath UI and bundled Tesseract engine in a local WebView. It compiles the Kotlin projection service shared with the Expo debug module. Expo's own debug path uses ML Kit. The regular Expo release stub stays disabled. The test APK requires no development server or account login. It is signed with a local test key and has a distinct application ID, app.mealmath.scan.

## Try the two-offer sample first

Install the signed pilot on a 64-bit ARM device. This updates the earlier scan pilot when signed with the same key. The large download includes Qwen2.5 0.5B Instruct Q4_K_M. MealMath reads the weights in place. You can use airplane mode for this test. No separate model install, pairing, screen sharing or sign-in is required.

1. Open MealMath. The home feed is fictional. Tap **Scan offer → Compare two poha offers**.
2. The app reads a generated image locally and processes the offers one after another. Look for **Local AI + checked terms** on both banners. **Rules fallback** means a model result was unavailable or failed validation. Record this separately even if the prices match.
3. Select Poha, check both offers against the sample and tap **Confirm and compare**. Expect Poha + Idli at ₹40 and Poha + Dosa at ₹59.70 before fees. A ₹199 basket does not clear “above ₹199” so the dosa combination uses the second coupon. These are conditional prices.
4. Try cancelling during recognition and during model inference, then rescan. A scan clears two minutes after recognition. Note the device model, Android version, scan time and reading method. Keep screenshots with private details off the issue tracker.

## Optional sharing test

1. Open [MealMath-Poha.html](MealMath-Poha.html) as a local file in a browser. Keep the sample visible in that browser. Use a test screen without any account details or private tabs.
2. Launch MealMath. No sharing session should be active. Choose **Scan offer → Share one app**. First cancel Android's picker and confirm the app clears the pending job.
3. Repeat and choose just the app displaying the sample. If Android only offers full-screen sharing, cancel. This pilot cannot verify which scope the system picker returned. Never share payments, sign-in, private messages or protected screens.
4. Check that the system sharing indicator stops. Return to MealMath manually. A single capture can fail if the first frame is black, loading or has browser labels mixed in. Reopen with a fresh grant or select a cropped screenshot instead. The original image remains on your phone.
5. Expected output is 80% off, capped at ₹160 above ₹199. Select Poha and check **Confirm and compare**. Poha plus Idli is ₹200 before discount, leaving ₹40 before fees. Poha plus Dosa is ₹199 and must stay unconfirmed. If any number is misread, clear the scan.
6. Confirm that closing the panel clears the result. Also test locking the screen, rotation, quick cancellation, repeating a scan, photo selection and blank screens. Record counts and failure types only. Never retain provider screenshots or personal details in this repo.

## Boundaries

The OS asks before each projection. The service copies one frame, releases the display, projection and reader, then passes the bitmap to the host. The first-frame deadline is five seconds after display creation. A separate limit closes pending requests. The WebView bridge expects a matching random request ID and discards cancelled or late responses. Image recognition uses a local worker. A second bridge receives a filtered offer phrase with a fresh request identifier. JNI runs on a worker thread. The TypeScript validator checks every proposed field against the source text before the pricing engine can see it. Only the foreground service and projection permissions are declared. No internet, microphone, camera, accessibility, overlay or broad storage permission. Provider home links are user-triggered external intents. No OCR text or cart content is appended.

Use synthetic content only until device testing and provider scope reviews are complete. A visible offer has no proof of account ownership, freshness, location or final charges. This APK is for local testing and must not be distributed as a production build.

## Reproduce from the repository root

Use a Linux x86-64 shell, Node 24, JDK 21, Android NDK 27.1.12297006, SDK CMake 3.22.1, Android SDK Platform 37.0 in platforms/android-37, Build Tools 37.0.0, Gradle 9.4.1 unpacked, zip and unzip. Set ANDROID_HOME and GRADLE_HOME to the SDK and unpacked Gradle directories. The shell script calls the bundled Kotlin compiler, D8, AAPT2, zipalign and apksigner directly. Keep test signing keys outside the repository.

Follow the [model download instructions](../docs/Hybrid.md) for the pinned GGUF. The APK build checks the file digest. It does not need llama-server. Download the pinned source outside your repository.

~~~sh
work=$(mktemp -d)
curl -fL https://codeload.github.com/ggml-org/llama.cpp/tar.gz/refs/tags/b13793 -o "$work/src.tar.gz"
echo "a16b02bd527890c8cabcf18b97acec5adefc97d629aafc06ce9bdfe55bf23628  $work/src.tar.gz" | sha256sum -c -
tar -xf "$work/src.tar.gz" -C "$work"
export LLAMA_DIR="$work/llama.cpp-b13793"
export NATIVE_BUILD="$work/arm"
npm ci
npm run demo
bash pilot-android/native/build.sh
bash pilot-android/build.sh
CHROMIUM_PATH=/path/to/chromium node tests/android-pilot.mjs
~~~

The output is dist/MealMath-Hybrid.apk. The build checks the signature, native and model alignment, permission allowlist, the exact model, shared object and embedded HTML. It uses a local test store under ~/.android by default. An earlier installation with a different signing key cannot accept an in-place update.

## Integration test without a phone

Set LLAMA_LIBS to the absolute directory of the unpacked b13793 Linux CPU libraries and CHROMIUM_PATH to Chromium. With Python 3, g++, JDK 21 and the build variables above, run `bash tests/android-host/run.sh`. This loads the exported document and GGUF from the signed APK and compiles the same JNI source for the Linux host. The browser simulates the Android message transport. The Java harness checks cancellation and passes the real APK model offset to the native runtime. The ARM binary, OS consent picker, Android WebView and real device performance still require a phone.
