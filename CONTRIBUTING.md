# Contributing

Start with a small change and describe how you tested it. For behavior changes, include reproduction steps and a regression test. Never attach private recordings, session URLs, PINs, QR codes or real project exports.

## Build on Linux x86_64

Install current Go for Linux and set WINDOWS_GO to the absolute path of Go 1.20.14 for the legacy Windows target, Bash, tar, zip and Python 3.9+. From the repository root run:

    ./build.sh
    python3 -m unittest discover -s tests
    python3 -m pip install playwright
    python3 -m playwright install chromium
    python3 tests/smoke.py dist/pulso-linux-amd64

The build runs Go tests and vet, then writes release packages and SHA256SUMS to dist. The smoke test needs TCP 8765 free. Use a trusted development network. For optional QR decoding set TEST_QR=1 and install Pillow and zxing-cpp. Run gofmt on changed Go files and Prettier 3 on web files. No Node build is needed at runtime.

## Code map

- main.go starts the app. server.go handles pairing, network.go chooses interfaces, studio.go synchronizes state and project.go defines the saved format.
- web.go assembles the embedded assets into a single exportable page. The JavaScript files share a scope. Load state first and session last.
- web/index.html contains English labels. Wrap dynamic UI strings in translate() and add the English key and Spanish text to web/es.json. Keep user content untranslated. Run go test ./... to check coverage.
- scripts/install.py handles fresh Linux installs. update.go replaces only the running platform’s binary. If the installer changes, update the tagged URL and pinned digest in both READMEs.

## Release checklist

Review the diff, update CHANGELOG.md, and check the main build. Push a new vMAJOR.MINOR.PATCH tag on the reviewed commit. GitHub Actions tests and builds the packages and publishes them to Releases. Check the Linux installer and updater against the published assets. Never reuse a published tag.
