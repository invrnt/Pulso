#!/usr/bin/env python3
"""Install an official Linux release in user space. Python 3.9+, no dependencies."""

import argparse
import hashlib
import json
import os
from pathlib import Path
import platform
import shutil
import sys
import tarfile
import tempfile
from urllib.request import Request, urlopen

REPO = "invrnt/Pulso"
ASSET = "Pulso-Omarchy-x86_64.tar.gz"
LIMIT = 64 * 1024 * 1024
FILES = {
    "pulso", "menu-omarchy.sh", "diagnostico.sh", "LICENSE", "QR-LICENSE.txt",
    "README.md", "README.es.md", "OMARCHY.md", "OMARCHY.es.md",
}
SAMPLES = {"Alert.wav", "Bell.wav", "Exit.wav", "Victory.wav"}


def fetch(url):
    req = Request(url, headers={"User-Agent": "Pulso-Installer"})
    with urlopen(req, timeout=45) as response:
        if not response.url.startswith("https://"):
            raise ValueError("Expected HTTPS")
        data = response.read(LIMIT + 1)
        if not data or len(data) > LIMIT:
            raise ValueError("Unexpected download size")
        return data


def download(path):
    release = json.loads(fetch(f"https://api.github.com/repos/{REPO}/releases/latest"))
    tag = release["tag_name"]
    asset = next(a for a in release["assets"] if a["name"] == ASSET)
    url = f"https://github.com/{REPO}/releases/download/{tag}/{ASSET}"
    if asset["browser_download_url"] != url:
        raise ValueError("Unexpected release URL")
    data = fetch(url)
    if asset.get("digest") != "sha256:" + hashlib.sha256(data).hexdigest():
        raise ValueError("Missing or invalid SHA-256 checksum")
    path.write_bytes(data)
    return tag


def install(archive, dest, link):
    if dest.is_symlink() or (dest / "Audios").is_symlink():
        raise ValueError("Refusing to install through a symlink")
    if link.is_symlink() or link.exists():
        if not link.is_symlink() or link.readlink() != dest / "pulso":
            raise ValueError(f"Existing command at {link}. Nothing was replaced.")
    fresh = not (dest / "Audios").exists() and not (dest / "Pulso.json").exists()
    allowed = FILES | {"Audios/" + f for f in SAMPLES}
    with tarfile.open(archive, "r:gz") as package:
        members = {}
        total = 0
        for item in package:
            if item.isdir():
                continue
            name = item.name.removeprefix("Pulso/")
            total += item.size
            if (item.name != "Pulso/" + name or name not in allowed or name in members
                    or not item.isfile() or total > LIMIT):
                raise ValueError("Unexpected archive member")
            members[name] = item
        if "pulso" not in members:
            raise ValueError("Missing executable")
        dest.mkdir(parents=True, exist_ok=True)
        (dest / "Audios").mkdir(exist_ok=True)
        with tempfile.TemporaryDirectory(dir=dest) as temp:
            staged = Path(temp)
            for name, member in members.items():
                if name.startswith("Audios/") and not fresh:
                    continue
                target = staged / name
                target.parent.mkdir(exist_ok=True)
                with package.extractfile(member) as source, target.open("xb") as output:
                    shutil.copyfileobj(source, output)
                target.chmod(0o755 if name.endswith(".sh") or name == "pulso" else 0o644)
            for name in sorted(members, key=lambda n: n == "pulso"):
                if (staged / name).exists():
                    os.replace(staged / name, dest / name)
    link.parent.mkdir(parents=True, exist_ok=True)
    if not link.is_symlink():
        link.symlink_to(dest / "pulso")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="verify download only")
    args = parser.parse_args()
    if os.geteuid() == 0:
        sys.exit("Run as your normal user without sudo.")
    if sys.platform != "linux" or platform.machine() != "x86_64":
        sys.exit("This installer requires Linux x86_64.")
    root = Path.home() / ".local"
    dest = root / "share/pulso"
    link = root / "bin/pulso"
    with tempfile.TemporaryDirectory() as tmp:
        archive = Path(tmp) / ASSET
        version = download(archive)
        print(f"Verified Pulso {version}")
        if not args.check:
            install(archive, dest, link)
            print(f"Installed in {dest}. Start with {link}")


if __name__ == "__main__":
    try:
        main()
    except (OSError, ValueError, KeyError, StopIteration, tarfile.TarError) as exc:
        sys.exit(f"Installation failed: {exc or 'release asset unavailable'}")
