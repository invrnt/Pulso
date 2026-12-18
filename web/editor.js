function swap(i, j) {
  const a = bank().Pads;
  [a[i], a[j]] = [a[j], a[i]];
  save();
}
function openEdit(i) {
  target = i;
  const p = bank().Pads[i] || {
    Name: "",
    Icon: "▶",
    Key: "",
    Volume: 100,
    Mode: "auto",
    In: 0,
    Out: 0,
  };
  $("title").textContent = translate("Pad ") + (i + 1);
  $("file").value = "";
  $("fileCaption").textContent = p.Audio
    ? translate("Replace audio")
    : translate("Choose audio");
  for (const [id, v] of Object.entries({
    name: p.Name,
    icon: p.Icon,
    key: p.Key,
    vol: p.Volume,
    color: p.Color || colors[i % 6],
    policy: p.Mode,
    fadein: p.In,
    fadeout: p.Out,
  }))
    $(id).value = v;
  $("loop").checked = !!p.Loop;
  showDialog("shade");
  if (matchMedia("(pointer:fine)").matches) $("name").focus();
}
$("file").onchange = () => {
  $("fileCaption").textContent =
    $("file").files[0]?.name || translate("Choose audio");
  if ($("file").files[0] && !$("name").value)
    $("name").value = $("file").files[0].name.replace(/\.[^.]+$/, "");
};
$("editor").onsubmit = async (e) => {
  e.preventDefault();
  const f = $("file").files[0],
    a = bank().Pads,
    short = $("key").value.toUpperCase();
  if (short && a.some((p, i) => p && i !== target && p.Key === short))
    return alert(translate("This shortcut is already in use."));
  let audio = a[target]?.Audio;
  if (f) {
    if (!/\.(wav|mp3)$/i.test(f.name) || f.size > 47 * 1024 * 1024)
      return alert(translate("Choose a WAV or MP3 file up to 47 MiB."));
    const reader = new FileReader();
    audio = await new Promise((resolve, reject) => {
      reader.onload = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(f);
    });
    audio =
      "data:audio/" +
      (/wav$/i.test(f.name) ? "wav" : "mpeg") +
      ";base64," +
      audio.split(",")[1];
  }
  if (!audio) return alert(translate("Choose an audio file."));
  a[target] = {
    Audio: audio,
    Name: $("name").value,
    Icon: $("icon").value,
    Color: $("color").value,
    Volume: +$("vol").value,
    In: +$("fadein").value,
    Out: +$("fadeout").value,
    Loop: $("loop").checked,
    Mode: $("policy").value,
    Key: short,
  };
  $("shade").close();
  save();
};
$("cancel").onclick = () => $("shade").close();
$("clear").onclick = () => {
  if (confirm(translate("Clear this pad?"))) {
    bank().Pads[target] = null;
    $("shade").close();
    save();
  }
};
$("move").onclick = () => {
  const i = Number(prompt(translate("Swap with pad number…"))) - 1;
  if (Number.isInteger(i) && i >= 0 && i < bank().Pads.length) {
    $("shade").close();
    swap(target, i);
  }
};
$("edit").onclick = () => {
  edit = !edit;
  render();
  say(
    edit
      ? translate("Tap a pad to edit it or drag it to swap positions.")
      : translate("Ready to play"),
  );
};
$("bank").onchange = (e) => {
  expanded = false;
  index = +e.target.value;
  render();
};
$("add").onclick = () => {
  if (project.Banks.length >= 32)
    return alert(translate("Maximum of 32 palettes"));
  const name = prompt(
    translate("New palette name"),
    translate("Palette ") + (project.Banks.length + 1),
  );
  if (name) {
    index = project.Banks.push({ Name: name, Pads: Array(30).fill(null) }) - 1;
    save();
  }
};
$("rename").onclick = () => {
  const name = prompt(translate("Name"), bank().Name);
  if (name) {
    bank().Name = name;
    save();
  }
};
$("size").onclick = () => {
  const a = bank().Pads,
    n = Number(prompt(translate("Pads (1–120)"), a.length));
  if (!Number.isInteger(n) || n < 1 || n > 120) return;
  if (
    a.slice(n).some(Boolean) &&
    !confirm(translate("Pads beyond the new size will be deleted. Continue?"))
  )
    return;
  while (a.length < n) a.push(null);
  a.length = n;
  save();
};
$("remove").onclick = () => {
  if (project.Banks.length === 1)
    return alert(translate("Keep at least one palette."));
  if (confirm(translate("Delete this palette?"))) {
    project.Banks.splice(index, 1);
    save();
  }
};
for (const mix of [true, false]) {
  $(mix ? "mixMode" : "replaceMode").onclick = () => {
    if (!!project.Mix === mix) return;
    project.Mix = mix;
    save();
  };
}
// Keep one request in flight and coalesce pointer events to the latest level.
let adjusting = false, sendingLevel = false, levelTimer, keepAlive;
async function previewVolume() {
  levelTimer = null;
  if (!adjusting || sendingLevel || standalone) return;
  sendingLevel = true;
  const level = $("master").value;
  try {
    await api("volume?rev=" + rev + "&level=" + level);
  } catch (e) {
    if (adjusting) fail(e);
  } finally {
    sendingLevel = false;
    if (adjusting) {
      if (level !== $("master").value) levelTimer = setTimeout(previewVolume, 30);
      else keepAlive = setTimeout(previewVolume, 3000);
    }
  }
}
$("master").oninput = () => {
  volume();
  adjusting = true;
  clearTimeout(keepAlive);
  if (!sendingLevel && !levelTimer) levelTimer = setTimeout(previewVolume, 30);
};
$("master").onchange = (e) => {
  adjusting = false;
  clearTimeout(keepAlive);
  clearTimeout(levelTimer);
  levelTimer = null;
  project.Master = +e.target.value;
  save();
};
$("export").onclick = async () => {
  try {
    const selected = index,
      full = await exportProject(),
      palette = full.Banks[selected];
    download(
      palette.Name + ".json",
      JSON.stringify(palette),
      "application/json",
    );
  } catch (e) {
    fail(e);
  }
};
$("import").onclick = () => $("incoming").click();
$("incoming").onchange = async (e) => {
  try {
    const f = e.target.files[0];
    if (!f || f.size > 67108864 || project.Banks.length >= 32) throw Error();
    const b = JSON.parse(await f.text());
    if (
      typeof b.Name !== "string" ||
      !Array.isArray(b.Pads) ||
      !b.Pads.length ||
      b.Pads.length > 120 ||
      b.Pads.some(
        (p) =>
          p !== null &&
          (!/^data:audio\/(wav|mpeg);base64,/.test(p.Audio) ||
            typeof p.Name !== "string" ||
            !Number.isFinite(p.Volume) ||
            ![p.In, p.Out].every(
              (n) => Number.isFinite(n) && n >= 0 && n <= 30,
            ) ||
            p.Volume < 0 ||
            p.Volume > 100 ||
            typeof p.Key !== "string" ||
            typeof p.Color !== "string"),
      )
    )
      throw Error();
    index = project.Banks.push(b) - 1;
    save();
  } catch {
    alert(
      translate(
        "Import failed. Choose a Pulso JSON palette and check the limits.",
      ),
    );
  } finally {
    e.target.value = "";
  }
};
$("offline").onclick = () => saveOffline().catch(fail);

let volumeFinger = null;
$("master").onpointerdown = (e) => {
  if (e.pointerType === "touch" && e.isPrimary) volumeFinger = e.pointerId;
};
$("master").onlostpointercapture = (e) => {
  if (e.pointerId === volumeFinger) volumeFinger = null;
};
