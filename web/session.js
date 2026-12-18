let polling = false,
  misses = 0,
  hostPalette = -1;
function followPalette(selected) {
  if (
    host ||
    local ||
    edit ||
    !$("shade").hidden ||
    pending ||
    !Number.isInteger(selected) ||
    !project.Banks[selected] ||
    hostPalette === selected
  )
    return;
  hostPalette = selected;
  if (index !== selected) {
    index = selected;
    render();
  }
}
async function sync() {
  if (polling || !project || standalone || !$("pair").hidden) return;
  polling = true;
  try {
    const packet = await (
      await api(
        host ? "host?wait=" + rev : "sync",
        host
          ? JSON.stringify({ active: state(), ready, bank: index })
          : undefined,
      )
    ).json();
    if (packet.rev !== rev && !pending && $("shade").hidden) await load();
    if (!adjusting && !pending && packet.rev === rev) {
      const level = packet.volume ?? project.Master;
      if (+$("master").value !== level) {
        $("master").value = level;
        volume();
      }
    }
    if (host) {
      $("pairState").textContent = packet.paired
        ? translate("Phone connected")
        : translate("Waiting for phone");
      for (const id of packet.commands || []) {
        if (id === "stop" || packet.rev === rev)
          play(id).catch(() => say(translate("Unsupported audio")));
      }
    } else {
      remote = packet.status?.active || {};
      followPalette(packet.status?.bank);
      if (!local && !packet.status?.ready)
        say(translate("Enable audio in the Windows panel."));
      else if (
        misses ||
        $("notice").textContent ===
          translate("Enable audio in the Windows panel.")
      )
        say(translate("Connected"));
    }
    misses = 0;
  } catch (e) {
    misses++;
    if (misses >= 3 && !local) {
      if (host)
        say(
          translate("Local control unavailable. Check that Pulso is running."),
        );
      else {
        remote = {};
        say(translate("Connection lost. Reopen the QR link or check Wi-Fi."));
      }
    }
  } finally {
    polling = false;
    if (!standalone && $("pair").hidden) {
      // The server holds the desktop request until the next command or heartbeat.
      if (host && !misses && !pending && $("shade").hidden) sync();
      else setTimeout(sync, misses ? 1000 : host ? 80 : 100);
    }
  }
}
async function qr() {
  $("connect").hidden = false;
  $("connect").onclick = () => {
    if (!ready) unlock();
    showDialog("qr");
    refresh();
  };
  $("hide").onclick = () => $("qr").close();
  $("refresh").onclick = () => refresh();
  $("route").onclick = () => refresh($("phoneIP").value.trim());
  async function refresh(phone = "") {
    $("code").hidden = true;
    $("firewall").hidden = true;
    $("next").hidden = true;
    $("address").textContent = translate("Looking for networks…");
    try {
      const cards = await (
        await api("qr?phone=" + encodeURIComponent(phone))
      ).json();
      if (!cards.length) {
        $("address").textContent = phone
          ? translate(
              "Check your phone’s private IPv4 address or choose Show all.",
            )
          : translate("No private IPv4 network found.");
        return;
      }
      let n = 0;
      function draw() {
        const card = cards[n];
        $("code").src = "data:image/png;base64," + card.PNG;
        $("code").hidden = false;
        $("address").textContent =
          card.Device + " · " + card.URL + " · PIN " + card.PIN;
        $("firewall").hidden = !card.Firewall;
        $("firewall").textContent =
          translate(
            "Trusted network with UFW only. Allow this phone, then revoke access after use.",
          ) +
          " " +
          card.Firewall;
        $("firewall").style.whiteSpace = "pre-line";
        $("next").textContent =
          translate("Switch network (") +
          (n + 1) +
          translate(" of ") +
          cards.length +
          ")";
      }
      draw();
      $("next").hidden = cards.length === 1;
      $("next").onclick = () => {
        n = (n + 1) % cards.length;
        draw();
      };
    } catch (e) {
      $("address").textContent = e.message;
    }
  }
}
let db;
function persist() {
  if (!db)
    return say(translate("Download another HTML copy to keep your changes."));
  try {
    const t = db.transaction("project", "readwrite");
    t.objectStore("project").put(project, location.pathname);
    t.oncomplete = () =>
      say(
        translate(
          "Saved in this browser. Download another copy to transfer your changes.",
        ),
      );
    t.onabort = () => say(translate("Out of space. Save an HTML copy."));
  } catch {
    say(translate("Download another HTML copy to keep your changes."));
  }
}
async function start() {
  if (standalone) {
    project = JSON.parse($("bundle").textContent);
    render();
    say(translate("Local playback · Save a new HTML copy after editing."));
    try {
      const r = indexedDB.open("pulso-local", 1);
      r.onupgradeneeded = () => r.result.createObjectStore("project");
      r.onsuccess = () => {
        db = r.result;
        const read = db
          .transaction("project")
          .objectStore("project")
          .get(location.pathname);
        read.onsuccess = () => {
          if (
            read.result &&
            confirm(translate("Restore changes saved in this browser?"))
          ) {
            project = read.result;
            render();
          }
        };
      };
    } catch {}
    return;
  }
  try {
    key = key || sessionStorage.getItem("pulso");
  } catch {}
  if (!key) {
    $("pair").hidden = false;
    return;
  }
  await load();
  try {
    sessionStorage.setItem("pulso", key);
  } catch {}
  history.replaceState(null, "", location.pathname);
  if (host) await qr();
  sync();
}
$("pair").onsubmit = async (e) => {
  e.preventDefault();
  try {
    key = await (await api("pair")).text();
    $("pin").value = "";
    await start();
  } catch (e) {
    fail(e);
  }
};
applyLanguage();
start().catch(fail);
