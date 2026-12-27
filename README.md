# CSIQ Audio Review Tool

**See the game through sound.**

[简体中文](README.zh-CN.md) · [Windows installer](https://github.com/627396566/CSIQ-Audio-Review-Tool/releases/latest/download/Install-CSIQ-Audio-Review-Tool.exe) · [Portable player](https://github.com/627396566/CSIQ-Audio-Review-Tool/releases/latest/download/CSIQ-Audio-Review-Tool-Web.zip) · [Model and results](docs/MODEL.md) · [MIT](LICENSE)

Open a stereo recording or video of a Counter-Strike round. Follow the action with sound captions, a directional display and a timeline you can step through with the volume off. **Both downloads include the recognition model.** Your files stay on your device.

## Dust II in the player

[![A Dust II replay with gunfire and footsteps behind the listener, followed by C4 beeps and a grenade blast. The compass shows estimated bearings. Open the longer review.](https://github.com/627396566/CSIQ-Audio-Review-Tool/releases/download/v1.1.0/Dust-II-Review-EN.gif)](https://github.com/627396566/CSIQ-Audio-Review-Tool/releases/download/v1.1.0/Dust-II-Review-EN.mp4)

[Watch or download the 26-second review (MP4)](https://github.com/627396566/CSIQ-Audio-Review-Tool/releases/download/v1.1.0/Dust-II-Review-EN.mp4) · [Open the short loop (GIF)](https://github.com/627396566/CSIQ-Audio-Review-Tool/releases/download/v1.1.0/Dust-II-Review-EN.gif)

The clips show a real Dust II demo replayed in CS2. I paired the cropped picture with a stereo WAV from the same replay. The viewer ran on the WAV alone. The published previews are silent and show two excerpts, so the recording clock jumps between them.

- **00:18.84–00:19.80** on the recording clock shows why overlapping shots are tricky. The player picks up an AWP and an AK-47 behind the listener. The demo also records M4A1-S shots in that exchange. They do not get a separate weapon label here.
- **00:28–00:34** shows footsteps, C4 beeps, an explosion and a burst of fire. A beep gets a caption even when the direction is unknown.

## Download and install

| Choose one | Get started |
| --- | --- |
| **[Windows x64 installer (.exe)](https://github.com/627396566/CSIQ-Audio-Review-Tool/releases/latest/download/Install-CSIQ-Audio-Review-Tool.exe)** | Run the installer, choose **Install** and open **CSIQ Audio Review Tool** from the Start menu. It installs for your Windows account and opens in your browser. |
| **[Portable web player (.zip)](https://github.com/627396566/CSIQ-Audio-Review-Tool/releases/latest/download/CSIQ-Audio-Review-Tool-Web.zip)** | Choose **Extract All**. Keep the folder together and open `index.html` in a desktop browser. No installer or local server is needed. |

English is the default. Select **中文** to switch. The Windows installer is unsigned. Compare your download with the SHA-256 hashes in the [release](https://github.com/627396566/CSIQ-Audio-Review-Tool/releases/latest). If you installed an earlier version, run its original installer to remove it first, or extract the new portable player into a fresh folder.

## Review your own recording

1. Record **one perspective** during demo playback. A stereo WAV works best. You can also open a supported MP4 or WebM directly, or select a synchronized WAV and video together. Raw `.dem` files need to be replayed first.
2. Choose **Open recording** or drop the file into the player. Wait for **Soundprint 1**. Select **Next cue** to pause at the first detection. The captions and numbered compass markers share the same colors and numbers. Playback starts muted.
3. Use the filters to isolate sounds. **Save sound report** exports the estimates as JSON. **Save stereo report** exports level changes. Reopen the matching recording and JSON together to review a saved result.

| What you have | What you can see |
| --- | --- |
| Stereo audio | Sound type, estimated angle at the time of the sound, and a broad distance range when supported. Zero degrees is straight ahead. Positive angles are to the right. |
| Video with stereo audio | The same estimates alongside the recorded picture, with optional sound captions. |
| Audio and your synchronized 64 Hz listener CSV | Directions projected onto a Dust II grid from the listener’s position and heading at each sound. You can supply a north-up 1024 × 1024 map PNG. |

**Limits.** Your own sounds are included. Decoys can resemble real gunfire. The model can miss quiet sounds and confuse front with back. A cue cannot establish a player’s identity, team or present location. The [model card](docs/MODEL.md) separates isolated tests from crowded scenes.

**File support.** Stereo 16-bit PCM WAV at 44.1 or 48 kHz up to 128 MiB. Browser-supported stereo FLAC, MP3, M4A, Ogg, Opus, MP4 and WebM up to five minutes and 180 MiB. Lossy compression can affect spatial cues. See [file formats](docs/FORMAT.md) for details.

## Why I built it

I started CSIQ to study Counter-Strike demos. I wanted to understand what a player could have known in the moment. When I saw footsteps and gunfire appear on screen, I wondered if these cues could help someone who is Deaf or hard of hearing enjoy the game, too.

My goal in life is to use technology to bring more happiness to more people. If this project makes even a small difference to someone who uses it, I’ll be glad I built it.

AI is making it easier for people to turn ideas into reality. I’m grateful for the advances in large language models that gave me the chance to build a project I once could only dream about.

## Source and license

The [inference code](web/recognize.js) runs in JavaScript. To use a source checkout, open [web/index.html](web/index.html) locally and select [Soundprint-1.csiq](https://github.com/627396566/CSIQ-Audio-Review-Tool/releases/latest/download/Soundprint-1.csiq) together with your recording. The packaged editions already have these weights. [Build and test instructions](docs/BUILD.md) include the integrity checks.

The original code and Soundprint 1 inference weights are available under the [MIT License](LICENSE). Gameplay in the walkthrough remains the property of the respective rights holders. Use recordings you have permission to review. Counter-Strike is a trademark of Valve Corporation. This is an independent project with no official affiliation or endorsement.
