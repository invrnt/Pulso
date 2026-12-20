"""Linux integration test. Requires Chromium and Python Playwright."""

from pathlib import Path
from tempfile import TemporaryDirectory
from subprocess import Popen
import os, shutil, sys
from playwright.sync_api import sync_playwright, expect

with TemporaryDirectory() as tmp, sync_playwright() as pw:
    base = Path(tmp)
    shutil.copytree("Audios", base / "Audios")
    binary = shutil.copy(sys.argv[1], base)
    proc = Popen(
        [binary], env=dict(os.environ, PULSO_NO_OPEN="1"), stdout=-1, text=True
    )
    try:
        proc.stdout.readline()
        url = proc.stdout.readline().split()[1]
        browser = pw.chromium.launch(
            args=["--no-proxy-server"],
            executable_path=os.getenv("CHROMIUM") or shutil.which("chromium"),
        )
        pc = browser.new_page()
        phone = browser.new_page(has_touch=True, viewport={"width": 390, "height": 790})
        errors = []
        for page in (pc, phone):
            page.on("pageerror", lambda e: errors.append(e))
            page.set_default_timeout(4000)
        pc.goto(url)
        expect(pc.locator("#activate")).to_have_text("Enable audio on Linux")
        pc.select_option("#language", "es")
        expect(pc.locator("#activate")).to_have_text("Activar audio en Linux")
        expect(pc.locator(".segments button")).to_have_text(["Reemplazar", "Mezclar"])
        pc.reload()
        expect(pc.locator("#language")).to_have_value("es")
        pc.select_option("#language", "en")
        if os.getenv("PULSO_SHOTS"):
            expect(pc.locator(".duration").first).to_contain_text("s")
            pc.screenshot(path="/tmp/desktop.png", animations="disabled")
        expect(pc.locator(".pad:visible")).to_have_count(8)
        pc.click("#morePads")
        expect(pc.locator(".pad:visible")).to_have_count(30)
        pc.click("#morePads")
        pc.click("#theme")
        expect(pc.locator("html")).to_have_attribute("data-theme", "dark")
        if os.getenv("PULSO_SHOTS"):
            pc.screenshot(path="/tmp/dark.png", animations="disabled")
        pc.reload()
        expect(pc.locator("html")).to_have_attribute("data-theme", "dark")
        if not os.getenv("TEST_QR"):
            pc.click("#activate")
        pc.click("#connect")
        expect(pc.locator("#code")).to_be_visible()
        if os.getenv("TEST_QR"):
            import base64, io, ipaddress, zxingcpp, http.client
            from PIL import Image

            src = pc.locator("#code").get_attribute("src")
            decoded = zxingcpp.read_barcode(
                Image.open(io.BytesIO(base64.b64decode(src.split(",")[1])))
            ).text
            assert decoded.split("#")[1] == url.split("#")[1]
            ip = decoded.split("/")[2].split(":")[0]
            conn = http.client.HTTPConnection(ip, 8765, timeout=3)
            conn.request("GET", "/")
            assert b"Pulso" in conn.getresponse().read()
            conn.request("POST", "/project", headers={"X-Pulso": decoded.split("#")[1]})
            assert conn.getresponse().status == 200
            conn.close()
            pc.locator("#qr summary").click()
            pc.fill(
                "#phoneIP",
                str(ipaddress.IPv4Address(int(ipaddress.IPv4Address(ip)) ^ 1)),
            )
            pc.click("#route")
            expect(pc.locator("#address")).to_contain_text(ip)
            expect(pc.locator("#code")).to_be_visible()
            print("QR, LAN, route OK")
        pc.click("#hide")
        media_requests = []
        phone.on(
            "request",
            lambda r: media_requests.append(r.url) if "/media/" in r.url else None,
        )
        phone.goto(
            decoded if os.getenv("TEST_QR") else url.replace("127.0.0.1", "localhost")
        )
        expect(phone.locator(".pad")).to_have_count(30)
        if os.getenv("PULSO_TEST_PALETTE"):
            # A large palette with two different, non-looping recordings.
            import json

            palette = json.loads(Path(os.environ["PULSO_TEST_PALETTE"]).read_text())
            palette["Pads"].insert(1, palette["Pads"][0])
            sample = base / "sample.json"
            sample.write_text(json.dumps(palette))
            pc.click("#mixMode")
            pc.set_input_files("#incoming", sample)
            phone.wait_for_function("index === 1", timeout=20000)
            size = phone.evaluate("JSON.stringify(project).length")
            assert size < 64000 and not media_requests
            assert pc.evaluate("bank().Pads.map(p=>p?.Name)") == phone.evaluate(
                "bank().Pads.map(p=>p?.Name)"
            )
            pads = phone.locator(".pad")
            pads.first.click()
            pc.wait_for_function("active[0]?.media.currentTime > 0.05")
            print(
                "Board characters",
                size,
                "duration",
                pc.evaluate("active[0].media.duration"),
            )
            for i in (0, 1):
                pads.first.click()
                pc.wait_for_function("!active.length")
                pads.nth(i).click()
                pc.wait_for_function(
                    f'active.length===1 && active[0].id==="1-{i}" && active[0].started'
                )
            pads.nth(2).click()
            pc.wait_for_function("active.length===2")
            pads.nth(1).click()
            pc.wait_for_function('active.length===1 && active[0].id==="1-2"')
            phone.click("#stop")
            pc.wait_for_function("!active.length")
            assert not media_requests and not errors, (media_requests, errors)
            print("OK large palette, remote Mix, repeated and aliased clips")
            browser.close()
            sys.exit()
        for width in [320, 390, 768, 844, 1024, 1440, 390]:
            phone.set_viewport_size({"width": width, "height": 790})
            assert phone.evaluate(
                "document.documentElement.scrollWidth <= innerWidth"
            ), width
        phone.select_option("#language", "es")
        if os.getenv("PULSO_SHOTS"):
            expect(phone.locator("#nowName")).to_have_text("Sin reproducción")
            expect(phone.locator(".duration").first).to_contain_text("%")
            phone.screenshot(path="/tmp/mobile.png", animations="disabled")
        phone.click("#edit")
        phone.locator(".pad").first.click()
        expect(phone.locator("#editor .primary")).to_have_text("Guardar")
        if os.getenv("PULSO_SHOTS"):
            phone.screenshot(path="/tmp/editor.png", animations="disabled")
        phone.fill("#name", "Test pad")
        phone.fill("#key", "A")
        phone.check("#loop")
        phone.click("#editor .primary")
        expect(pc.locator(".pad").first).to_contain_text("Test pad")

        phone.click("#edit")
        phone.locator(".pad").first.click()
        expect(pc.locator(".playing")).to_have_count(1)
        expect(pc.locator("#nowName")).to_have_text("Test pad")
        if os.getenv("PULSO_SHOTS"):
            pc.screenshot(path="/tmp/play.png", animations="disabled")
        phone.click("#stop")
        expect(pc.locator(".playing")).to_have_count(0)
        pc.keyboard.press("a")
        expect(pc.locator(".playing")).to_have_count(1)
        pc.click("#stop")
        expect(pc.locator(".playing")).to_have_count(0)
        # Keep finger one on the slider while finger two toggles a loop.
        cdp = phone.context.new_cdp_session(phone)
        slider = phone.locator("#master").bounding_box()
        pad = phone.locator(".pad").first.bounding_box()

        def point(box, finger, fraction=0.5):
            return dict(
                id=finger,
                x=box["x"] + fraction * box["width"],
                y=box["y"] + box["height"] / 2,
            )

        def touch(kind, *points):
            cdp.send(
                "Input.dispatchTouchEvent",
                dict(type="touch" + kind, touchPoints=list(points)),
            )

        start = point(slider, 1, 0.97)
        mid = point(slider, 1)
        cue = point(pad, 2)
        touch("Start", start)
        touch("Move", mid)
        pc.wait_for_function("Math.abs(master.gain.value - .5) < .05")
        touch("Start", mid, cue)
        expect(pc.locator(".playing")).to_have_count(1)
        touch("Move", point(slider, 1, 0.25), cue)
        pc.wait_for_function("Math.abs(master.gain.value - .25) < .05")
        touch("End", cue)
        touch("Move", start)
        pc.wait_for_function("master.gain.value > .95")
        touch("Start", start, cue)
        expect(pc.locator(".playing")).to_have_count(0)
        touch("End")
        phone.evaluate("saves")
        cdp.detach()
        for source, target in [(phone, pc), (pc, phone)]:
            for level in [36, 72, 100]:
                source.evaluate(
                    """level => {
                    const slider = document.getElementById("master");
                    slider.value = level;
                    slider.dispatchEvent(new Event("input"));
                }""",
                    level,
                )
                expect(target.locator("#level")).to_have_text(f"{level}%")
                assert abs(pc.evaluate("master.gain.value") - level / 100) < 0.001
            source.dispatch_event("#master", "change")
            source.evaluate("saves")
        pc.click("#mute")
        expect(phone.locator("#level")).to_have_text("0%")
        pc.click("#mute")
        expect(phone.locator("#level")).to_have_text("100%")
        pc.click("#mixMode")
        expect(phone.locator("#mixMode")).to_have_attribute("aria-pressed", "true")
        # Use a non-looping pad in Mix while the first pad loops.
        phone.locator(".pad").first.click()
        pc.wait_for_function("active.length === 1")
        pc.evaluate("""async () => {
            const id = index + "-1";
            await play(id);
            if (active.length !== 2) throw Error("Mix failed");
            await play(id);
            if (active.length !== 1 || active[0].id !== index + "-0")
                throw Error("Mix did not stop just the selected recording");
        }""")
        phone.click("#stop")
        pc.wait_for_function("!active.length")
        phone.click("main > details > summary")
        with phone.expect_download() as exp:
            phone.click("#export")
        palette = base / "one.json"
        exp.value.save_as(palette)
        phone.set_input_files("#incoming", palette)
        expect(pc.locator("#bank option")).to_have_count(2)
        phone.once("dialog", lambda d: d.accept("8"))
        phone.click("#settings summary")
        phone.click("#size")
        expect(phone.locator(".pad")).to_have_count(8)
        phone.click("#local")
        phone.locator(".pad").first.click()
        expect(phone.locator(".playing")).to_have_count(1)
        phone.click("#stop")
        expect(phone.locator(".playing")).to_have_count(0)
        with phone.expect_download() as download:
            phone.click("#settings summary")
            phone.click("#offline")
        path = base / "portable.html"
        download.value.save_as(path)
        proc.terminate()
        proc.wait()
        phone.context.set_offline(True)
        phone = browser.new_context(
            offline=True, viewport={"width": 390, "height": 790}
        ).new_page()
        phone.on("pageerror", lambda e: errors.append(e))
        phone.set_content(path.read_text())
        expect(phone.locator(".pad").first).to_contain_text("Test pad")
        phone.locator(".pad").first.click()
        expect(phone.locator(".playing")).to_have_count(1)
        phone.click("#stop")
        expect(phone.locator(".playing")).to_have_count(0)
        phone.select_option("#language", "es")
        expect(phone.locator("#stop")).to_contain_text("Detener todo")
        assert not errors, errors
        print("OK desktop, mobile, sync, remote loop, stop, offline playback")
        browser.close()
    finally:
        proc.terminate()
        proc.wait()
