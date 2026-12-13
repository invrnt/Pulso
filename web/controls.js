// All artwork is inline so exported boards work without a network.
const paths = {
  world:
    "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M2 12h20M12 2c-6 5-6 15 0 20 6-5 6-15 0-20",
  moon: "M20.5 14A9 9 0 0 1 10 3.5 9 9 0 1 0 20.5 14Z",
  sun: "M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5",
  qr: "M3 3h6v6H3zM15 3h6v6h-6zM3 15h6v6H3zM14 14h3v3h-3v4m7-7v3m-3 4h3",
  plus: "M5 12h14M12 5v14",
  close: "M5 5l14 14M19 5L5 19",
  down: "M6 9l6 6 6-6",
  pen: "M4 15 16 3q1-1 2 0l3 3q1 1 0 2L9 20l-6 1zM14 5l5 5",
  grid: "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",
  more: "M5 12h.1M12 12h.1M19 12h.1",
  replace: "M4 4l11 8-11 8zM19 5v14",
  mix: "M3 7h3q3 0 6 5t6 5h3m-3-3 3 3-3 3M3 17h3q2 0 3-2m6-6q1-2 3-2h3m-3-3 3 3-3 3",
  volume: "M3 9h4l6-5v16l-6-5H3zM16 9q3 3 0 6M19 5q6 7 0 14",
  muted: "M3 9h4l6-5v16l-6-5H3zM17 10l5 5m0-5-5 5",
  stop: "M7 5h10q2 0 2 2v10q0 2-2 2H7q-2 0-2-2V7q0-2 2-2Z",
  play: "M6 4q0-2 2-1l13 8q1.5 1 0 2L8 21q-2 1-2-1Z",
  trash: "M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15m-8 4v7m4-7v7",
  up: "M12 16V3m-5 5 5-5 5 5M4 15v6h16v-6",
  download: "M12 3v13m-5-5 5 5 5-5M4 16v5h16v-5",
  phone: "M6 4q0-2 2-2h8q2 0 2 2v16q0 2-2 2H8q-2 0-2-2zM11 18h2",
  link: "M8 13q1 4 5 1l6-6q4-6-3-6l-5 5m5 4q-1-4-5-1l-6 6q-4 6 3 6l5-5",
  bolt: "M14 1 3 14h8l-1 9 11-13h-8Z",
  bell: "M3 17h18q-3-3-3-8a6 6 0 0 0-12 0q0 5-3 8M10 20q2 3 4 0M12 3V1M2 8q0-3 2-5m16 0q2 2 2 5",
  flag: "M5 22V4q4-3 8-1t8 0v11q-4 2-8 0t-8 1",
  star: "M12 2q1 9 10 10-9 1-10 10-1-9-10-10 9-1 10-10",
  wave: "M2 10v4m5-8v12m5-16v20m5-15v10m5-7v4",
  check: "M4 12l5 5L20 6",
};
function glyph(id) {
  const filled = ["play", "stop", "bolt"].includes(id);
  return `<svg aria-hidden="true" viewBox="0 0 24 24" fill="${filled ? "currentColor" : "none"}" stroke="currentColor" stroke-width="${id === "more" ? 3.6 : filled ? 1 : 2}" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[id]}"/></svg>`;
}
for (const icon of document.querySelectorAll("[data-icon]"))
  icon.innerHTML = glyph(icon.dataset.icon);
function theme(dark) {
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  $("theme").innerHTML = glyph(dark ? "sun" : "moon");
  $("theme").setAttribute("aria-pressed", String(dark));
}
try {
  theme(localStorage.getItem("pulso.theme") === "dark");
} catch {
  theme(false);
}
$("theme").onclick = () => {
  theme(document.documentElement.dataset.theme !== "dark");
  try {
    localStorage.setItem("pulso.theme", document.documentElement.dataset.theme);
  } catch {}
};
const compact = matchMedia("(max-width: 800px)");
compact.addEventListener("change", () => {
  if (project) render();
});
let expanded = false,
  previousVolume = 80;
$("mute").onclick = () => {
  const value = +$("master").value;
  if (value) previousVolume = value;
  $("master").value = value ? 0 : previousVolume;
  $("master").dispatchEvent(new Event("change"));
};
$("morePads").onclick = () => {
  expanded = !expanded;
  render();
};
function showDialog(id) {
  const dialog = $(id);
  dialog.hidden = false;
  dialog.showModal();
}
for (const id of ["qr", "shade"]) {
  const d = $(id);
  d.onclose = () => {
    d.hidden = true;
  };
  d.onclick = (e) => {
    if (
      e.target === d &&
      (e.clientX < d.getBoundingClientRect().left ||
        e.clientX > d.getBoundingClientRect().right ||
        e.clientY < d.getBoundingClientRect().top ||
        e.clientY > d.getBoundingClientRect().bottom)
    )
      d.close();
  };
}
$("closeEdit").onclick = () => $("shade").close();
document.addEventListener("click", (e) => {
  if (!e.target.closest("#settings") || e.target.closest("#settings button"))
    $("settings").open = false;
});
for (const color of colors) {
  const button = document.createElement("button");
  button.type = "button";
  button.style.backgroundColor = color;
  button.dataset.label = "Color preset";
  button.onclick = () => {
    $("color").value = color;
  };
  $("swatches").appendChild(button);
}
function decoratePad(b, p) {
  const badge = document.createElement("span");
  badge.className = "art";
  const isCustom = p.Icon && p.Icon !== "▶";
  if (isCustom) {
    badge.textContent = p.Icon;
    if (Array.from(p.Icon).length > 2) badge.style.fontSize = "15px";
  } else
    badge.innerHTML = glyph(
      {
        Alert: "bolt",
        Bell: "bell",
        Exit: "flag",
        Victory: "star",
        Aviso: "bolt",
        Campana: "bell",
        Salida: "flag",
        Victoria: "star",
      }[p.Name] || "wave",
    );
  b.appendChild(badge);
  const circle = document.createElement("span");
  circle.className = "launch";
  circle.innerHTML = glyph(edit ? "pen" : "play");
  b.appendChild(circle);
}
function updateTransport(status) {
  const ids = Object.keys(status);
  const id = ids[ids.length - 1];
  let name = "";
  if (id) {
    const [bankIndex, number] = id.split("-");
    name = project.Banks[bankIndex]?.Pads[number]?.Name || translate("Playing");
  }
  const title = name || translate("Nothing playing");
  const sub = id
    ? translate("Playing") +
      " · " +
      playbackTime(status[id]) +
      (ids.length > 1 ? "  +" + (ids.length - 1) : "")
    : translate("Press a pad to start");
  if ($("nowName").textContent !== title) $("nowName").textContent = title;
  if ($("nowState").textContent !== sub) $("nowState").textContent = sub;
  document.querySelector(".transport").classList.toggle("live", !!id);
}
