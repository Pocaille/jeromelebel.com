#!/usr/bin/env python3
"""
Incremental FTPS uploader for dist/ -> jeromelebel.com.
Zero external dependencies (Python stdlib ftplib.FTP_TLS).
Reads credentials locally from .env.deploy (never logs secrets).
Never deletes remote files and never touches /livre or /stats.
"""

from __future__ import annotations

import ftplib
import hashlib
import json
import os
import posixpath
import ssl
import sys
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent.parent
DIST_DIR = ROOT_DIR / "dist"
ENV_FILE = ROOT_DIR / ".env.deploy"
MANIFEST_FILE = ROOT_DIR / ".deploy-manifest.json"

SKIP_NAMES = {".DS_Store"}
PROTECTED_TOP_DIRS = {"livre", "stats"}


class ReusingFTP_TLS(ftplib.FTP_TLS):
    """FTP_TLS subclass that reuses the control channel TLS session on data sockets
    (required by Pure-FTPd, vsftpd, ProFTPD when require_ssl_reuse is enabled)."""

    def ntransfercmd(self, cmd, rest=None):
        conn, size = ftplib.FTP.ntransfercmd(self, cmd, rest)
        if self._prot_p:
            session = getattr(self.sock, "session", None)
            conn = self.context.wrap_socket(
                conn,
                server_hostname=self.host,
                session=session,
            )
        return conn, size


def parse_env_file(path: Path) -> dict[str, str]:
    env: dict[str, str] = {}
    for raw_line in path.read_text(encoding="utf-8").splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, val = line.split("=", 1)
        key = key.strip()
        val = val.strip()
        if len(val) >= 2 and val[0] == val[-1] and val[0] in ("'", '"'):
            val = val[1:-1]
        env[key] = val
    return env


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def collect_local_files(dist_dir: Path) -> list[tuple[str, Path]]:
    items: list[tuple[str, Path]] = []
    for dirpath, dirnames, filenames in os.walk(dist_dir):
        rel_dir = Path(dirpath).relative_to(dist_dir)
        # Never descend into protected top-level folders if they ever existed
        if rel_dir == Path("."):
            dirnames[:] = [d for d in sorted(dirnames) if d not in PROTECTED_TOP_DIRS]
        else:
            dirnames.sort()
        for fname in sorted(filenames):
            if fname in SKIP_NAMES:
                continue
            full = Path(dirpath) / fname
            rel_posix = (
                fname if rel_dir == Path(".") else posixpath.join(rel_dir.as_posix(), fname)
            )
            items.append((rel_posix, full))
    return items


def ensure_remote_dir(ftp: ftplib.FTP_TLS, remote_dir: str, created_cache: set[str]) -> None:
    norm = posixpath.normpath(remote_dir)
    if norm in ("", ".", "/") or norm in created_cache:
        return
    parts = [p for p in norm.split("/") if p]
    cur = "/" if norm.startswith("/") else ""
    for part in parts:
        cur = posixpath.join(cur, part) if cur else part
        if cur in created_cache:
            continue
        try:
            ftp.mkd(cur)
        except ftplib.error_perm:
            pass  # Directory already exists
        created_cache.add(cur)


def remote_file_size(ftp: ftplib.FTP_TLS, remote_path: str) -> int | None:
    try:
        return ftp.size(remote_path)
    except Exception:
        return None


def main() -> int:
    dry_run = "--dry-run" in sys.argv
    force = "--force" in sys.argv

    if not ENV_FILE.is_file():
        print(f"Erreur: fichier introuvable: {ENV_FILE}", file=sys.stderr)
        return 1
    if not (DIST_DIR / "index.html").is_file():
        print("Erreur: dist/index.html introuvable. Lance d'abord 'npm run build'.", file=sys.stderr)
        return 1

    cfg = parse_env_file(ENV_FILE)
    host = cfg.get("FTPS_HOST", "")
    port = int(cfg.get("FTPS_PORT", "21") or "21")
    user = cfg.get("FTPS_USER", "")
    password = cfg.get("FTPS_PASS", "")
    remote_root = cfg.get("FTPS_REMOTE_DIR", "/") or "/"
    verify_cert = cfg.get("FTPS_VERIFY_CERT", "yes").lower() not in ("no", "false", "0")

    if not host or not user or not password or "REMPLIR" in host or "REMPLIR" in password:
        print("Erreur: remplis d'abord tes identifiants FTPS dans .env.deploy.", file=sys.stderr)
        return 1

    local_files = collect_local_files(DIST_DIR)
    prev_manifest: dict[str, str] = {}
    if MANIFEST_FILE.is_file() and not force:
        try:
            prev_manifest = json.loads(MANIFEST_FILE.read_text(encoding="utf-8"))
        except Exception:
            prev_manifest = {}

    context = ssl.create_default_context()
    if not verify_cert:
        context.check_hostname = False
        context.verify_mode = ssl.CERT_NONE

    mode_label = "SIMULATION (--dry-run)" if dry_run else "DÉPLOIEMENT FTPS"
    print(f"==> {mode_label} vers ftps://{host}:{port}{remote_root}")

    ftp = ReusingFTP_TLS(context=context, timeout=30)
    ftp.connect(host, port)
    ftp.login(user, password)
    ftp.prot_p()
    ftp.set_pasv(True)

    # Check which files need uploading
    new_manifest = dict(prev_manifest)
    created_dirs: set[str] = set()
    to_upload: list[tuple[str, Path, str, str]] = []
    skipped = 0

    for rel_posix, full_path in local_files:
        digest = sha256_file(full_path)
        remote_path = posixpath.join(remote_root, rel_posix)
        if not force and prev_manifest.get(rel_posix) == digest:
            skipped += 1
            continue

        # On first run without manifest, skip large binary media that already exist with exact size
        if not force and rel_posix not in prev_manifest:
            is_immutable_media = (
                rel_posix.startswith("assets/")
                and not rel_posix.endswith((".js", ".css", ".html", ".json"))
            )
            if is_immutable_media:
                rsize = remote_file_size(ftp, remote_path)
                if rsize is not None and rsize == full_path.stat().st_size:
                    new_manifest[rel_posix] = digest
                    skipped += 1
                    continue

        to_upload.append((rel_posix, full_path, remote_path, digest))

    total_bytes = sum(p.stat().st_size for _, p, _, _ in to_upload)
    print(
        f"    Fichiers à envoyer : {len(to_upload)} ({total_bytes / 1024:.1f} Ko) · "
        f"inchangés : {skipped}"
    )

    if dry_run:
        for rel_posix, full_path, _, _ in to_upload:
            print(f"    [DRY-RUN] {rel_posix} ({full_path.stat().st_size} o)")
        ftp.quit()
        return 0

    uploaded = 0
    for rel_posix, full_path, remote_path, digest in to_upload:
        remote_dir = posixpath.dirname(remote_path)
        ensure_remote_dir(ftp, remote_dir, created_dirs)
        with full_path.open("rb") as f:
            ftp.storbinary(f"STOR {remote_path}", f, blocksize=65536)
        new_manifest[rel_posix] = digest
        uploaded += 1
        print(f"    [{uploaded}/{len(to_upload)}] {rel_posix}")

    ftp.quit()
    MANIFEST_FILE.write_text(json.dumps(new_manifest, indent=2, sort_keys=True), encoding="utf-8")
    print(f"==> Terminé ! {uploaded} fichier(s) mis à jour sur {host}.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
