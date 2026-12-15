import hashlib
import importlib.util
import io
import json
from pathlib import Path
import tarfile
import tempfile
import unittest
spec = importlib.util.spec_from_file_location("oci", Path(__file__).with_name("verify-release-oci.py"))
oci = importlib.util.module_from_spec(spec)
spec.loader.exec_module(oci)

class OCI(unittest.TestCase):
    def make(self, path, architectures=("amd64", "arm64"), sha="a"*40):
        with tarfile.open(path, "w") as tar:
            def add(name, content):
                entry = tarfile.TarInfo(name); entry.size = len(content)
                tar.addfile(entry, io.BytesIO(content))
            def blob(data):
                data = json.dumps(data).encode()
                digest = hashlib.sha256(data).hexdigest()
                add("blobs/sha256/"+digest, data)
                return {"digest":"sha256:"+digest}
            items=[]
            for arch in architectures:
                config=blob({"os":"linux","architecture":arch,"config":{"Labels":{"org.opencontainers.image.revision":sha,"org.opencontainers.image.version":"0.64.0"}}})
                items.append(blob({"config":config,"layers":[]}))
            add("index.json",json.dumps({"manifests":[blob({"manifests":items})]}).encode())
    def test_valid(self):
        with tempfile.TemporaryDirectory() as d:
            p=Path(d)/"oci.tar";self.make(p)
            self.assertEqual(len(oci.verify(p,"a"*40,"0.64.0")),2)
    def test_missing_or_wrong_source(self):
        with tempfile.TemporaryDirectory() as d:
            p=Path(d)/"oci.tar";self.make(p,("amd64",))
            with self.assertRaises(ValueError):oci.verify(p,"a"*40,"0.64.0")
            self.make(p,sha="b"*40)
            with self.assertRaises(ValueError):oci.verify(p,"a"*40,"0.64.0")
