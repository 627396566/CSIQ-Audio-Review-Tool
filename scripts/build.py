"""Build local Windows and static web editions from a fixed list of first-party files."""
from __future__ import annotations

from hashlib import sha256
from pathlib import Path
from tempfile import TemporaryDirectory
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED
import argparse
import base64
import os
import subprocess
import sys

sys.dont_write_bytecode = True
from validate_repo import (ROOT, SOURCE, WEB, DOCS, SETUP, ARCHIVE, WEIGHTS, WEIGHTS_SHA,
                           MODEL_TAG, validate, require)

APP = "CSIQ Audio Review Tool.exe"
SOURCES = "CSIQ-Audio-Review-Tool-Source.zip"


def sha(data):
    return sha256(data).hexdigest()


def inventory(blobs):
    return "".join(sha(blobs[n])+" "+n+"\n" for n in sorted(blobs)).encode()


def archive(path, blobs):
    with ZipFile(path, "x") as z:
        for n in sorted(blobs):
            info = ZipInfo(n, (2026, 1, 1, 0, 0, 0))
            info.create_system = 0
            z.writestr(info, blobs[n], compress_type=ZIP_DEFLATED, compresslevel=9)
    with ZipFile(path) as z:
        require(z.namelist() == sorted(blobs), "Package contents differ")
        require(all(z.read(n) == data for n, data in blobs.items()), "Failed round-trip")


def windows(tmp, target, blobs):
    csc = Path(os.environ["WINDIR"]) / "Microsoft.NET/Framework64/v4.0.30319/csc.exe"
    require(csc.is_file(), "Windows x64 .NET Framework compiler required")
    folder = ROOT / "installer"

    def compile_cs(output, *args, gui=True):
        command = [str(csc), "/nologo", "/optimize+", "/codepage:65001", "/platform:x64",
                   "/r:System.Drawing.dll", "/r:System.Windows.Forms.dll", "/out:"+str(output)]
        if gui:
            command += ["/target:winexe", "/win32manifest:"+str(folder/"asInvoker.manifest"),
                        "/win32icon:"+str(tmp/"brand.ico")]
        subprocess.run(command + [str(a) for a in args], check=True, cwd=tmp)

    compile_cs(tmp/"Brand.exe", folder/"Icon.cs", gui=False)
    subprocess.run([str(tmp/"Brand.exe"), str(tmp/"brand.ico")], check=True, cwd=tmp)
    compile_cs(tmp/APP, folder/"Launcher.cs")
    blobs = {**blobs, APP: (tmp/APP).read_bytes()}
    app = tmp / "app.zip"
    archive(app, blobs)
    listing = inventory(blobs)
    (tmp/"inventory.txt").write_bytes(listing)
    version = """
internal static class VersionData {{
    internal static readonly string Edition = "ReviewTool";
    internal const string Name = "CSIQ Audio Review Tool";
    internal const string Release = "{release}";
    internal const long Bytes = {length}L;
    internal static readonly string[][] Packs = new string[][] {{new string[] {{"app","{checksum}"}}}};
}}
""".format(release=sha(listing), length=sum(map(len, blobs.values())), checksum=sha(app.read_bytes()))
    (tmp/"VersionData.cs").write_text(version, encoding="utf-8")
    compile_cs(target/SETUP, "/r:System.IO.Compression.dll", "/r:Microsoft.CSharp.dll",
               "/resource:"+str(app)+",app", "/resource:"+str(tmp/"inventory.txt")+",inventory",
               tmp/"VersionData.cs", folder/"Setup.cs")


def portable_files(source, weights):
    require(len(weights) == 814100 and weights[:8] == b"CSIQFIL1" and sha(weights) == WEIGHTS_SHA,
            "Expected the verified Soundprint 1 release weights")
    result = {n: source["web/"+n] for n in WEB}
    require(result["index.html"].count(MODEL_TAG) == 1, "Missing data slot")
    embedded = MODEL_TAG.replace(b"</script>", base64.b64encode(weights) + b"</script>")
    result["index.html"] = result["index.html"].replace(MODEL_TAG, embedded)
    result["zh.html"] = result["index.html"]
    return result


def build(dest, model):
    validate()
    require(os.name == "nt", "Use Windows x64")
    require(not dest.is_relative_to(ROOT), "Choose a new folder outside the source")
    require(not dest.exists() or (dest.is_dir() and not any(dest.iterdir())), "Use a new, empty output folder")
    dest.parent.mkdir(parents=True, exist_ok=True)
    src = {n: (ROOT/n).read_bytes() for n in SOURCE}
    require(model.is_file() and model.stat().st_size == 814100, "Invalid model size")
    weights = model.read_bytes()
    player = portable_files(src, weights)
    portable = {**player, "LICENSE":src["LICENSE"]}
    with TemporaryDirectory(prefix="csiq-review-tool-",dir=dest.parent) as name:
        tmp = Path(name)
        target = tmp / "review"
        target.mkdir()
        (target/WEIGHTS).write_bytes(weights)
        archive(target/ARCHIVE, portable)
        archive(target/SOURCES, src)
        for n, data in portable.items():
            (target/"Web").mkdir(exist_ok=True)
            (target/"Web"/n).write_bytes(data)
        windows(tmp,target,{**{"web/"+n:b for n,b in player.items()},**{n:src[n] for n in DOCS}})
        sums = "".join(sha((target/n).read_bytes())+"  "+n+"\n" for n in [SETUP,ARCHIVE,SOURCES,WEIGHTS])
        (target/"SHA256SUMS.txt").write_bytes(sums.encode("ascii"))
        dest.mkdir(exist_ok=True)
        for item in target.iterdir():
            item.rename(dest/item.name)
    print(sums, end="")


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("output", type=Path, help="A new folder outside the repository")
    cli.add_argument("--model", type=Path, required=True, help=WEIGHTS+" from GitHub Releases")
    args = cli.parse_args()
    build(args.output.resolve(), args.model.resolve())
