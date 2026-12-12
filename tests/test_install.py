import io
import tarfile
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from scripts import install


class InstallTest(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.root = Path(folder.name)
        self.dest = self.root / "share/pulso"
        self.link = self.root / "bin/pulso"
        self.archive = self.root / "package.tar.gz"

    def package(self, *names):
        with tarfile.open(self.archive, "w:gz") as tar:
            for name in names:
                item = tarfile.TarInfo("Pulso/" + name)
                item.size = 3
                tar.addfile(item, io.BytesIO(b"new"))

    def run_install(self):
        install.install(self.archive, self.dest, self.link)

    def test_reinstall_preserves_data(self):
        self.package("pulso", "Audios/Bell.wav")
        self.run_install()
        self.assertEqual(self.link.read_bytes(), b"new")
        for file in ["Audios/Bell.wav", "Pulso.json"]:
            (self.dest / file).write_bytes(b"own")
        self.run_install()
        for file in ["Audios/Bell.wav", "Pulso.json"]:
            self.assertEqual((self.dest / file).read_bytes(), b"own")

    def test_invalid_member(self):
        self.package("pulso", "../evil")
        with self.assertRaises(ValueError):
            self.run_install()
        self.assertFalse(self.dest.exists())

    def test_existing_command(self):
        self.package("pulso")
        self.link.parent.mkdir()
        self.link.write_text("other")
        with self.assertRaises(ValueError):
            self.run_install()
        self.assertEqual(self.link.read_text(), "other")

    def test_checksum(self):
        info = b'{"tag_name":"v1","assets":[{"name":"Pulso-Omarchy-x86_64.tar.gz","browser_download_url":"https://github.com/invrnt/Pulso/releases/download/v1/Pulso-Omarchy-x86_64.tar.gz","digest":"bad"}]}'
        with patch.object(install, "fetch", side_effect=[info, b"bad"]):
            with self.assertRaisesRegex(ValueError, "SHA-256"):
                install.download(self.archive)
        self.assertFalse(self.archive.exists())

    def test_readme_checksums(self):
        import hashlib

        digest = hashlib.sha256(Path("scripts/install.py").read_bytes()).hexdigest()
        for name in ["README.md", "README.es.md"]:
            self.assertIn(digest, Path(name).read_text())
