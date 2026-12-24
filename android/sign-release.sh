#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
ANDROID="$ROOT/android"
KEYSTORE="${VEGAS_KEYSTORE:-$ANDROID/app/vegas-experience.keystore}"
STORE_PASS="${VEGAS_STORE_PASS:-vegas-experience}"
KEY_ALIAS="${VEGAS_KEY_ALIAS:-vegas}"
KEY_PASS="${VEGAS_KEY_PASS:-vegas-experience}"
JAVA_HOME="${JAVA_HOME:-}"
if [[ -z "$JAVA_HOME" ]]; then
  if [[ -x /usr/lib/jvm/java-17-openjdk-amd64/bin/java ]]; then JAVA_HOME=/usr/lib/jvm/java-17-openjdk-amd64
  elif [[ -x "$HOME/jdk17/bin/java" ]]; then JAVA_HOME="$HOME/jdk17"
  elif [[ -x /usr/lib/jvm/java-21-openjdk-amd64/bin/java ]]; then JAVA_HOME=/usr/lib/jvm/java-21-openjdk-amd64
  fi
fi
export JAVA_HOME
export ANDROID_HOME="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-$HOME/android-sdk}}"
export PATH="$JAVA_HOME/bin:$ANDROID_HOME/cmdline-tools/latest/bin:$ANDROID_HOME/build-tools/35.0.0:$PATH"

"$ROOT/android/sync-www.sh"

if [[ ! -f "$KEYSTORE" ]]; then
  echo "Permanent keystore missing: $KEYSTORE" >&2
  echo "Every Vegas Experience APK must be signed with android/app/vegas-experience.keystore." >&2
  exit 1
fi

GRADLE_BIN="${GRADLE_BIN:-}"
if [[ -z "$GRADLE_BIN" ]]; then
  if [[ -x "$HOME/gradle/gradle-8.7/bin/gradle" ]]; then GRADLE_BIN="$HOME/gradle/gradle-8.7/bin/gradle"
  elif command -v gradle >/dev/null 2>&1; then GRADLE_BIN="$(command -v gradle)"
  else
    echo "Gradle is required to build the APK." >&2
    exit 1
  fi
fi

export VEGAS_KEYSTORE="$KEYSTORE"
export VEGAS_STORE_PASS="$STORE_PASS"
export VEGAS_KEY_ALIAS="$KEY_ALIAS"
export VEGAS_KEY_PASS="$KEY_PASS"

(cd "$ANDROID" && "$GRADLE_BIN" assembleRelease --no-daemon)

UNSIGNED="$ANDROID/app/build/outputs/apk/release/app-release-unsigned.apk"
if [[ ! -f "$UNSIGNED" ]]; then
  UNSIGNED="$ANDROID/app/build/outputs/apk/release/app-release.apk"
fi
STRIPPED="$ROOT/VegasExperience-stripped.apk"
cp "$UNSIGNED" "$STRIPPED"
# Drop unsigned META-INF leftovers so JAR/v1 signing can cover the archive.
zip -q -d "$STRIPPED" "META-INF/*" >/dev/null 2>&1 || true
OUT="$ROOT/VegasExperience.apk"
BUILD_TOOLS="$ANDROID_HOME/build-tools/35.0.0"
"$BUILD_TOOLS/zipalign" -f -p 4 "$STRIPPED" "$ROOT/VegasExperience-aligned.apk"
rm -f "$STRIPPED"
"$BUILD_TOOLS/apksigner" sign \
  --ks "$KEYSTORE" \
  --ks-pass "pass:$STORE_PASS" \
  --ks-key-alias "$KEY_ALIAS" \
  --key-pass "pass:$KEY_PASS" \
  --v1-signing-enabled true \
  --v2-signing-enabled true \
  --v3-signing-enabled true \
  --min-sdk-version 24 \
  --out "$OUT" \
  "$ROOT/VegasExperience-aligned.apk"
rm -f "$ROOT/VegasExperience-aligned.apk"
"$BUILD_TOOLS/apksigner" verify --verbose --print-certs "$OUT"
"$BUILD_TOOLS/aapt2" dump badging "$OUT" | sed -n '1,20p'
ls -lh "$OUT"
