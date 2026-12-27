# CSIQ Audio 复盘工具

**让游戏里的声音，也能被看见。**

[English](README.md) · [Windows 安装包](https://github.com/627396566/CSIQ-Audio-Review-Tool/releases/latest/download/Install-CSIQ-Audio-Review-Tool.exe) · [免安装网页版](https://github.com/627396566/CSIQ-Audio-Review-Tool/releases/latest/download/CSIQ-Audio-Review-Tool-Web.zip) · [模型与实测结果](docs/MODEL.md) · [MIT](LICENSE)

打开一段 CS 双声道录音或录像，在画面上看声音字幕，在右侧查看声源方向，也可以静音逐条复盘。**两个下载包都内置了识别模型**，文件只在本机处理。

## 沙二实战演示

[![沙二 B 区回放。画面下方显示脚步、开枪和 C4 滴声，右侧扇形表示估计的声源方向。点击查看长版。](https://github.com/627396566/CSIQ-Audio-Review-Tool/releases/download/v1.1.0/Dust-II-Review-ZH.gif)](https://github.com/627396566/CSIQ-Audio-Review-Tool/releases/download/v1.1.0/Dust-II-Review-ZH.mp4)

[查看或下载 26 秒演示（MP4）](https://github.com/627396566/CSIQ-Audio-Review-Tool/releases/download/v1.1.0/Dust-II-Review-ZH.mp4) · [单独打开短演示（GIF）](https://github.com/627396566/CSIQ-Audio-Review-Tool/releases/download/v1.1.0/Dust-II-Review-ZH.gif)

这是一场真实的沙二比赛。我在 CS2 中播放 Demo，把裁掉玩家信息的画面和同一段双声道 WAV 一起导入。模型只读取录音。公开预览均为静音，拼接了两个片段，所以画面中的时间会跳转。

- **录音 00:18.84–00:19.80** 可以看出重叠枪声的难点。工具标出了后方的 AWP 和 AK-47。对照 Demo，这段交火还有 M4A1-S 开火，工具没有单独标出它的枪型。
- **录音 00:28–00:34** 可以看到脚步、C4 滴声、爆炸和连续开火。C4 滴声有字幕，方向证据不足时保留未知。

## 下载安装

| 任选一个版本 | 使用方法 |
| --- | --- |
| **[Windows x64 安装包（EXE）](https://github.com/627396566/CSIQ-Audio-Review-Tool/releases/latest/download/Install-CSIQ-Audio-Review-Tool.exe)** | 运行后选择 **安装**，从开始菜单打开 **CSIQ Audio Review Tool**。程序安装到当前 Windows 账户，通过浏览器打开。 |
| **[免安装网页版（ZIP）](https://github.com/627396566/CSIQ-Audio-Review-Tool/releases/latest/download/CSIQ-Audio-Review-Tool-Web.zip)** | 右键选择 **全部提取**，保留同一目录下的所有文件。双击 `zh.html` 打开中文界面，或打开 `index.html` 使用英文界面。无需启动服务器。 |

默认语言为英文，点击右上角的 **中文** 即可切换。Windows 安装包尚未签名，可在[发布页](https://github.com/627396566/CSIQ-Audio-Review-Tool/releases/latest)核对 SHA-256。已安装旧版时，请先用旧版对应的安装程序卸载，也可以把新版免安装包解压到新文件夹。

## 用自己的录音复盘

1. 播放 Demo 时录下**同一名听者的视角**。优先使用双声道 WAV，也可以直接选择 MP4 或 WebM，或者同时选择起点一致的 WAV 和录像。原始 `.dem` 需要先在游戏里播放。
2. 点击 **打开录音或录像**，或者直接把文件拖进页面。识别完成后会显示 **Soundprint 1**。点击 **下一条提示** 查看检测结果。画面字幕和方向图用相同的颜色、编号对应，默认静音。
3. 用分类筛选查看某类声音。**保存识别报告** 可导出 JSON，**保存声道报告** 可导出响度变化。下次同时打开原录音和配套 JSON 即可复查。

| 导入的文件 | 能查看的信息 |
| --- | --- |
| 双声道录音 | 声音类别、发声时相对听者的角度，证据充分时显示距离范围。正前方为 0°，正角度表示右侧。 |
| 带双声道音轨的录像 | 同步画面、可开关的声音字幕和声源方向。 |
| 录音和同步的 64 Hz 听者轨迹 CSV | 根据发声当时的坐标和朝向把方向投影到沙二网格上。可以添加正北朝上的 1024 × 1024 底图 PNG。 |

**需要留意**，自己的声音也会被标出，诱饵弹可能被识别成枪声。微弱声音可能漏检，前后方向也可能混淆。提示无法确认阵营、身份或某人此刻的位置。[实测说明](docs/MODEL.md)分开列出了单声源和复杂场景的表现。

**文件要求**为双声道 16 位 PCM WAV，44.1 或 48 kHz，最大 128 MiB。也支持浏览器能解码的双声道 FLAC、MP3、M4A、Ogg、Opus、MP4 和 WebM，最长 5 分钟，最大 180 MiB。有损压缩可能影响定位。详见[文件格式](docs/FORMAT.md)。

## 开发初衷

我最初做 CSIQ，是想开发一款 CS 的 Demo 分析工具，弄清楚选手在做出决定的那一刻，能掌握哪些信息。后来，当我看见脚步声和枪声出现在屏幕上时，忽然想到，这些提示或许也能让有听力障碍的朋友享受 CS 的乐趣。

我的人生目标，是通过发展科技，为更多的人带来幸福。如果这个项目能给使用它的人带来一点点帮助，我就会很开心。

随着 AI 的发展，越来越多的人能更轻松地把想象变成现实。感谢大语言模型的进步，让我有机会亲手做出这个过去只能在脑海里想象的项目。

## 源码和许可

[推理代码](web/recognize.js)使用 JavaScript。直接使用源码时，在本机打开 [web/index.html](web/index.html)，把 [Soundprint-1.csiq](https://github.com/627396566/CSIQ-Audio-Review-Tool/releases/latest/download/Soundprint-1.csiq) 与录音一起选入。两个发布包已经内置权重。校验方法见[构建与测试](docs/BUILD.md)。

原创代码及 Soundprint 1 推理权重采用 [MIT 许可证](LICENSE)。演示中的游戏画面权利归原权利人所有，请使用有权复盘的录音。Counter-Strike 是 Valve Corporation 的商标。本项目独立开发，未获得官方背书。
