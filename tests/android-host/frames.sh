#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
lib="${GRADLE_HOME:?Set GRADLE_HOME to Gradle 9.4.1}/lib"
stdlib="$lib/kotlin-stdlib-2.3.0.jar"
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
java -cp "$lib/*" org.jetbrains.kotlin.cli.jvm.K2JVMCompiler \
  -jvm-target 17 -no-stdlib -no-reflect -classpath "$stdlib" \
  modules/meal-scan/android/src/debug/java/app/mealmath/scan/FrameQuality.kt \
  tests/android-host/FrameQualityTest.kt -d "$tmp/test.jar"
java -cp "$tmp/test.jar:$stdlib" app.mealmath.scan.FrameQualityTestKt
