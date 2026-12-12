#!/usr/bin/env bash
set -eu
read -rp 'Phone Wi-Fi IPv4 address: ' phone
[[ $phone =~ ^(10\.|192\.168\.|172\.(1[6-9]|2[0-9]|3[01])\.)[0-9.]+$ ]] || { echo 'Enter a private IPv4 address.'; exit 1; }
route=$(ip -4 route get "$phone")
dev=$(awk '{for(i=1;i<NF;i++)if($i=="dev"){print $(i+1);exit}}' <<< "$route")
src=$(awk '{for(i=1;i<NF;i++)if($i=="src"){print $(i+1);exit}}' <<< "$route")
[[ $dev =~ ^[a-zA-Z0-9_.-]+$ && $dev != lo && $src =~ ^[0-9.]+$ ]] || { echo 'Check your phone IP address.'; exit 1; }
echo "Interface: $dev. Open http://$src:8765/ in Chrome on your phone and enter the current PIN."
if ! curl --noproxy '*' -fsS --max-time 3 "http://$src:8765/" | grep 'Pulso' >/dev/null; then
 echo 'Pulso is unreachable. Start ./pulso in another terminal and try again.'
 exit 1
fi
echo 'Pulso responds locally. This does not check access from your phone.'
if command -v ufw >/dev/null; then
 echo 'Check status with sudo ufw status verbose'
 echo 'Only on a trusted network with UFW enabled, check the interface before allowing your phone with'
 rule="allow in on $dev from $phone to $src port 8765 proto tcp"
 echo "sudo ufw $rule"
 echo 'To revoke access'
 echo "sudo ufw delete $rule"
fi
echo 'Check VPN routing, guest Wi-Fi and client isolation if the problem persists.'
