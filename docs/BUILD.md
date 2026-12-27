# Build and test

[English README](../README.md) · [中文](#构建与测试) · [Model details](MODEL.md)

## Use the source

Open `web/index.html` locally in a desktop browser with Web Crypto and Canvas support. Choose the matching [Soundprint-1.csiq](https://github.com/627396566/CSIQ-Audio-Review-Tool/releases/download/v1.1.0/Soundprint-1.csiq) together with your recording. The source checkout uses a separate file. Without weights you can still review stereo levels or load compatible reports. The installer and portable ZIP already contain the weights. Neither package needs to contact a server.

## Build on Windows x64

Use Python 3.10 or newer, Node.js 22 or newer for tests and the x64 .NET Framework 4.x compiler. No external runtime packages, Python wheels or JavaScript dependencies are required. Save the weights beside the repository and check the SHA-256 in [MODEL.md](MODEL.md). In PowerShell, run the following from the repository root. Choose a fresh output directory.

```powershell
$env:CSIQ_MODEL = (Resolve-Path ..\Soundprint-1.csiq).Path
Get-FileHash -Algorithm SHA256 $env:CSIQ_MODEL
python scripts/validate_repo.py
node --test tests/audio.test.cjs
python -B scripts/build.py ..\Audio-Review-Tool-Build --model $env:CSIQ_MODEL
python -B tests/check_package.py ..\Audio-Review-Tool-Build
```

The model-dependent test needs `CSIQ_MODEL`. Without it the test runner reports a skip. The build fails if the file is missing, truncated or has an unexpected digest. The model loader verifies the bytes again before using the coefficients. Run package checks only on an installer you trust. They use a temporary directory and do not add shortcuts or modify an existing installation.

| Output | Contents |
| --- | --- |
| `Install-CSIQ-Audio-Review-Tool.exe` | Per-user installer with the local player, weights and documentation. Opens the browser through a small launcher. |
| `CSIQ-Audio-Review-Tool-Web.zip` | Extract together and open `index.html` or `zh.html`. An inert data block contains the same numeric weights in both entry pages. |
| `Soundprint-1.csiq` | Verified inference coefficients for a source checkout. |
| `CSIQ-Audio-Review-Tool-Source.zip` | Allowlisted source, documentation and tests. Weights, media, developer history and training data are excluded. |
| `SHA256SUMS.txt` | SHA-256 for the four files above. Executable metadata can vary by build. |

The installer is unsigned. The installation directory is `%LOCALAPPDATA%\Programs\CSIQ Audio Review Tool`. A Start menu shortcut is included and a desktop shortcut is optional. To remove a version, run the same installer again. A later build will refuse to overwrite an existing directory. Preserve your own files if any were added to it. The portable player can coexist in a separate folder.

## Manual checks

1. Start the local page without a network connection. Verify the English default, the Chinese switch, the initially muted player and keyboard seeking.
2. Open a stereo WAV without JSON. Expect **Soundprint 1**. Check that previous and next controls navigate cues. Save the sound report and reopen it with the same WAV. A mismatched recording must be rejected.
3. Load a video with stereo audio. Check the picture, sound captions and compass while seeking and playing. Then pair a video with a separate WAV sharing the same start time.
4. Try an optional listener CSV. Seek across a turn and confirm each past sector stays at its original position. Remove the CSV to return to relative bearings.
5. Cancel a long import. Close the round and verify that media playback stops. For installation checks, use the temporary test above.

## 构建与测试

直接使用源码时，在本机打开 `web/index.html`，同时选择 [Soundprint-1.csiq](https://github.com/627396566/CSIQ-Audio-Review-Tool/releases/download/v1.1.0/Soundprint-1.csiq) 和录音。没有权重时只能查看声道、相似片段或已生成的配套报告。发布的 Windows 版和免安装版均已内置权重。

在 Windows x64 上准备 Python 3.10 以上、Node.js 22 以上和 .NET Framework 4.x 的 64 位编译器。把权重放到仓库的同级目录，核对 [MODEL.md](MODEL.md) 中的 SHA-256，再从源码根目录执行上面的 PowerShell 命令。请将构建结果输出至新的空目录。未设置 `CSIQ_MODEL` 时，依赖真实权重的测试会显示跳过。

校验脚本只针对可信安装程序，在独立临时目录测试安装、冲突保护、保留用户改动和卸载，不改动现有安装或开始菜单。Windows 安装程序尚未签名。升级前请用原版本的安装程序卸载，或选用单独解压的免安装版。

建议断网打开页面，检查默认英文和中文切换、WAV 独立识别、保存和重载报告、错误录音配对拒绝、音画同步、字幕开关、地图扇形、取消识别及关闭回合。
