#!/usr/bin/env bash
set -eu
read -rp 'IPv4 del celular en su Wi-Fi: ' phone
[[ $phone =~ ^(10\.|192\.168\.|172\.(1[6-9]|2[0-9]|3[01])\.)[0-9.]+$ ]] || { echo 'Usa una IPv4 privada.'; exit 1; }
route=$(ip -4 route get "$phone")
dev=$(awk '{for(i=1;i<NF;i++)if($i=="dev"){print $(i+1);exit}}' <<< "$route")
src=$(awk '{for(i=1;i<NF;i++)if($i=="src"){print $(i+1);exit}}' <<< "$route")
[[ $dev =~ ^[a-zA-Z0-9_.-]+$ && $dev != lo && $src =~ ^[0-9.]+$ ]] || { echo 'Comprueba la IP del móvil.'; exit 1; }
echo "Interfaz: $dev. Abre http://$src:8765/ en Chrome del móvil y usa el PIN actual."
if ! curl --noproxy '*' -fsS --max-time 3 "http://$src:8765/" | grep 'Pulso' >/dev/null; then
 echo 'Pulso no responde en el PC. Inicia ./pulso en otra terminal y vuelve a probar.'
 exit 1
fi
echo 'Pulso responde localmente. Esto no verifica que el teléfono pueda llegar al PC.'
if command -v ufw >/dev/null; then
 echo 'Comprueba el estado con sudo ufw status verbose'
 echo 'Solo si UFW está activo, en una red de confianza y con la interfaz correcta, puedes autorizar ese móvil:'
 rule="allow in on $dev from $phone to $src port 8765 proto tcp"
 echo "sudo ufw $rule"
 echo 'Para retirar el permiso:'
 echo "sudo ufw delete $rule"
fi
echo 'Si persiste el problema, comprueba VPN, red de invitados y aislamiento de clientes Wi-Fi.'
