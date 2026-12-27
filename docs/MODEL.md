# Soundprint 1

[English README](../README.md) · [中文实测说明](#模型与实测结果) · [Inference source](../web/recognize.js) · [Report fields](FORMAT.md)

Soundprint 1 is a compact model built for reviewing one recorded stereo perspective. It uses no video pixels, identity, game events, other listeners, player coordinates or map information for classification or direction. The optional listener track is used only to draw the results. The public model was trained separately for this player. It does not reproduce every feature of earlier CSIQ Audio research systems.

## What you can infer

- Detection covers gunfire, individual steps, jumping, landing, reloading, grenade contacts, high-explosive blasts, flashbangs, smoke deployment, fire ignition, planting and defusing. A separate spectral test marks possible C4 beeps. The beeps do not yield a direction. Smoke and objective cues have limited validation. The drop and bullet-impact outputs are disabled.
- Shots can carry a tentative weapon label. The vocabulary is AK-47, M4A4, M4A1-S, Glock-18, USP-S, AWP, Desert Eagle, MP9, MAC-10, Galil AR, FAMAS, P250, Tec-9, Five-SeveN and P2000. Other or uncertain shots stay generic. Decoy gunfire can produce the same label.
- The compass is relative to the listener at the sound time. The displayed wedge is a visual uncertainty indicator. Neither its width nor the detector score is a calibrated confidence interval. A broad distance interval, in game units, is optional. Weak stereo cues can leave direction and range blank.
- Single sounds can overlap on screen. At one 10 ms step, at most one neural transient and one independent beep are emitted. A rapid burst or two simultaneous shots can merge. A detected sound can be the listener’s own. The model cannot track identities, infer allegiance, triangulate a precise position from one recording or establish where a person is now.

## How the player works

The player checks the local model against a pinned SHA-256 before interpreting any coefficients. It uses a 20 ms Hann window, 10 ms hop and a 1,024-point FFT, retaining the stereo power and interchannel phase. The event network has five temporal convolution blocks, 80 channels and dilations 1, 1, 2, 4 and 5. It receives 64 features and outputs 14 event scores and 16 weapon logits. A separate network reads 72 bands of stereo evidence over 50 ms and predicts 24 circular direction bins. A third network adds level and category features for five distance bins. Adjacent bins can be combined into a broad estimate.

Each eligible cue needs 130 ms of right context, 20 ms to check the local peak and the final 10 ms half-window. The cue becomes eligible at sound time plus 160 ms. The classifier cannot see samples beyond this cutoff. The waveform, retrospective search and complete index are separate from inference.

The 814,100-byte file consists of the eight ASCII bytes `CSIQFIL1` followed by 203,523 little-endian float32 values. It contains the event, direction and distance layers, each with bias followed by output-major coefficients. Batch normalization is folded into these values. No executable objects, optimizer, filenames, event logs, audio samples or raw templates are in the weight file.

```text
SHA-256  f52ee563a21b7b5fa7453e04b553fbfdd7c3b4feef80bc7428a47ccfc8c22752
```

## Controlled evaluation

The training material consists of controlled in-game recordings. No professional-match corpus, user match from the walkthrough or pre-trained external model was used for fitting. The inventory contained 8,605 training, 1,558 development and 1,596 test clips. It included spatial probes. Repeated takes were grouped by trial for individual controls, and the existing capture splits were retained for mixed scenarios.

Thresholds were selected on development recordings. For the end-to-end test we removed 348 spatial probes that only have reference positions and eight all-zero silent clips whose PCM also occurred in other splits. Only the silent buffers shared exact PCM fingerprints across splits. The remaining **1,240 clips** comprise 552 individual or control trials and 688 mixed trials. The same recordings were evaluated at their native 48 kHz and resampled to 44.1 kHz. These two columns are paired checks, not two independent datasets.

Each reference is paired once with a same-class detection, in order of smallest timestamp error within 80 ms. Direction uses the smallest circular difference. Range coverage counts intervals containing the reference distance. The reference log records actions, including actions masked by other sounds. Some controls are selected for audible evidence. These measurements describe the test conditions. They cannot establish a general in-match accuracy or the percentage of all audible sounds recovered.

| Task | Reference marks | Matched at 48 kHz | Matched at 44.1 kHz | Directions within 25° / issued at 48 kHz |
| --- | ---: | ---: | ---: | ---: |
| Individual or control trials, shots | 207 | 200 (96.6%) | 202 (97.6%) | 200 / 200 |
| Steps | 379 | 370 (97.6%) | 370 (97.6%) | 365 / 370 |
| Landings | 66 | 66 | 66 | 66 / 66 |
| Jumps | 46 | 12 | 9 | 12 / 12 |
| Reloads | 42 | 42 | 42 | 42 / 42 |
| Grenade contacts | 57 | 56 | 56 | 36 / 36 |
| Mixed trials, shots | 12,219 | 7,827 (64.1%) | 7,819 (64.0%) | 4,201 / 5,461 |
| Mixed trials, landings | 78 | 69 | 70 | 54 / 59 |
| Mixed trials, grenade contacts | 20 | 5 | 6 | 5 / 5 |

**Read the denominators carefully.** The direction column includes only paired detections with both a direction and a known reference bearing. The fixed-angle controls are deliberately simple and reuse acoustic conditions. In mixed scenes, only **4,201 of 10,404** non-self shot references were both matched and localized within 25° at 48 kHz. When several shots coincide, nearest-time alignment cannot reliably tell which one was heard.

At 48 kHz, 7,827 of 7,863 mixed-scene shot cues had a matching reference. Of 3,797 matched mixed shots with both a comparable direction and a distance estimate, 3,360 ranges contained the reference distance. Among 389 step cues on the individual/control set, 370 matched a reference. Reloads produced 77 cues for 42 marked actions, so multiple sounds during a reload can count separately. The individual/control set produced 305 gunfire cues, including 98 on decoy trials. The mixed recordings lack complete footstep labels. No mixed footstep rate is reported.

The JavaScript receiver took about 71 seconds of summed inference time for 7,674.5 seconds of 48 kHz test audio on the development PC under Node.js. This excludes decoding, file I/O and the browser UI. It is not a device-independent timing guarantee. Training recordings and game media are not distributed. The public tests cover the receiver and format boundaries, not reproduction of the private evaluation corpus.

## 模型与实测结果

Soundprint 1 是为复盘工具单独训练的轻量模型。识别和相对定位只读一名听者的双声道录音。画面用于对照，个人轨迹只用于发声时刻的地图投影。权重包含 203,523 个浮点参数，共 814,100 字节。文件结构和 SHA-256 见上文。

模型可标出枪声、单步、起跳、落地、换弹、投掷物碰撞、爆炸、闪光、烟雾、起火、下包和拆包声音。C4 滴声由独立频谱检测器标记，方向保留未知。烟雾和目标交互的验证样本少。掉落和弹着独立输出未启用。枪型只在证据较强时出现。诱饵弹可能得到相同标签。

时间窗为 20 毫秒，每 10 毫秒计算一次。声音分类、方向和距离分别由三个网络完成。每条提示在发声时间加 160 毫秒后才允许展示。分值和扇形宽度未经概率校准。短时间内的重叠声可能合并，模型也无法排除本人的声音或判断阵营。

受控录音按训练、开发和测试分组。留出集去掉 348 段仅供空间探测的样本及 8 段跨组重复的全零静音后，剩下 1,240 段。上表两列分别在同一批录音的 48 和 44.1 kHz 版本上测量。每个参考事件只和正负 80 毫秒内最接近的同类提示配对一次。实际发生的动作可能被其他声音掩盖，部分单声源样本事先筛过可听性，结果不能直接当作实战准确率。

48 kHz 下，单声源和对照组的 207 个开枪标记中命中 200 个，379 个脚步标记中命中 370 个。该组总计 305 条枪声提示，其中 98 条来自诱饵弹试验。46 个起跳标记只命中 12 个。42 次换弹产生了 77 条提示，可能重复。

混合场景的 12,219 个开枪标记中命中 7,827 个。5,461 条提示同时有方向和可核对的参考角度，其中 4,201 条误差在 25° 以内。以全部 10,404 个非自身开枪标记为分母，同时匹配且角度误差在 25° 内的比例约为 40.4%。只有部分事件能给出距离，这部分中 3,360 / 3,797 的估计范围包含参考距离。混合场景缺少完整脚步标注，暂不报告多人脚步命中率。

代码和前向推理权重公开。原始实验录音、训练存档和比赛数据保留在本机。公开测试可以检查代码和数据契约，无法仅凭源码复现这批录音的实测分数。
