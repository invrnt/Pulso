# Pulso on Omarchy

[Español](OMARCHY.es.md) · [Install instructions](README.md)

Pulso runs as a regular user on x86_64 Linux. It uses xdg-open to start your preferred browser. If the browser does not open, copy the full PC address from the terminal. Keep it private.

## Launcher

After a command-line installation, run:

    cd ~/.local/share/pulso
    ./menu-omarchy.sh

For a portable copy, run the same script inside its extracted folder. Search for Pulso in your launcher. This optional step uses Python 3 to create a user desktop entry. Run the script again after moving a portable copy.

## Pairing

Keep the desktop tab visible and enable audio. For a timeout, try **Pair phone → Connection timed out?**. Enter the phone’s Wi-Fi IPv4 address and choose **Find network**. Open the new QR link over HTTP.

If needed, run `./diagnostico.sh` in the Pulso directory with the server running. It checks the route and local HTTP service. It prints suggested UFW commands without changing firewall rules. Review the interface and IP, and revoke temporary access when done.

## Removal

Close Pulso. Run `./menu-omarchy.sh --remove` if you created a launcher. For a command-line install, remove the symlink `~/.local/bin/pulso` after checking its target. Back up `Pulso.json` and `Audios/` before removing your installation directory. A portable copy can be moved as a single folder.

## Android hotspot

Join the hotspot on the computer and open a fresh QR code. If the connection times out, check `ip -4 route show default` on the computer. On a hotspot, the Wi-Fi route’s address after `via` is usually the phone. Verify it before entering it in the QR troubleshooting panel. For UFW users, the first suggested command allows that address and the second revokes access. Pulso never runs either command. If client isolation blocks traffic, switch to a network that permits local connections.
