async function api(path, data) {
  const abort = new AbortController();
  const timeout = setTimeout(
    () => abort.abort(),
    /^(save|project)/.test(path) ? 90000 : 6000,
  );
  let response;
  try {
    response = await fetch("/" + path, {
      method: "POST",
      headers: { "X-Pulso": key, "X-Pin": $("pin").value },
      body: data,
      signal: abort.signal,
    });
  } finally {
    clearTimeout(timeout);
  }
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
async function exportProject() {
  if (standalone) return project;
  await saves;
  const response = await api("project");
  if (Number(response.headers.get("X-Revision")) !== rev)
    throw Error(
      translate(
        "Another device changed this palette. Reloading the latest version.",
      ),
    );
  return response.json();
}
async function saveOffline() {
  const encoded = JSON.stringify(await exportProject()).replace(
    /</g,
    "\\u003c",
  );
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

  $("bankName").textContent = bank().Name;
  $("replaceMode").setAttribute("aria-pressed", String(!project.Mix));
  $("mixMode").setAttribute("aria-pressed", String(!!project.Mix));
  $("edit").setAttribute("aria-pressed", String(edit));
  let last = bank().Pads.length - 1;
  while (last >= 0 && !bank().Pads[last]) last--;
  const limit = compact.matches
    ? Math.max(4, Math.ceil((last + 1) / 2) * 2)
    : Math.max(8, Math.ceil((last + 2) / 4) * 4);
  const extra = bank().Pads.length - limit;
  $("morePads").hidden = edit || extra <= 0;
  $("morePads").setAttribute("aria-expanded", String(expanded));
  $("morePads").lastElementChild.textContent = expanded
    ? translate("Show fewer")
    : translate("Show more pads") + " (" + extra + ")";

  if (!adjusting) $("master").value = project.Master;
  volume();
  $("pads").innerHTML = "";
  $("edit").className = edit ? "on" : "";
  $("edit").lastElementChild.textContent = edit
    ? translate("Done")
    : translate("Edit");
  $("edit").firstElementChild.innerHTML = glyph(edit ? "check" : "pen");
  bank().Pads.forEach((p, i) => {
    const b = document.createElement("button");
    b.className = "pad" + (p ? "" : " empty");
    b.draggable = edit;
    const label = document.createElement("span"),
      name = document.createElement("strong"),
      time = document.createElement("span"),
      bar = document.createElement("i");
    b.hidden = !edit && !expanded && i >= limit;

    b.dataset.variant = i % 4;
    label.className = "padNumber";
    label.textContent =
      String(i + 1).padStart(2, "0") +
      (p?.Loop ? "  ↻" : "") +
      (p?.Key ? "   [" + p.Key + "]" : "");
    name.textContent = p ? p.Name : translate("Assign sound");
    time.className = "duration";
    bar.className = "progress";
    if (!p) time.innerHTML = glyph("plus");
    if (p?.Duration > 0) durations.set(p, p.Duration);
    if (p && (host || standalone || local) && !durations.has(p)) {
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
      b.style.setProperty("--pad", c);
      const luminance = [1, 3, 5]
        .map((i) => parseInt(c.slice(i, i + 2), 16) / 255)
        .map((v) => (v < 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
      if (
        luminance[0] * 0.2126 + luminance[1] * 0.7152 + luminance[2] * 0.0722 <
        0.19
      )
        b.classList.add("deep");
    }
    b.append(label, name, time);
    if (p) {
      decoratePad(b, p);
      b.title = p.Name;
    }
    b.appendChild(bar);
    $("pads").appendChild(b);
    b.onclick = () => (edit || !p ? openEdit(i) : trigger(index + "-" + i));
    // Secondary fingers do not reliably generate clicks during a slider drag.
    b.onpointerdown = (e) => {
      if (e.pointerType !== "touch" || e.isPrimary || edit || !p) return;
      if (volumeFinger === null) return;
      e.preventDefault();
      trigger(index + "-" + i);
    };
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
  updatePlayback();
}
function volume() {
  $("level").textContent = $("master").value + "%";
  $("mute").innerHTML = glyph(+$("master").value ? "volume" : "muted");
  $("mute").setAttribute(
    "aria-label",
    +$("master").value ? translate("Mute") : translate("Unmute"),
  );
  $("master").style.setProperty("--pct", $("master").value + "%");
  if (master) master.gain.value = Number($("master").value) / 100;
}
async function load() {
  const r = await api("board"),
    data = await r.json();
  if (pending || !$("shade").hidden) return;
  project = data;
  const selected = r.headers.get("X-Host-Bank");
  if (selected !== null) followPalette(+selected);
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
  const data = JSON.stringify(project);
  if (new Blob([data]).size > 67108864) {
    alert(
      translate("Collection exceeds 64 MiB. Restoring the last saved version."),
    );
    rev = -1;
    return;
  }
  pending++;
  const upload = data.includes("data:audio/");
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
    .finally(async () => {
      pending--;
      if (!pending && upload && rev >= 0) {
        try {
          await load();
        } catch (e) {
          rev = -1;
          fail(e);
        }
      }
    });
}
