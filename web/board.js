async function api(path, data) {
  const response = await fetch("/" + path, {
    method: "POST",
    headers: { "X-Pulso": key, "X-Pin": $("pin").value },
    body: data,
  });
  if (response.status === 403) {
    $("pair").hidden = false;
    throw Error(translate("Pair again with the current PIN."));
  }
  if (response.status === 503)
    throw Error(translate("Open the Windows panel and enable audio."));
  if (!response.ok)
    throw Error(
      response.status === 409
        ? translate(
            "Another device changed this palette. Reloading the latest version.",
          )
        : response.status === 413
          ? translate("Collection exceeds 64 MiB.")
          : translate("Could not complete the operation (") +
            response.status +
            ").",
    );
  return response;
}
function download(name, data, type) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([data], { type }));
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
function saveOffline() {
  const encoded = JSON.stringify(project).replace(/</g, "\\u003c");
  download(
    "Pulso-offline.html",
    template.replace(
      /(<script id="bundle" type="application\/json">)[^]*?<\/script>/,
      (_, start) => start + encoded + "<\/script>",
    ),
    "text/html",
  );
}
function render() {
  index = Math.min(index, project.Banks.length - 1);
  $("board").hidden = false;
  $("pair").hidden = true;
  $("where").textContent = standalone
    ? translate("Offline")
    : host
      ? "Windows"
      : local
        ? translate("This phone")
        : translate("Windows remote");
  $("activate").hidden = !host || ready;
  $("local").hidden = host || standalone;
  $("local").textContent = local
    ? translate("Control Windows")
    : translate("Play on this phone");
  $("bank").innerHTML = "";
  project.Banks.forEach((b, i) => $("bank").add(new Option(b.Name, i)));
  $("bank").value = index;
  $("mode").value = project.Mix ? "1" : "0";
  $("master").value = project.Master;
  volume();
  $("pads").innerHTML = "";
  $("edit").className = edit ? "on" : "";
  $("edit").textContent = edit ? translate("Done") : translate("✎ Edit");
  bank().Pads.forEach((p, i) => {
    const b = document.createElement("button");
    b.className = "pad" + (p ? "" : " empty");
    b.draggable = edit;
    const label = document.createElement("span"),
      name = document.createElement("strong"),
      time = document.createElement("span"),
      bar = document.createElement("i");
    label.textContent =
      String(i + 1).padStart(2, "0") +
      (p
        ? "   " +
          p.Icon +
          (p.Loop ? " ↻" : "") +
          (p.Key ? "    [" + p.Key + "]" : "")
        : "");
    name.textContent = p ? p.Name : translate("＋ Assign");
    if (p && !durations.has(p)) {
      const media = new Audio();
      media.preload = "metadata";
      media.onloadedmetadata = () => {
        if (Number.isFinite(media.duration)) durations.set(p, media.duration);
        media.removeAttribute("src");
      };
      media.src = p.Audio;
    }
    if (p) {
      const c = p.Color || colors[i % 6];
      b.style.backgroundColor = c;
      if (
        parseInt(c.slice(1, 3), 16) * 0.3 +
          parseInt(c.slice(3, 5), 16) * 0.59 +
          parseInt(c.slice(5), 16) * 0.11 <
        145
      )
        b.style.color = "white";
    }
    b.append(label, name, time, bar);
    $("pads").appendChild(b);
    b.onclick = () => (edit || !p ? openEdit(i) : trigger(index + "-" + i));
    b.oncontextmenu = (e) => {
      e.preventDefault();
      openEdit(i);
    };
    b.ondragstart = (e) => {
      drag = i;
      e.dataTransfer.setData("text/plain", String(i));
    };
    b.ondragover = (e) => e.preventDefault();
    b.ondrop = (e) => {
      e.preventDefault();
      if (edit && Number.isInteger(drag)) swap(drag, i);
      drag = null;
    };
  });
}
function volume() {
  $("level").textContent = $("master").value + "%";
  if (master) master.gain.value = Number($("master").value) / 100;
}
async function load() {
  const r = await api("project"),
    data = await r.json();
  if (pending || !$("shade").hidden) return;
  project = data;
  rev = Number(r.headers.get("X-Revision"));
  render();
}
let saves = Promise.resolve();
function save() {
  render();
  if (standalone) {
    persist();
    return;
  }
  if (new Blob([JSON.stringify(project)]).size > 67108864) {
    alert(
      translate("Collection exceeds 64 MiB. Restoring the last saved version."),
    );
    rev = -1;
    return;
  }
  pending++;
  const data = JSON.stringify(project);
  saves = saves
    .then(async () => {
      const r = await api("save?rev=" + rev, data);
      rev = Number(await r.text());
      say(translate("Saved on Windows"));
    })
    .catch(async (e) => {
      fail(e);
      if (pending === 1) rev = -1;
    })
    .finally(() => pending--);
}
