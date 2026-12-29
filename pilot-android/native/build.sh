#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
: "${LLAMA_DIR:?Path to llama.cpp b13793}"
: "${NATIVE_BUILD:?Path outside the repo for native output}"
: "${ANDROID_HOME:?Android SDK path}"
ndk="$ANDROID_HOME/ndk/27.1.12297006"
export PATH="$ANDROID_HOME/cmake/3.22.1/bin:$PATH"
cmake -S . -B "$NATIVE_BUILD" -G Ninja \
  -DCMAKE_TOOLCHAIN_FILE="$ndk/build/cmake/android.toolchain.cmake" \
  -DANDROID_ABI=arm64-v8a -DANDROID_PLATFORM=android-34 \
  -DANDROID_SUPPORT_FLEXIBLE_PAGE_SIZES=ON -DANDROID_STL=c++_static \
  -DCMAKE_BUILD_TYPE=Release -DLLAMA_DIR="$LLAMA_DIR"
cmake --build "$NATIVE_BUILD" --target meal --parallel "${JOBS:-4}"
