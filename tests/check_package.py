"""Exercise only an isolated QA install, never the user's Start menu or actual install directory."""
from pathlib import Path
from tempfile import TemporaryDirectory
from zipfile import ZipFile
import argparse
import base64
import re
import subprocess
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from build import SOURCES, APP, sha, portable_files, WEIGHTS, WEIGHTS_SHA
from validate_repo import ROOT, SOURCE, DOCS, WEB, ARCHIVE, SETUP, RELEASE, require, validate


def check(folder):
    validate()
    checks = (folder / "SHA256SUMS.txt").read_text(encoding="ascii").splitlines()
    require(len(checks)==4, "Unexpected manifest length")
    for row, name in zip(checks, [SETUP, ARCHIVE, SOURCES, WEIGHTS]):
        require(row==sha((folder/name).read_bytes())+"  "+name, "Wrong SHA-256 for "+name)
    source = {n:(ROOT/n).read_bytes() for n in SOURCE}
    for name in ("README.md", "README.zh-CN.md"):
        for asset in (SETUP, ARCHIVE, WEIGHTS):
            link = f"]({RELEASE}/download/{asset})".encode()
            require(link in source[name] and (folder/asset).is_file(), "Missing download for "+name)
    print("PASS | English and Chinese download links match the built release assets")
    weights = (folder/WEIGHTS).read_bytes()
    require(sha(weights)==WEIGHTS_SHA, "Unexpected model digest")
    player = portable_files(source, weights)
    for lang in ("index.html", "zh.html"):
        embedded = re.findall(rb'id="model-data" type="application/octet-stream">([^<]+)</script>', player[lang])
        require(len(embedded)==1 and base64.b64decode(embedded[0], validate=True)==weights, "Bad embedded weights")
    print("PASS | public inference weights match in both languages")
    license_text = (ROOT/"LICENSE").read_bytes()
    for name, expected in ((SOURCES,source),(ARCHIVE,{**player,"LICENSE":license_text})):
        with ZipFile(folder/name) as z:
            require(z.read("LICENSE")==license_text, "Wrong license in "+name)
            require(z.namelist()==sorted(expected), "Wrong archive inventory")
            for n,b in expected.items():
                require(z.read(n)==b,"Unverified file "+n)
    require({f.name:f.read_bytes() for f in (folder/"Web").iterdir()}=={**player,"LICENSE":license_text},"Web copy differs")
    print("PASS | package hashes, source, browser files and MIT notices")
    with TemporaryDirectory(prefix="csiq-test-") as tmp:
        root=Path(tmp)
        install=root/"qa-Review 复盘工具"
        def run(action, status=0, dest=install):
            require(dest.parent==root, "QA must stay inside the temporary workspace")
            result=subprocess.run([str(folder/SETUP),"--qa-"+action,str(dest)],cwd=root,
                                  timeout=45, capture_output=True,creationflags=subprocess.CREATE_NO_WINDOW)
            require(result.returncode==status,
                    f"Unexpected result {action}: {result.returncode} {result.stderr[:400]!r}")

        run("install",3,root/"invalid")
        run("remove",5)
        run("install")
        expected = {**{"web/"+n:b for n,b in player.items()}, **{n:source[n] for n in DOCS}}
        installed={p.relative_to(install).as_posix():p.read_bytes() for p in install.rglob("*") if p.is_file()}
        require(set(installed)==set(expected)|{APP,".csiq-owner"}, "Unexpected installed content")
        require(all(installed[n]==data for n,data in expected.items()),"Installed files differ")
        require(installed[APP][:2]==b"MZ", "Launcher missing")
        require(installed.get("LICENSE")==license_text, "MIT notice missing from installed application")
        listing="".join(sha(installed[n])+" "+n+"\n" for n in sorted(installed) if n!=".csiq-owner").encode()
        require(installed[".csiq-owner"]==sha(listing).encode(), "Invalid installation receipt")
        run("install",5)
        run("remove")
        require(not install.exists(),"Clean removal failed")
        print("PASS | isolated installation, integrity, collision refusal and removal")
        run("install")
        owner=install/".csiq-owner"
        old=owner.read_bytes()
        owner.write_bytes(b"unowned")
        run("remove",5)
        require(all((install/n).read_bytes()==b for n,b in expected.items()),"Wrong owner protection")
        owner.write_bytes(old)
        (install/"user-note.txt").write_bytes(b"keep this")
        (install/"web/brand.svg").write_bytes(b"modified")
        run("remove")
        remain={p.relative_to(install).as_posix():p.read_bytes() for p in install.rglob("*") if p.is_file()}
        require(remain=={"user-note.txt":b"keep this","web/brand.svg":b"modified"},"Preservation failed")
        print("PASS | unrecognized version rejected, user files and edits preserved")


if __name__=="__main__":
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument("folder",type=Path,help="Output of scripts/build.py")
    check(cli.parse_args().folder.resolve())
