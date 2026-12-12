#!/usr/bin/env bash
set -eu
cd -- "$(dirname -- "$(realpath -- "$0")")"
folder="${XDG_DATA_HOME:-$HOME/.local/share}/applications"
entry="$folder/pulso-local.desktop"
if [[ ${1:-} == --quitar || ${1:-} == --remove ]]; then
    if [[ -f $entry ]] && grep -qx 'X-Pulso-Local=true' "$entry"; then
        unlink "$entry"
    fi
    exit 0
fi
mkdir -p "$folder"
python3 - "$entry" "$PWD/pulso" <<'PY'
import pathlib,sys
entry=pathlib.Path(sys.argv[1])
if entry.exists() and 'X-Pulso-Local=true' not in entry.read_text().splitlines():
    sys.exit('Another entry already has this name.')
path=sys.argv[2]
if any(c in path for c in '\n\r'):
    sys.exit('Use a path without line breaks.')
for c in ['\\','"', '$', '`']:
    path=path.replace(c,'\\'+c)
path=path.replace('\\','\\\\').replace('%','%%')
entry.write_text(f'''[Desktop Entry]
Type=Application
Name=Pulso
Comment=Soundboard with phone control
Comment[es]=Paletas de sonidos y control desde el móvil
Exec="{path}"
Terminal=true
Icon=audio-x-generic
Categories=AudioVideo;Audio;
X-Pulso-Local=true
''')
PY
echo 'Find Pulso in the application launcher.'
