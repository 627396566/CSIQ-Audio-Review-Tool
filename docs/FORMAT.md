# Inputs and timing

[English README](../README.md) · [中文说明](#文件和时间)

Open one recorded perspective at a time. With a WAV already open, add or remove companion files individually. Selecting a different WAV starts a new round and clears its companions. An invalid selection leaves the previous round in place.

| Input | Meaning | Limits |
| --- | --- | --- |
| WAV | One listener’s unmodified stereo PCM | RIFF little-endian, uncompressed format 1, signed 16-bit samples, 44,100 or 48,000 Hz, 20 ms minimum, 128 MiB maximum |
| JSON | A matching stereo or CSIQ Audio 2.0 report | UTF-8, up to 16 MiB and 25,000 messages |
| CSV | Optional listener pose, one row per 1/64 second in ascending order | UTF-8, up to 12 MiB, starts at zero |
| PNG | Optional north-up Dust II overview provided by the reviewer | 1024 × 1024, up to 8 MiB |

## Read a report

`csiq.personal-audio/1` is the existing single-listener report format. The required header carries `schema`, `receiver`, `sample_rate`, `pcm_sha256`, `seconds`, `analyzed`, `pose` and `events`. SHA-256 covers the original interleaved PCM data bytes, including any partial final frame of analysis. The WAV header is excluded. The hash checks that the audio matches. It cannot authenticate the author or prove that any label is correct.

- `stereo-onsets` reports describe rises in level. Each complete 20 ms block uses only that block and its past. The stereo difference is right minus left in dB. A level difference alone does not determine front/back, class or distance. The save button exports these measurements only, including when a recognition report is open.
- `audio-2.0` uses a 44.1 kHz recording and `personal-64hz` pose. Only compatible single-listener reports with unknown identity and team are accepted. Do not add other perspectives. The player reads existing estimates without generating new model labels.

Times are seconds from the start of the WAV. `observed` is the reported sound time. A cue is eligible at `available` and expires at `until`. A correction references a previous `key` using `replaces`. A cancellation withdraws the old cue at its own availability time. Searching or opening the full index is a separate retrospective action. Seeking back reconstructs the cue list for that point.

A reported `point` and optional `radius` describe a past sound estimate in game units. A sector shows direction only. Similar shots can share a visual label while their entries remain individually accessible in the history. The position of a person after the event is unknown.

## Listener track and map

The exact CSV header is `time_s,x,y,yaw_deg,vx,vy`. Times are multiples of 1/64, positions are in game units and velocities are in units per second. The player draws the last available sample and up to two seconds of past positions. It checks duration against the recording and, where possible, compares the listener coordinates to recorded observation origins with a 64-unit tolerance. This cannot establish the identity of the listener. Pair the files carefully.

In the fixed north-up 1024 px grid, pixel coordinates are `((x + 2476) / 4.4, (3239 - y) / 4.4)`. Check alignment before using a custom map. A direction marker’s drawn length has no distance meaning.

## Compare a moment

The comparison covers a 280 ms window around the selection. It compares the stereo spectral energy in 17 bands from 45 Hz to 20 kHz over 14 successive frames, using a windowed 1024-point FFT. Up to five similar, separated candidates are returned. A similarity score is not a class probability. Overlapping sounds may give misleading results.

## 文件和时间

每次只打开同一名听者的一段原始 WAV。上表列出了文件大小和格式限制。切换 WAV 会清除上一回合配套文件。报告使用 `csiq.personal-audio/1` 格式。指纹校验覆盖原始 PCM 字节，能核对录音是否配套，不能证明标签正确。保存的声道报告只包含声学测量。

时间从 WAV 起点开始计算。`observed` 表示发声时间，`available` 表示提示可用时间，`until` 表示到期时间。修正和撤销仅在送达时生效。拖回较早时刻会恢复当时的记录。整回合索引和相似片段搜索属于回顾操作，结果不会写入当前提示。

个人轨迹表头必须为 `time_s,x,y,yaw_deg,vx,vy`。时间从 0 起，每秒 64 行，速度单位为游戏单位每秒。轨迹长度须匹配录音，有观测原点时还会比对听者位置，容差为 64 游戏单位。轨迹展示仅使用当时及之前的样本。沙二底图须正北向、1024 × 1024 像素，请自行核对坐标对齐。圈表示报告提供的范围，扇形仅表示方向，标记不代表人物当前的位置。

比较功能按 280 毫秒窗口搜索频谱相似片段，最多返回五个候选。相似分数无法确认声音类型或发声者。重叠声音可能影响结果。
