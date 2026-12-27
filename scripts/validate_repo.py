"""Check the CSIQ Audio Review Tool distribution. No game, recordings or credentials are needed."""
from __future__ import annotations

from html.parser import HTMLParser
from pathlib import Path
import re
import subprocess

ROOT = Path(__file__).resolve().parents[1]
SETUP = "Install-CSIQ-Audio-Review-Tool.exe"
ARCHIVE = "CSIQ-Audio-Review-Tool-Web.zip"
RELEASE = "https://github.com/627396566/CSIQ-Audio-Review-Tool/releases/latest"
WEIGHTS = "Soundprint-1.csiq"
WEIGHTS_SHA = "f52ee563a21b7b5fa7453e04b553fbfdd7c3b4feef80bc7428a47ccfc8c22752"
MODEL_TAG = b'<script id="model-data" type="application/octet-stream"></script>'
RELEASE_LINKS = {RELEASE} | {f"{RELEASE}/download/{name}" for name in (SETUP, ARCHIVE, WEIGHTS)}
DEMO = RELEASE.removesuffix("latest") + "download/v1.1.0/Dust-II-Review-"
WEB = ("index.html", "brand.svg", "styles.css", "home.js", "audio.js", "similar.js", "map.js", "recognize.js", "recording.js", "player.js")
DOCS = ("LICENSE", "README.md", "README.zh-CN.md", "docs/FORMAT.md", "docs/BUILD.md", "docs/MODEL.md")
SOURCE = (*DOCS, ".gitignore", ".gitattributes",
          "installer/Launcher.cs", "installer/Setup.cs", "installer/Icon.cs", "installer/asInvoker.manifest",
          "scripts/validate_repo.py", "scripts/build.py", "tests/audio.test.cjs", "tests/check_package.py",
          *("web/" + name for name in WEB))


def require(ok, message):
    if not ok:
        raise ValueError(message)


class Page(HTMLParser):
    def __init__(self):
        super().__init__()
        self.keys, self.ids, self.refs, self.files = [], set(), set(), set()
        self.policy = ""

    def handle_starttag(self, tag, items):
        attrs = dict(items)
        if tag == "html":
            require(attrs.get("lang") == "en", "English must be the default")
        if tag == "meta" and attrs.get("http-equiv") == "Content-Security-Policy":
            self.policy = attrs["content"]
        if "id" in attrs:
            require(attrs["id"] not in self.ids, "Repeated element id")
            self.ids.add(attrs["id"])
        if "data-copy" in attrs:
            self.keys.append(attrs["data-copy"])
        for key in ("src", "href", "action", "poster", "data"):
            if key not in attrs:
                continue
            value = attrs[key]
            if value.startswith("#"):
                self.refs.add(value[1:])
            else:
                require(value in WEB, "Unexpected asset " + value)
                self.files.add(value)
        require(tag not in {"object", "embed", "iframe", "base", "form"}, "Unexpected HTML element")
        require(not any(name.startswith("on") for name in attrs), "Inline handler")


def validate():
    root = ROOT
    require(len(SOURCE) == len(set(SOURCE)), "Repeated package path")
    for relative in SOURCE:
        p = root / relative
        require(p.is_file() and not p.is_symlink() and p.resolve() == p, "Missing or linked file " + relative)
        raw = p.read_bytes()
        require(len(raw) < 150000 and b"\x00" not in raw, "Unexpected binary file " + relative)
        text = raw.decode("utf-8")
        require(not re.search(r"(?i)(?:[a-z]:[\\/]users[\\/]|[a-z]:[\\/]desktop[\\/]|\x2d{5}BEGIN .{0,20}PRIVATE KEY\x2d{5}|gh[pousr]_[a-zA-Z0-9]{30,})", text),
                "Local path or secret in " + relative)
        if relative.startswith("web/"):
            require(not re.search(r"(?i)\b(?:fetch|XMLHttpRequest|WebSocket|EventSource|sendBeacon|RTCPeerConnection|"
                                  r"getUserMedia|getDisplayMedia|MediaRecorder|mediaDevices|localStorage|indexedDB|"
                                  r"serviceWorker|innerHTML|insertAdjacentHTML|eval)\b|@import|url\s*\(\s*['\"]?https?://",text),
                    "Unexpected browser API in " + relative)
    if (root / ".git").exists():
        paths = set(subprocess.check_output(["git", "ls-files", "-z"], cwd=root).decode().split("\0")) - {""}
        require(paths.issubset(SOURCE), "Review unexpected tracked files " + str(paths - set(SOURCE)))
    notice = (root / "LICENSE").read_text(encoding="utf-8")
    require(notice.startswith("MIT License\n") and "Copyright (c)" in notice
            and "Permission is hereby granted" in notice and "THE SOFTWARE IS PROVIDED" in notice
            and "[year]" not in notice and "[fullname]" not in notice, "Check the MIT license notice")
    html = (root / "web/index.html").read_text(encoding="utf-8")
    home = (root / "web/home.js").read_text(encoding="utf-8")
    require(html.encode().count(MODEL_TAG) == 1, "The source must not contain embedded weights")
    require(WEIGHTS_SHA in (root / "web/recognize.js").read_text(encoding="utf-8"), "Inconsistent model version")
    page = Page()
    page.feed(html)
    require("connect-src 'none'" in page.policy and "object-src 'none'" in page.policy, "Check file-only policy")
    require(page.refs.issubset(page.ids), "Broken link " + str(page.refs - page.ids))
    require(page.files == set(WEB) - {"index.html"}, "Asset list differs")
    for key in page.keys:
        require(re.search(r"\b"+re.escape(key)+r":'[^']+'", home), "Missing Chinese string " + key)
    require("CSIQ Audio Review Tool" in html and "CSIQ Audio 复盘工具" in home, "Product localization")
    for name, story, phrases in [
        ("README.md", html, ["CSIQ Audio Review Tool", "See the game", "through sound.", "Deaf", "large language models", "happiness"]),
        ("README.zh-CN.md", home, ["CSIQ Audio 复盘工具", "让游戏里的声音，", "也能被看见。", "有听力障碍", "大语言模型", "幸福"])
    ]:
        text = (root / name).read_text(encoding="utf-8")
        require("](LICENSE)" in text and "MIT" in text, "Missing license link in " + name)
        require(all(p in text and p in story for p in phrases), "Check author story in " + name)
        targets = set(re.findall(r"\]\(([^)]+)\)", text))
        language = "EN" if name == "README.md" else "ZH"
        expected = RELEASE_LINKS | {DEMO + language + ext for ext in (".mp4", ".gif")}
        require(expected <= targets, "Missing or incorrect release link in " + name)
        for target in targets - expected:
            require(target.split("?")[0] in SOURCE, "Broken link " + target)
    print(f"OK | {len(SOURCE)} source files | {len(WEB)} web files | {len(set(page.keys))} localized text keys")


if __name__ == "__main__":
    validate()
