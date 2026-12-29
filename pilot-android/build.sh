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
out="$PWD/dist/MealMath-Scan-Pilot.apk"
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
mkdir -p "$tmp/assets" "$tmp/dex"
cp dist/MealMath-Demo.html "$tmp/assets/index.html"
echo "Kotlin standard library, JetBrains and contributors. Apache 2.0." > "$tmp/assets/kotlin-notice.txt"
cat "$GRADLE_HOME/LICENSE" >> "$tmp/assets/kotlin-notice.txt"
java -cp "$lib/*" org.jetbrains.kotlin.cli.jvm.K2JVMCompiler \
  -jvm-target 17 -no-stdlib -no-reflect -classpath "$platform:$stdlib" \
  pilot-android/PilotActivity.kt modules/meal-scan/android/src/debug/java/app/mealmath/scan/FrameService.kt \
  -d "$tmp/host.jar"
"$tools/d8" --release --min-api 34 --lib "$platform" --output "$tmp/dex" "$tmp/host.jar" "$stdlib"
"$tools/aapt2" link -I "$platform" --manifest pilot-android/AndroidManifest.xml -A "$tmp/assets" -o "$tmp/raw.apk"
(cd "$tmp/dex" && zip -q -0 "$tmp/raw.apk" classes*.dex)
"$tools/zipalign" -f 4 "$tmp/raw.apk" "$tmp/ready.apk"
# Generated local test key only. Never use for public distribution.
keystore="${MEALMATH_TEST_STORE:-$HOME/.android/mealmath-pilot.jks}"
if [[ ! -f "$keystore" ]]; then
  mkdir -p "$(dirname "$keystore")"
  (umask 077; keytool -genkeypair -keystore "$keystore" -alias test -storepass android -keypass android \
    -dname "CN=MealMath Internal Test" -keyalg RSA -keysize 2048 -validity 3650 -noprompt)
fi
"$tools/apksigner" sign --ks "$keystore" --ks-key-alias test --ks-pass pass:android \
  --v4-signing-enabled false --out "$out" "$tmp/ready.apk"
"$tools/apksigner" verify --verbose "$out"
"$tools/zipalign" -c 4 "$out"
"$tools/aapt" dump badging "$out" | grep -E '^(package|sdkVersion|targetSdkVersion|launchable-activity):'
actual=$("$tools/aapt" dump permissions "$out" | sed -n "s/^uses-permission: name='\\([^']*\\)'.*/\\1/p" | sort)
[[ "$actual" = $'android.permission.FOREGROUND_SERVICE\nandroid.permission.FOREGROUND_SERVICE_MEDIA_PROJECTION' ]] || { echo "Unexpected permissions: $actual"; exit 1; }
unzip -p "$out" assets/index.html | cmp - dist/MealMath-Demo.html
echo "Manifest permissions and embedded app verified"
sha256sum "$out"
