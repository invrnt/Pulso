let polling = false;
async function sync() {
  if (polling || !project || standalone || !$("pair").hidden) return;
  polling = true;
  try {
    const packet = await (
      await api(
        host ? "host" : "sync",
        host ? JSON.stringify({ active: state(), ready }) : undefined,
      )
    ).json();
    if (packet.rev !== rev && !pending && $("shade").hidden) await load();
    if (host) {
      for (const id of packet.commands || [])
        if (id === "stop" || packet.rev === rev)
          play(id).catch(() => say(translate("Unsupported audio")));
    } else {
      remote = packet.status?.active || {};
      if (!local && !packet.status?.ready)
        say(translate("Enable audio in the Windows panel."));
      else if (
        $("notice").textContent.startsWith(translate("Enable audio")) ||
        $("notice").textContent.startsWith(translate("Disconnected. You can"))
      )
        say(translate("Connected"));
    }
  } catch (e) {
    if (!local)
      say(
        translate(
          "Disconnected. You can play on this phone while the tab stays open.",
        ),
      );
  } finally {
    polling = false;
  }
}
async function qr() {
  $("connect").hidden = false;
  $("connect").onclick = () => {
    $("qr").hidden = false;
    refresh();
  };
  $("hide").onclick = () => ($("qr").hidden = true);
  $("refresh").onclick = () => refresh();
  $("route").onclick = () => refresh($("phoneIP").value.trim());
  async function refresh(phone = "") {
    $("code").hidden = true;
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
        $("address").textContent = card.Device + " · " + card.URL;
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
  key = key || sessionStorage.getItem("pulso");
  if (!key) {
    $("pair").hidden = false;
    return;
  }
  await load();
  sessionStorage.setItem("pulso", key);
  history.replaceState(null, "", location.pathname);
  if (host) await qr();
  if (!window.timer) window.timer = setInterval(sync, host ? 120 : 450);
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
