# MealMath 0.4 · Android test build

This internal ARM64 build targets Android 14 and later. It runs the exported UI, Tesseract and Qwen locally. It has no internet or location permission. It uses the address already selected in the source app and cannot fetch a feed.

## Verify the native handoff

Use the [browser tests](../README.md) for UI changes first. To isolate a capture issue, open [the synthetic menu](MealMath-Poha.html) in a phone browser with no private information visible. Open MealMath 0.4 and choose **Scan offer**. Cancel once, then try again with just the browser app. If only full-screen sharing is available, cancel. Android controls the picker and this build cannot independently verify the choice.

Keep the test menu visible until the Android sharing indicator disappears. Return to MealMath. Confirm the recognized 80% discount, ₹160 cap, minimum above ₹199 and item prices. Poha and idli should cost ₹40 before fees. Clear and repeat for cancellation, rotation and an early return. Check that Saved survives closing and reopening the app. Use synthetic screens until provider permissions and device behavior are verified.

## USB diagnostics from VS Code

Use Android platform-tools with adb on PATH and one USB debugging device authorized on your own computer. With the 0.4 test build already open, run `npm run phone:usb`. Reproduce the issue. Stop with Ctrl+C. No installation, screen capture, permission approval, provider access or file transfer is performed by the command. Restart the monitor if Android restarts the app process.

| Last stage | Check next |
| --- | --- |
| picker | Did Android return the grant or cancellation? |
| granted | Did the service receive a usable frame? |
| frame | Return to MealMath so it can send the queued image. |
| delivered | Did the WebView receive and decode all chunks? |
| reading | Did the local OCR worker complete? |
| extracted | Did validation and any local model work finish? |
| review | The reading is ready for confirmation. |
| blank, stopped, timeout, cancel, unavailable or unreadable | Record the stage, elapsed time and OS version. Retry on the synthetic screen. |

The monitor filters by process, tag and fixed stage names. Never post screen contents, personal data, raw logs, tokens or model inputs. The older pilot lacks these diagnostics. No phone or emulator was connected for the host tests.

## Capture boundaries

Each grant starts a short sampling window. Blank frames are ignored. At most one candidate is held between samples. After about 1.8 seconds, or when the selected app is hidden with a usable frame ready, capture ends. A 12-second deadline covers missing frames. Any queued image expires after 60 seconds. Only one image reaches OCR per grant. Pending UI requests time out and stale replies are ignored. The Android service and projection permissions are the only permissions requested. Local bookmarks contain the chosen dishes, terms, amount, time and optional restaurant URL.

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

The output is dist/MealMath-Phone.apk. The build checks the signature, native and model alignment, permission allowlist, the exact model, shared object and embedded HTML. It uses a local test store under ~/.android by default. An earlier installation with a different signing key cannot accept an in-place update.

## Integration test without a phone

Set LLAMA_LIBS to the absolute directory of the unpacked b13793 Linux CPU libraries and CHROMIUM_PATH to Chromium. With Python 3, g++, JDK 21 and the build variables above, run `bash tests/android-host/run.sh`. This loads the exported document and GGUF from the signed APK and compiles the same JNI source for the Linux host. The browser simulates the Android message transport. The Java harness checks cancellation and passes the real APK model offset to the native runtime. The ARM binary, OS consent picker, Android WebView and real device performance still require a phone.

Run `bash tests/android-host/frames.sh` with the same Gradle and Java setup to test the Kotlin quality check on blank, padded, detailed and truncated buffers.
