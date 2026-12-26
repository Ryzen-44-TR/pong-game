#!/usr/bin/env bash
# Gökyüzü Feneri — imzalı Play Store .aab üretimi.
#
# Gerekli araçlar (env ile verilebilir):
#   JAVA            java çalıştırıcısı (varsayılan: java)
#   TOOLS_JAR       JDK 8 tools.jar (javac + jarsigner için; önerilir)
#   ANDROID_JAR     Android API 36 android.jar
#   AAPT2           aapt2 2.20+
#   DX_JAR          Android dx.jar (Java 6 bytecode üretimi için)
#   BUNDLETOOL_JAR  bundletool 1.18.x all jar
#   KEYTOOL         keytool (JRE bin'inde)
#   KEYSTORE        imza anahtarı (.keystore); yoksa oluşturulur
#   KEYSTORE_PASS   keystore parolası (zorunlu)
#   KEY_ALIAS       anahtar takma adı (varsayılan: upload)
#   KEY_PASS        anahtar parolası (varsayılan: KEYSTORE_PASS)
#
# Örnek:
#   JAVA=/opt/jdk/bin/java \
#   TOOLS_JAR=/opt/jdk8/tools.jar ANDROID_JAR=$SDK/platforms/android-36/android.jar \
#   AAPT2=$SDK/build-tools/35.0.0/aapt2 DX_JAR=$SDK/build-tools/30.0.3/lib/dx.jar \
#   BUNDLETOOL_JAR=/opt/bundletool.jar KEYSTORE=../gokyuzu-upload.keystore \
#   KEYSTORE_PASS='...' ./android/build.sh
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
ANDROID_DIR="$ROOT/android"
BUILD="$ANDROID_DIR/build"
VERSION_CODE="${VERSION_CODE:-1}"
VERSION_NAME="${VERSION_NAME:-1.0.0}"
JAVA="${JAVA:-java}"
KEY_ALIAS="${KEY_ALIAS:-upload}"
KEY_PASS="${KEY_PASS:-${KEYSTORE_PASS:-}}"
KEYTOOL="${KEYTOOL:-keytool}"
KEY_DNAME="${KEY_DNAME:-CN=Gökyüzü Feneri, OU=Mobile, O=Ryzen, L=Ankara, C=TR}"
AAB="$BUILD/Gokyuzu-Feneri-${VERSION_NAME}.aab"

require_file() {
  if [[ ! -f "$2" ]]; then
    echo "Eksik dosya: $1 ($2)" >&2
    exit 1
  fi
}
require_file "ANDROID_JAR" "${ANDROID_JAR:-}"
require_file "AAPT2" "${AAPT2:-}"
require_file "DX_JAR" "${DX_JAR:-}"
require_file "BUNDLETOOL_JAR" "${BUNDLETOOL_JAR:-}"
if [[ -z "${KEYSTORE_PASS:-}" ]]; then
  echo "KEYSTORE_PASS zorunlu." >&2
  exit 1
fi
if [[ -z "$KEY_PASS" ]]; then
  echo "KEY_PASS veya KEYSTORE_PASS zorunlu." >&2
  exit 1
fi
if [[ -z "${KEYSTORE:-}" ]]; then
  echo "KEYSTORE zorunlu." >&2
  exit 1
fi
if [[ ! -x "$KEYTOOL" && ! -f "$KEYTOOL" ]] && ! command -v "$KEYTOOL" >/dev/null 2>&1; then
  echo "keytool bulunamadı: $KEYTOOL" >&2
  exit 1
fi

if [[ -n "${TOOLS_JAR:-}" ]]; then
  require_file "TOOLS_JAR" "$TOOLS_JAR"
  JAVAC_CMD=("$JAVA" -cp "$TOOLS_JAR" com.sun.tools.javac.Main)
  JARSIGN_CMD=("$JAVA" \
    --add-exports java.base/sun.security.util=ALL-UNNAMED \
    --add-exports java.base/sun.security.pkcs=ALL-UNNAMED \
    --add-exports java.base/sun.security.x509=ALL-UNNAMED \
    --add-exports java.base/sun.security.tools=ALL-UNNAMED \
    --add-exports java.base/sun.security.tools.keytool=ALL-UNNAMED \
    --add-exports java.base/sun.security.validator=ALL-UNNAMED \
    --add-exports java.base/sun.security.provider=ALL-UNNAMED \
    -cp "$TOOLS_JAR" sun.security.tools.jarsigner.Main)
else
  JAVAC_CMD=(javac)
  JARSIGN_CMD=(jarsigner)
fi

echo "==> Web build"
if [[ "${SKIP_WEB_BUILD:-0}" != "1" ]]; then
  npm --prefix "$ROOT" run build
