#!/usr/bin/env python3
"""JAR (AAB) imzalama — JDK jarsigner'ı olmayan ortamlar için.

Girdi AAB'yi yeniden paketler, JAR spesifikasyonuna uygun
META-INF/MANIFEST.MF, CERT.SF ve CERT.RSA üretir.

Gerekli: openssl, python3.
Parolalar argüman olarak değil, ortam değişkeninden okunur:
  KEYSTORE_PASS, KEY_PASS
"""

import argparse
import base64
import hashlib
import os
import shutil
import subprocess
import sys
import tempfile
import zipfile
from pathlib import Path

SIG_EXTENSIONS = (".SF", ".RSA", ".DSA", ".EC")


def fold(line: bytes) -> bytes:
    """JAR manifest satırlarını 72 baytta katlar (devam satırı bir boşlukla başlar)."""
    if len(line) <= 72:
        return line
    out = [line[:72]]
    line = line[72:]
    while line:
        out.append(b" " + line[:71])
        line = line[71:]
    return b"\r\n".join(out)


def section(name: str, digest: bytes) -> bytes:
    return (
        fold(("Name: " + name).encode("utf-8"))
        + b"\r\n"
        + b"SHA-256-Digest: "
        + base64.b64encode(digest)
        + b"\r\n\r\n"
    )


def run(cmd: list[str], **kwargs) -> None:
    subprocess.run(cmd, check=True, **kwargs)


def export_identity(keystore: Path, alias: str, storepass: str, tmp: Path) -> tuple[Path, Path]:
    cert = tmp / "cert.pem"
    key = tmp / "key.pem"
    base = ["openssl", "pkcs12", "-in", str(keystore), "-passin", f"pass:{storepass}", "-name", alias]
    try:
        run(base + ["-nokeys", "-clcerts", "-out", str(cert)], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        run(base + ["-nocerts", "-nodes", "-out", str(key)], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    except subprocess.CalledProcessError:
        # Eski RC2 şifreli PKCS12 dosyaları için OpenSSL 3 uyumluluğu.
        run(base + ["-legacy", "-nokeys", "-clcerts", "-out", str(cert)])
        run(base + ["-legacy", "-nocerts", "-nodes", "-out", str(key)])
    if not cert.exists() or cert.stat().st_size == 0:
        raise RuntimeError("Sertifika dışa aktarılamadı; alias/parola doğru mu?")
    if not key.exists() or key.stat().st_size == 0:
        raise RuntimeError("Özel anahtar dışa aktarılamadı; KEY_PASS = KEYSTORE_PASS olmalı.")
    return cert, key


def build_signature(aab: Path, out: Path, keystore: Path, alias: str, storepass: str, keypass: str) -> None:
    if keypass != storepass:
        raise RuntimeError("Bu imzalayıcı için KEY_PASS = KEYSTORE_PASS olmalı.")
    with tempfile.TemporaryDirectory(prefix="gokyuzu-sign-") as td:
        tmp = Path(td)
        cert, key = export_identity(keystore, alias, storepass, tmp)

        with zipfile.ZipFile(aab, "r") as zin:
            entries = []
            for item in zin.infolist():
                name = item.filename
                if item.is_dir():
                    continue
                if name == "META-INF/MANIFEST.MF":
                    continue
                if name.startswith("META-INF/") and name.upper().endswith(SIG_EXTENSIONS):
                    continue
                entries.append((name, zin.read(name)))
        entries.sort(key=lambda item: item[0])

        manifest_main = b"Manifest-Version: 1.0\r\nCreated-By: Gokyuzu Feneri 1.0\r\n\r\n"
        manifest = bytearray(manifest_main)
        sections = []
        for name, data in entries:
            sec = section(name, hashlib.sha256(data).digest())
            sections.append((name, sec))
            manifest.extend(sec)

        sf = bytearray()
        sf.extend(b"Signature-Version: 1.0\r\n")
        sf.extend(b"Created-By: Gokyuzu Feneri 1.0\r\n")
        sf.extend(fold(b"SHA-256-Digest-Manifest: " + base64.b64encode(hashlib.sha256(manifest).digest())))
        sf.extend(b"\r\n")
        sf.extend(fold(b"SHA-256-Digest-Manifest-Main-Attributes: " + base64.b64encode(hashlib.sha256(manifest_main).digest())))
        sf.extend(b"\r\n\r\n")
        for name, sec in sections:
            sf.extend(fold(b"Name: " + name.encode("utf-8")))
            sf.extend(b"\r\n")
            sf.extend(fold(b"SHA-256-Digest: " + base64.b64encode(hashlib.sha256(sec).digest())))
            sf.extend(b"\r\n\r\n")

        manifest_path = tmp / "MANIFEST.MF"
        sf_path = tmp / "CERT.SF"
        rsa_path = tmp / "CERT.RSA"
        manifest_path.write_bytes(bytes(manifest))
        sf_path.write_bytes(bytes(sf))
        run([
            "openssl", "smime", "-sign", "-binary", "-in", str(sf_path),
            "-signer", str(cert), "-inkey", str(key),
            "-outform", "DER", "-md", "sha256", "-out", str(rsa_path),
        ], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)

        # İmzayı doğrula (PKCS#7 ayrık imza).
        run([
            "openssl", "smime", "-verify", "-inform", "DER", "-in", str(rsa_path),
            "-content", str(sf_path), "-certfile", str(cert), "-noverify", "-out", os.devnull,
        ], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)

        out_tmp = out.with_suffix(out.suffix + ".tmp")
        with zipfile.ZipFile(aab, "r") as zin, zipfile.ZipFile(out_tmp, "w", zipfile.ZIP_DEFLATED) as zout:
            for name, data in entries:
                info = zipfile.ZipInfo(name, date_time=(1980, 1, 1, 0, 0, 0))
                info.compress_type = zipfile.ZIP_DEFLATED
                info.external_attr = 0o644 << 16
                zout.writestr(info, data)
            for name, path in (
                ("META-INF/MANIFEST.MF", manifest_path),
                ("META-INF/CERT.SF", sf_path),
                ("META-INF/CERT.RSA", rsa_path),
            ):
                info = zipfile.ZipInfo(name, date_time=(1980, 1, 1, 0, 0, 0))
                info.compress_type = zipfile.ZIP_DEFLATED
                info.external_attr = 0o644 << 16
                zout.writestr(info, path.read_bytes())
        shutil.move(str(out_tmp), out)


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--aab", required=True)
    parser.add_argument("--out", required=True)
    parser.add_argument("--keystore", required=True)
    parser.add_argument("--alias", default="upload")
    args = parser.parse_args()
    storepass = os.environ.get("KEYSTORE_PASS", "")
    keypass = os.environ.get("KEY_PASS", storepass)
    if not storepass:
        print("KEYSTORE_PASS zorunlu.", file=sys.stderr)
        return 2
    build_signature(Path(args.aab), Path(args.out), Path(args.keystore), args.alias, storepass, keypass)
    print(f"İmzalandı: {args.out}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
