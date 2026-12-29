#!/usr/bin/env bash
# Rebuild just the JNI binding on Linux. Run with the packaged model and HTML.
set -euo pipefail
cd "$(dirname "$0")/../.."
: "${LLAMA_DIR:?Path to the pinned source tree}"
: "${LLAMA_LIBS:?Path to unpacked llama.cpp b13793 Linux CPU libraries}"
: "${JAVA_HOME:?Path to JDK}"
export APK="$PWD/dist/MealMath-Hybrid.apk"
export HOST_CLASSES=$(mktemp -d)
trap 'rm -rf "$HOST_CLASSES"' EXIT
export HOST_LIB="$HOST_CLASSES/test.so"
export OFFSET=$(python3 - "$APK" <<'PY'
import sys,zipfile
with zipfile.ZipFile(sys.argv[1]) as z:
    a = z.getinfo('assets/qwen.gguf')
    assert a.compress_type == 0 and a.file_size == 491400032
    with z.open(a) as f:
        pos = z.fp.tell()
        assert pos % 32 == 0 and f.read(4) == b'GGUF'
        print(pos)
PY
)
test -n "$OFFSET"
g++ -fPIC -shared -O2 -std=c++17 pilot-android/native/offer.cpp \
  -I"$LLAMA_DIR/include" -I"$LLAMA_DIR/ggml/include" -I"$JAVA_HOME/include" \
  -I"$JAVA_HOME/include/linux" -L"$LLAMA_LIBS" -lllama -lggml -o "$HOST_LIB"
"$JAVA_HOME/bin/javac" -d "$HOST_CLASSES" tests/android-host/OfferRuntime.java
node tests/android-host/flow.mjs