fi
rm -rf "$ANDROID_DIR/assets/public"
mkdir -p "$ANDROID_DIR/assets/public"
cp -R "$ROOT/dist/." "$ANDROID_DIR/assets/public/"

echo "==> Kaynaklar"
rm -rf "$BUILD"
mkdir -p "$BUILD/classes" "$BUILD/dex" "$BUILD/module"
"$AAPT2" compile --dir "$ANDROID_DIR/res" -o "$BUILD/resources.zip"
"$AAPT2" link \
  -o "$BUILD/base-proto.apk" \
  -I "$ANDROID_JAR" \
  --manifest "$ANDROID_DIR/AndroidManifest.xml" \
  -A "$ANDROID_DIR/assets" \
  --min-sdk-version 24 \
  --target-sdk-version 36 \
  --version-code "$VERSION_CODE" \
  --version-name "$VERSION_NAME" \
  --proto-format \
  "$BUILD/resources.zip"

echo "==> Java + dex"
mapfile -t SOURCES < <(find "$ANDROID_DIR/src" -name '*.java' -print)
"${JAVAC_CMD[@]}" -source 1.6 -target 1.6 \
  -bootclasspath "$ANDROID_JAR" -d "$BUILD/classes" "${SOURCES[@]}"
"$JAVA" -cp "$DX_JAR" com.android.dx.command.Main --dex \
  --output="$BUILD/classes.dex" "$BUILD/classes"

echo "==> Bundle modülü"
unzip -q "$BUILD/base-proto.apk" -d "$BUILD/module"
mkdir -p "$BUILD/module/manifest" "$BUILD/module/dex"
mv "$BUILD/module/AndroidManifest.xml" "$BUILD/module/manifest/AndroidManifest.xml"
cp "$BUILD/classes.dex" "$BUILD/module/dex/classes.dex"
(cd "$BUILD/module" && zip -qr "$BUILD/base.zip" .)

echo "==> AAB"
"$JAVA" -cp "$BUNDLETOOL_JAR" com.android.tools.build.bundletool.BundleToolMain \
  build-bundle --modules="$BUILD/base.zip" --output="$AAB"
"$JAVA" -cp "$BUNDLETOOL_JAR" com.android.tools.build.bundletool.BundleToolMain \
  validate --bundle="$AAB"

echo "==> İmza"
if [[ ! -f "$KEYSTORE" ]]; then
  echo "Anahtar yok, oluşturuluyor: $KEYSTORE"
  mkdir -p "$(dirname "$KEYSTORE")"
  "$KEYTOOL" -genkeypair -noprompt \
    -keystore "$KEYSTORE" -storetype PKCS12 -alias "$KEY_ALIAS" \
    -keyalg RSA -keysize 2048 -validity 10000 \
    -storepass "$KEYSTORE_PASS" -keypass "$KEY_PASS" \
    -dname "$KEY_DNAME"
fi

UNSIGNED="$BUILD/Gokyuzu-Feneri-${VERSION_NAME}-unsigned.aab"
cp "$AAB" "$UNSIGNED"
if ! "${JARSIGN_CMD[@]}" -keystore "$KEYSTORE" \
    -storepass "$KEYSTORE_PASS" -keypass "$KEY_PASS" \
    -sigalg SHA256withRSA -digestalg SHA-256 "$AAB" "$KEY_ALIAS" >"$BUILD/jarsigner.log" 2>&1; then
  echo "jarsigner bu JDK ile uyumsuz; Python imzalayıcıya geçiliyor."
  if ! command -v python3 >/dev/null 2>&1 || ! command -v openssl >/dev/null 2>&1; then
    cat "$BUILD/jarsigner.log" >&2
    echo "Python imzalayıcı için python3 ve openssl gerekli." >&2
    exit 1
  fi
  cp "$UNSIGNED" "$AAB"
  KEYSTORE_PASS="$KEYSTORE_PASS" KEY_PASS="$KEY_PASS" \
    python3 "$ANDROID_DIR/sign_aab.py" \
      --aab "$UNSIGNED" --out "$AAB" \
      --keystore "$KEYSTORE" --alias "$KEY_ALIAS"
fi

echo "==> JAR imza doğrulaması"
mkdir -p "$BUILD/verify"
"${JAVAC_CMD[@]}" -source 1.6 -target 1.6 -bootclasspath "$ANDROID_JAR" \
  -d "$BUILD/verify" "$ANDROID_DIR/VerifyJar.java"
"$JAVA" -cp "$BUILD/verify" VerifyJar "$AAB"

echo "==> Bundle doğrulaması"
"$JAVA" -cp "$BUNDLETOOL_JAR" com.android.tools.build.bundletool.BundleToolMain \
  validate --bundle="$AAB"
ls -lh "$AAB"
sha256sum "$AAB"
echo "Hazır: $AAB"
