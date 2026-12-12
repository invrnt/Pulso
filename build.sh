#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
version=${1:-dev}
[[ "$version" == dev || "$version" =~ ^v[0-9]+\.[0-9]+\.[0-9]+$ ]] || exit 2
export CGO_ENABLED=0
go test ./...
go vet ./...
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
mkdir -p "$tmp/Pulso" "$tmp/windows" dist
flags="-s -w -X main.version=$version"
GOOS=linux GOARCH=amd64 go build -trimpath -ldflags="$flags" -o "$tmp/Pulso/pulso" .
env -u GOROOT GOOS=windows GOARCH=386 "${WINDOWS_GO:-go}" build -trimpath -ldflags="$flags" -o "$tmp/windows/Pulso.exe" .
for dest in "$tmp/Pulso" "$tmp/windows"; do
 cp README.md README.es.md LICENSE QR-LICENSE.txt "$dest/"
 mkdir "$dest/Audios"
 cp Audios/{Alert,Bell,Exit,Victory}.wav "$dest/Audios/"
done
cp OMARCHY.md OMARCHY.es.md diagnostico.sh menu-omarchy.sh "$tmp/Pulso/"
chmod 755 "$tmp/Pulso/"{pulso,*.sh}
"$tmp/Pulso/pulso" --export "$tmp/Pulso-Android.html"
cp "$tmp/Pulso/pulso" dist/pulso-linux-amd64
tar -czf dist/Pulso-Omarchy-x86_64.tar.gz -C "$tmp" Pulso
out="$PWD/dist"
(cd "$tmp/windows"; zip -qr "$tmp/Pulso-Windows.zip" .)
(cd "$tmp"; zip -q Pulso-Android.zip Pulso-Android.html -j Pulso/LICENSE)
cp "$tmp/"*.zip "$out/"
(cd dist; sha256sum pulso-linux-amd64 Pulso-Omarchy-x86_64.tar.gz Pulso-Windows.zip Pulso-Android.zip > SHA256SUMS)
