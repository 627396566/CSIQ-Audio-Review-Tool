# CSIQ Audio Review Tool

**See the game through sound.**

[简体中文](README.zh-CN.md) · [Player source](web/index.html) · [File formats](docs/FORMAT.md) · [Build and test](docs/BUILD.md) · [MIT License](LICENSE)

CSIQ Audio Review Tool helps you analyze and visualize sound in Counter-Strike demos. Follow a round from one player’s perspective, even with the volume off. Compare the left and right channels of a recording, find similar sounds and, with a matching sound report, see where footsteps, gunfire or grenade interactions may have occurred.

## Download and install

Both downloads open the same player in your browser. Choose one.

| Download | How to start |
| --- | --- |
| **[Windows x64 installer (.exe)](https://github.com/627396566/CSIQ-Audio-Review-Tool/releases/latest/download/Install-CSIQ-Audio-Review-Tool.exe)** | Run the downloaded file and select **Install**. Open **CSIQ Audio Review Tool** from the Start menu. The installer sets it up for your Windows account. |
| **[Portable web player (.zip)](https://github.com/627396566/CSIQ-Audio-Review-Tool/releases/latest/download/CSIQ-Audio-Review-Tool-Web.zip)** | Choose **Extract All**, then open `index.html` in a desktop browser. Keep the extracted files together. No installation or server is required. |

English is the default. Select **中文** at the top right to switch languages. The Windows installer is unsigned. You can check both downloads against the SHA-256 hashes in the [release notes](https://github.com/627396566/CSIQ-Audio-Review-Tool/releases/latest).

## Why I built it

I started CSIQ to study Counter-Strike demos. I wanted to understand what a player could have known in the moment. When I saw footsteps and gunfire appear on screen, I wondered if these cues could help someone who is Deaf or hard of hearing enjoy the game, too.

My goal in life is to use technology to bring more happiness to more people. If this project makes even a small difference to someone who uses it, I’ll be glad I built it.

AI is making it easier for people to turn ideas into reality. I’m grateful for the advances in large language models that gave me the chance to build a project I once could only dream about.

## Review your first round

1. **Choose one recording.** Open or drag in a stereo WAV recorded from one player’s demo perspective. Use uncompressed 16-bit PCM at 44.1 or 48 kHz, up to 128 MiB. Start with the original file. The player cannot read a raw `.dem` file.
2. **Review a moment.** Playback starts muted. Use **Next cue** or **Previous cue** to pause on a sound, or choose a timestamp on the timeline. Pause and choose **Compare this moment** to find other parts of the recording with a similar acoustic pattern.
3. **Add context if available.** Select a matching CSIQ Audio 2.0 JSON report, the listener’s 64 Hz CSV and an optional north-up Dust II PNG. You can select the files together with the WAV. The grid also works without a map image.

## What the player shows

| Files you open | What you can review |
| --- | --- |
| Stereo WAV | Two waveforms, sudden changes in level, left/right balance, a similarity search and an exportable stereo report. |
| WAV and a matching sound report | The report’s time-stamped sound categories, estimated bearings and locations, including corrections. A category filter helps separate movement, weapons and other cues. |
| Additional listener CSV or Dust II PNG | Position and heading of the listener when a track is supplied. A map image can replace the coordinate grid. |

A WAV alone provides acoustic measurements. Sound names and map estimates come from an existing recognition report. The player checks the recording fingerprint and applies updates only as they become available. **Browse the entire round** opens a retrospective index. Similarity search also looks across the whole recording. Neither changes what the player displays for the current moment.

A marker describes a past sound. A direction without a distance appears as a sector. A missing cue can mean a sound was masked or missed. These estimates cannot establish a person’s identity, team or current location.

## Local use

The installed and portable players run in a desktop browser without a server, sign-in or network connection. Files stay on your device. **Close round** clears the working view. The player writes a report only when you choose to save one.

Keep the installer you used. To uninstall or replace an earlier build, run that build’s installer and select **Remove**. If you downloaded the source code instead of the portable ZIP, open `web/index.html` after extracting it.

## License

CSIQ Audio Review Tool is released under the [MIT License](LICENSE). Please keep the copyright and license notices with copies of the software.

This repository contains no recordings, game assets, player data or model weights. Please use material you have permission to review. CSIQ Audio is an independent project. Counter-Strike is a trademark of Valve Corporation. No affiliation or endorsement is implied.
