# Files and timing

[English README](../README.md) · [中文](#文件和时间) · [Model card](MODEL.md)

The player accepts one recorded perspective. Opening a new recording starts a new review. Use **Add companion files** to attach a video, report, listener track or map to the current review. Remove a companion by clicking its chip. An invalid selection leaves the previous review intact.

| File | Meaning | Limits |
| --- | --- | --- |
| WAV | Preferred input, one listener’s stereo PCM | RIFF format 1, little-endian, signed 16-bit, 44,100 or 48,000 Hz, 20 ms minimum, 128 MiB maximum |
| FLAC, MP3, M4A, Ogg, Opus | Stereo audio decoded by the browser | Up to five minutes and 180 MiB. Decoder support varies. |
| MP4 or WebM | A picture with stereo audio, or an optional picture paired with separate audio | Up to 180 MiB. Five minutes alone, up to 780 s as a companion. Duration must agree with the recording within 0.3 s. |
| JSON | A single-listener report matching the recording | UTF-8, up to 16 MiB and 25,000 messages |
| CSV | Optional listener pose, one row every 1/64 s | UTF-8, up to 12 MiB, starts at zero |
| PNG | Optional user-provided north-up Dust II overview | 1024 × 1024, up to 8 MiB |
| .csiq | Soundprint 1 weights for a source checkout | Exactly 814,100 bytes and the pinned [SHA-256](MODEL.md). Both downloads embed the same bytes. |

A separate recording takes precedence over video audio. The picture follows the audio clock and its own sound is muted. Duration agreement alone cannot confirm identical start times. Select the same interval and perspective. Non-WAV inputs use the browser’s stereo decode at 48 kHz and 16-bit quantization. Re-encoding, decoder differences, stereo widening, added commentary or music can change the results. A mono track cannot support the spatial model.

## Read a report

The single-listener format is `csiq.personal-audio/1`. Its header includes `schema`, `receiver`, `sample_rate`, `pcm_sha256`, `seconds`, `analyzed`, `pose` and `events`. SHA-256 covers all interleaved PCM bytes, excluding the WAV header. A digest matches decoded audio. It cannot authenticate the author of a report or establish that an estimate is correct.

- **soundprint-1** is the bundled inference path. `pose` is null. Each cue contains a time, category, bilingual label and optional estimated bearing and range. `relative_deg` is signed clockwise from the listener’s facing direction at the sound time. Zero means straight ahead. `spread` is a display half-angle. `range_min` and `range_max`, when present, are game units. A null bearing carries no range. The model emits no player identity, team, world coordinate or tactical callout. `score` is a detector score, not a calibrated probability. The separate C4 tone test has no score.
- **stereo-onsets** describes changes in channel levels at 20 ms intervals. The stereo difference is right minus left in dB. **Save stereo report** exports these measurements independently of the recognition layer.
- **audio-2.0** is an optional existing report paired with 44.1 kHz PCM and `personal-64hz` pose. The player can display compatible point and radius estimates, bearings and corrections. Imported reports take display precedence. Remove the report chip to return to the estimates made from your recording.

All times are seconds from the recording start. `observed` is the sound time. `available` is the earliest time the cue can be shown. `until` ends its display. For Soundprint 1 the required right context is 160 ms. The final incomplete window stays unclassified. This delay describes audio evidence, independently of the time taken to load and process a file. A legacy `replaces` retires a previous `key` only when the correction arrives. Similar shots may share a marker. Individual observations remain in the history.

Seeking back rebuilds the as-of display. The overview waveforms, explicit **Browse the entire round** option and similarity search can use the full recording for review. None of them feeds the classifier.

## Listener track and map

Use the exact header `time_s,x,y,yaw_deg,vx,vy`. Time starts at 0 and advances by 0.015625 s. Coordinates are game units, yaw is degrees, velocity is game units per second. Supply one row per 64 Hz sample, within one row of the recording duration. The player uses the latest available pose, without interpolating toward the next one. For imported point reports it also checks listener origins within 64 units. The checks cannot confirm a listener’s identity.

Pixels on the 1024 px grid are `((x + 2476) / 4.4, (3239 - y) / 4.4)`. The direction on the grid is `relative_deg - yaw_deg` clockwise from right. Each sector is anchored to the pose at the original sound, even if the listener later turns. Only bounded sectors show distance. Custom backgrounds require manual alignment checks. There is no extrapolation of a person’s current position.

## 文件和时间

一次只复盘一个听者的录音。打开新录音会开始新的复盘。使用 **添加配套文件** 附加录像、报告、轨迹或底图，点击文件标签即可移除。文件未通过检查时保留当前复盘。

- 建议使用双声道 16 位 PCM WAV，44.1 或 48 kHz，20 毫秒起，最大 128 MiB。浏览器可以解码的双声道 FLAC、MP3、M4A、Ogg、Opus、MP4、WebM 可直接导入，最长 5 分钟，最大 180 MiB。其他格式解码为 48 kHz 双声道 16 位 PCM。压缩、混音和声道增强都可能影响结果。
- 同时选择录音和录像时，单独录音负责播放和识别，录像只提供画面。配套录像最长 780 秒，音画时长差不超过 0.3 秒。请自行确认起点和视角一致。
- **保存识别报告** 导出 `soundprint-1` 估计。**保存声道报告** 导出 `stereo-onsets` 的左右响度变化。兼容已有的 `audio-2.0` 单视角报告。报告优先展示，移除后可回到本机识别结果。JSON 最大 16 MiB，最多 25,000 条记录。按解码后 PCM 的 SHA-256 匹配，重新编码或更换解码器后指纹可能变化。
- `observed` 是发声时间，`available` 是最早可提示时间，`until` 是提示消失时间。Soundprint 1 需要额外 160 毫秒声音证据，末尾不足的窗口不生成标签。回退时按当时已送达的信息重建。整段波形、全回合索引和相似片段搜索用于复盘，不参与分类。
- `relative_deg` 以发声时听者的正前方为零，顺时针为正。`spread` 是扇形半角。`range_min` 和 `range_max` 表示距离范围，单位为游戏单位。分值未经概率校准。C4 滴声只标记时间和类别。
- 可选的听者 CSV 最大 12 MiB，表头为 `time_s,x,y,yaw_deg,vx,vy`，从零起每 0.015625 秒一行。只使用当时和此前的坐标。底图为正北朝上的沙二 PNG，1024 × 1024，最大 8 MiB。渐淡扇形只表示方向，有边界的扇形包含距离范围。声源估计保留在发声时的位置。
