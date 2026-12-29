#!/usr/bin/env bash
# Build an offline test APK from the standalone Expo export and shared service.
set -euo pipefail
cd "$(dirname "$0")/.."
: "${ANDROID_HOME:?Set ANDROID_HOME to the Android SDK}"
: "${GRADLE_HOME:?Set GRADLE_HOME to the unzipped Gradle 9.4.1 distribution}"
tools="$ANDROID_HOME/build-tools/37.0.0"
platform="$ANDROID_HOME/platforms/android-37/android.jar"
lib="$GRADLE_HOME/lib"
stdlib="$lib/kotlin-stdlib-2.3.0.jar"
test -s dist/MealMath-Demo.html || { echo "Run npm run demo first"; exit 1; }
out="$PWD/dist/MealMath-Phone.apk"
model="${MEALMATH_MODEL:-models/qwen2.5-0.5b-instruct-q4_k_m.gguf}"
: "${NATIVE_BUILD:?Run the native build first}"
: "${LLAMA_DIR:?Set LLAMA_DIR to the pinned llama.cpp source}"
echo "74a4da8c9fdbcd15bd1f6d01d621410d31c6fc00986f5eb687824e7b93d7a9db  $model" | sha256sum -c -
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
mkdir -p "$tmp/assets" "$tmp/dex"
cp dist/MealMath-Demo.html "$tmp/assets/index.html"
echo "Kotlin standard library, JetBrains and contributors. Apache 2.0." > "$tmp/assets/kotlin-notice.txt"
cat "$GRADLE_HOME/LICENSE" >> "$tmp/assets/kotlin-notice.txt"
java -cp "$lib/*" org.jetbrains.kotlin.cli.jvm.K2JVMCompiler \
  -jvm-target 17 -no-stdlib -no-reflect -classpath "$platform:$stdlib" \
  pilot-android/PilotActivity.kt pilot-android/OfferRuntime.kt modules/meal-scan/android/src/debug/java/app/mealmath/scan/{FrameService,FrameQuality}.kt \
  -d "$tmp/host.jar"
"$tools/d8" --release --min-api 34 --lib "$platform" --output "$tmp/dex" "$tmp/host.jar" "$stdlib"
cp "$LLAMA_DIR/LICENSE" "$tmp/assets/llama-LICENSE.txt"
echo "Qwen2.5-0.5B-Instruct-GGUF, Qwen Team. Q4_K_M unmodified weights, Apache 2.0." > "$tmp/assets/qwen-LICENSE.txt"
cat "$GRADLE_HOME/LICENSE" >> "$tmp/assets/qwen-LICENSE.txt"
cp "$ANDROID_HOME/ndk/27.1.12297006/toolchains/llvm/prebuilt/linux-x86_64/NOTICE" "$tmp/assets/ndk-NOTICE.txt"
"$tools/aapt2" compile --dir pilot-android/res -o "$tmp/res.zip"
"$tools/aapt2" link -I "$platform" --manifest pilot-android/AndroidManifest.xml -A "$tmp/assets" -o "$tmp/raw.apk" "$tmp/res.zip"
mkdir -p "$tmp/lib/arm64-v8a"
readelf -Ws "$NATIVE_BUILD/libmeal.so" | grep -F "Java_app_mealmath_scan_OfferRuntime_predict" > /dev/null
cp "$NATIVE_BUILD/libmeal.so" "$tmp/lib/arm64-v8a/"
ln -s "$(realpath "$model")" "$tmp/assets/qwen.gguf"
(cd "$tmp/dex" && zip -q -0 "$tmp/raw.apk" classes*.dex)
(cd "$tmp" && zip -q -0 raw.apk lib/arm64-v8a/libmeal.so assets/qwen.gguf)
"$tools/zipalign" -P 16 -f 64 "$tmp/raw.apk" "$tmp/ready.apk"
# Generated local test key only. Never use for public distribution.
keystore="${MEALMATH_TEST_STORE:-$HOME/.android/mealmath-pilot.jks}"
if [[ ! -f "$keystore" ]]; then
  mkdir -p "$(dirname "$keystore")"
  (umask 077; keytool -genkeypair -keystore "$keystore" -alias test -storepass android -keypass android \
    -dname "CN=MealMath Internal Test" -keyalg RSA -keysize 2048 -validity 3650 -noprompt)
fi
"$tools/apksigner" sign --ks "$keystore" --ks-key-alias test --ks-pass pass:android \
  --alignment-preserved true --v1-signing-enabled false --v4-signing-enabled false --out "$out" "$tmp/ready.apk"
"$tools/apksigner" verify --verbose "$out"
"$tools/zipalign" -P 16 -c 64 "$out"
"$tools/aapt" dump badging "$out" | grep -E '^(package|sdkVersion|targetSdkVersion|launchable-activity):'
actual=$("$tools/aapt" dump permissions "$out" | sed -n "s/^uses-permission: name='\\([^']*\\)'.*/\\1/p" | sort)
[[ "$actual" = $'android.permission.FOREGROUND_SERVICE\nandroid.permission.FOREGROUND_SERVICE_MEDIA_PROJECTION' ]] || { echo "Unexpected permissions: $actual"; exit 1; }
unzip -p "$out" assets/index.html | cmp - dist/MealMath-Demo.html
unzip -p "$out" assets/qwen.gguf | cmp - "$model"
unzip -p "$out" lib/arm64-v8a/libmeal.so | cmp - "$NATIVE_BUILD/libmeal.so"
echo "Manifest, model, native library and embedded app verified"
sha256sum "$out"
