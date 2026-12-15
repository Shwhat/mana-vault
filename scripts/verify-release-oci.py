"""Validate an OCI archive without extracting or executing any layer."""
import hashlib
import json
import re
import sys
import tarfile

def verify(path, sha, version):
    if not re.fullmatch(r"[0-9a-f]{40}", sha):
        raise ValueError("Invalid source SHA")
    platforms = set()
    with tarfile.open(path, "r:*") as tar:
        def read(name):
            try:
                member = tar.getmember(name)
            except KeyError:
                member = tar.getmember("./" + name)
            if not member.isfile() or member.size > 8 * 1024 * 1024:
                raise ValueError("Unexpected metadata member: " + name)
            return tar.extractfile(member).read()
        def blob(desc):
            digest = desc["digest"]
            if not re.fullmatch(r"sha256:[0-9a-f]{64}", digest):
                raise ValueError("Invalid digest")
            data = read("blobs/sha256/" + digest[7:])
            if hashlib.sha256(data).hexdigest() != digest[7:]:
                raise ValueError("Metadata checksum mismatch")
            return json.loads(data)
        def walk(desc, depth=0):
            if depth > 4:
                raise ValueError("Unexpected nested index")
            data = blob(desc)
            if "manifests" in data:
                for child in data["manifests"]:
                    walk(child, depth+1)
                return
            cfg = blob(data["config"])
            plat = (cfg.get("os"), cfg.get("architecture"))
            if plat not in {("linux", "amd64"), ("linux", "arm64")} or plat in platforms:
                raise ValueError("Unexpected or duplicate platform: " + str(plat))
            labels = cfg.get("config", {}).get("Labels", {})
            if labels.get("org.opencontainers.image.revision") != sha or labels.get("org.opencontainers.image.version") != version:
                raise ValueError("Source or version label mismatch")
            platforms.add(plat)
        for desc in json.loads(read("index.json"))["manifests"]:
            walk(desc)
    if platforms != {("linux", "amd64"), ("linux", "arm64")}:
        raise ValueError("Both architectures are required")
    return sorted(platforms)

if __name__ == "__main__":
    print(verify(*sys.argv[1:]))
