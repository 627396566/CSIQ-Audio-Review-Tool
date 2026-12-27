# Build and test

[English README](../README.md) · [中文说明](#构建与测试)

For the web player, open `web/index.html` directly in a desktop browser with local file access, WAV playback, Web Crypto and Canvas support. There is no server or package manager. The application uses standard browser APIs. The Windows edition launches the same local page.

## Windows x64

Use Python 3.10 or newer, Node.js 22 or newer for tests, and the 64-bit .NET Framework 4.x compiler supplied with compatible Windows installations. No external Python or JavaScript packages are required. From the source root in PowerShell, use a new destination outside the source tree.

```powershell
python scripts/validate_repo.py
node --test tests/audio.test.cjs
python -B scripts/build.py ..\Audio-Review-Tool-Build
python -B tests/check_package.py ..\Audio-Review-Tool-Build
```

Only run package checks on a build you trust. They run the new installer against a temporary directory. The checks cover package contents, file hashes, owner verification, collision handling and preservation of changed or added files. They do not add shortcuts or change your existing installation.

- `Install-CSIQ-Audio-Review-Tool.exe` installs for the current user under `%LOCALAPPDATA%\Programs\CSIQ Audio Review Tool`. It creates a Start menu shortcut. A desktop shortcut is optional. Run that installer again to uninstall. Keep the installer for the corresponding build.
- `CSIQ-Audio-Review-Tool-Web.zip` contains the portable player. Extract all files together. Open `index.html` for English or `zh.html` for Chinese. The language switch works during review.
- `CSIQ-Audio-Review-Tool-Source.zip` contains the source, tests and documentation. Only explicitly named inputs enter the packages. Version control history and development data are excluded.
- `SHA256SUMS.txt` covers the three packages. Use `Get-FileHash -Algorithm SHA256` to compare them with a trusted copy of the checksums. The installer is unsigned. Build-time executable metadata can vary.

The source ZIP, portable player and Windows installation each include a copy of the [MIT License](../LICENSE).

## Manual checks

Confirm English on the first launch and switch to Chinese and back. Select a recording you have permission to review. Check that playback starts muted, the seek control accepts keyboard input, and the search finds similar segments where available. Try a mismatched report. It should leave the current recording intact. Add a compatible report and compare cues before and after an update. Close the round and verify that playback stops.

## 构建与测试

免安装版直接打开 `web/index.html`。Windows x64 安装包使用系统的 .NET Framework 4.x 编译器。准备 Python 3.10 以上和 Node.js 22 以上版本后，在源码根目录运行上方四条命令，输出到新的空目录。无需安装第三方依赖。

请只对自己信任的安装包执行测试。测试只使用临时文件夹，核验文件、重复安装保护、版本归属和卸载保留行为，不创建开始菜单或桌面快捷方式。安装版默认英文，右上角可切换中文。保留同版本安装程序，卸载时再次打开即可。免安装版解压后打开 `index.html` 或中文入口 `zh.html`。安装程序未签名。

源码包、免安装版和 Windows 安装目录均包含 [MIT 许可证](../LICENSE)。

实际使用时请检查静音、键盘跳转、相似片段、错配报告拦截、提示修正时间和关闭回合。录音请使用自己有权复盘的资料。
