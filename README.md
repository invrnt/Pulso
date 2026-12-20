# Pulso

[Español](README.es.md) · [Releases](https://github.com/invrnt/Pulso/releases/latest) · [Builds](https://github.com/invrnt/Pulso/actions/workflows/build.yml) · [MIT](LICENSE)

Pulso is a portable soundboard for Linux and Windows. Put music cues, jingles and effects on a grid, then trigger them from the keyboard or a phone on the same network. Audio plays through the desktop browser. You can also export a single HTML file for offline playback on a phone.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/invrnt/Pulso/main/docs/dark.png">
  <img src="https://raw.githubusercontent.com/invrnt/Pulso/main/docs/desktop.png" alt="Pulso soundboard with four pads, playback modes and master controls">
</picture>

[Phone layout](https://raw.githubusercontent.com/invrnt/Pulso/main/docs/mobile.png) · [Pad editor](https://raw.githubusercontent.com/invrnt/Pulso/main/docs/editor.png)

Toggle the sun or moon to change themes. **Show more pads** reveals the unused slots. **Edit** shows every pad. Open **…** beside Edit for palette management and offline export. The bottom bar shows playback, volume, mute and **Stop all**. The interface follows the device’s reduced motion preference.

## Get Pulso

| Platform | Latest stable download | Start |
| --- | --- | --- |
| Linux x86_64, including Omarchy | [tar.gz](https://github.com/invrnt/Pulso/releases/latest/download/Pulso-Omarchy-x86_64.tar.gz) | Extract and run `./pulso` in the Pulso folder |
| Windows x86 or x64 | [ZIP](https://github.com/invrnt/Pulso/releases/latest/download/Pulso-Windows.zip) | Extract all files and run `Pulso.exe` |
| Android, standalone | [HTML in a ZIP](https://github.com/invrnt/Pulso/releases/latest/download/Pulso-Android.zip) | Extract and open the HTML in a browser that supports local JavaScript |

For remote control on Android, just scan the desktop QR code. You do not need the standalone download. The interface starts in English. Choose **Español** in the header to switch languages on that device.

## Install on Linux with one command

Run this in Bash as your regular user. Requires Python 3.9+, curl and sha256sum. [Review the installer](https://github.com/invrnt/Pulso/blob/v2.3.0/scripts/install.py).

```bash
(set -eu; f=$(mktemp); trap 'rm -f "$f"' EXIT; curl -fsSL --proto '=https' --proto-redir '=https' https://raw.githubusercontent.com/invrnt/Pulso/v2.3.0/scripts/install.py -o "$f"; echo "53c0b1a26c5ac1f520c2d6f929b1395b514b823f7276f1408c5554b40931223c  $f" | sha256sum -c - && python3 -I "$f")
```

The command checks the pinned installer against its SHA-256 before running it. The installer checks the latest stable archive against GitHub’s release digest and installs in `~/.local/share/pulso`. This trusts the repository and GitHub’s release metadata. Checksums are not independent signatures.

Start with `~/.local/bin/pulso`, or `pulso` if that directory is on your PATH. Close Pulso before running `pulso update`. This replaces only the executable and embedded UI. Run the installer again to refresh the documentation and helper scripts too.

**Already using a portable folder?** Run `./pulso update` there from v2.5.0 onward. The installer creates a separate installation and does not migrate your existing files. Back up `Pulso.json` and `Audios/` before moving them. See the [Omarchy guide](OMARCHY.md) for launcher integration and removal.

For v2.2 through v2.4 run `pulso --update` once. From v2.5 use `pulso update`. Prefix either command with `./` in a portable folder. Only downloading updates requires internet access.

## Remote control without internet

Join the phone’s hotspot from the computer or use the same Wi-Fi network. Open the QR link in the phone browser. If prompted, enter the PIN under the QR. The remote follows the desktop palette without downloading tracks. Keep the desktop tab open. For independent playback, export the offline HTML with audio before disconnecting.

On a touchscreen, hold the volume slider with one finger and tap sound pads with another.

In **Mix**, tap a playing recording again to stop just that track, even from another pad with the same audio. Tap again to start it from the beginning. The configured fade-out applies.

## First session

1. Keep the terminal and one desktop tab open. Click **Enable audio**. Try a sample pad and check the browser’s output device.
2. Select **Edit**, tap a pad, choose a WAV or MP3 and save. **Done** returns to playback. You can also right-click a pad.
3. Click **Pair phone**. Scan the code on the same trusted LAN or open the printed HTTP address and enter the PIN. To play directly on the phone, select **Play on this phone**.
4. **Stop all** or Escape silences the selected output. Ctrl+C in the terminal ends the session and invalidates the QR code.

**Use a trusted network.** Pulso listens on TCP 8765 on all IPv4 interfaces. HTTP is unencrypted. Paired devices can play, edit and download the entire collection. Keep the QR code, PIN and desktop link private. Never forward this port to the internet. See [security guidance](SECURITY.md).

## Working with sounds

- Start with 30 pads. Each of up to 32 palettes can have 1–120 pads. Drag in edit mode or choose **Move to** on a touchscreen.
- Assign a shortcut, icon, color, gain, fade times and looping per pad. **Mix** layers up to 12 voices. **Replace** fades or stops the previous cue. Tap a looping pad again to end it.
- **Palette settings** lets you exchange a palette as JSON or download all palettes as an offline HTML file. Offline changes stay separate. Download a new copy after editing if browser storage is unavailable.
- On first run Pulso reads `Audios/`. After the first save, `Pulso.json` contains the full project, including audio. Add new sounds through the editor. The limit is 64 MiB of JSON, roughly 47 MiB of audio. Use short clips.

## Compatibility and troubleshooting

Use a browser with Web Audio and modern JavaScript. The unsigned Windows build targets Windows 7 through 11 using Go 1.20.14 for legacy compatibility. Older Windows versions and their browsers no longer receive security fixes. Prefer a supported OS. Android file viewers sometimes block local HTML. Try opening the extracted file directly in Chrome.

If pairing times out, open **Connection timed out?** and enter the phone’s Wi-Fi IPv4 address. Check the resulting network, VPN routes, guest Wi-Fi isolation and firewall. If playback is delayed, keep the desktop tab visible.

## Development

See [CONTRIBUTING.md](CONTRIBUTING.md) for builds, tests and translations, and [CHANGELOG.md](CHANGELOG.md) for release notes. Pulso uses the [MIT license](LICENSE). The QR library has its [own license](QR-LICENSE.txt).
