let language = "en";
try {
  if (localStorage.getItem("pulso.language") === "es") language = "es";
} catch {}
function translate(message) {
  return language === "es" ? (spanish[message] ?? message) : message;
}
function applyLanguage() {
  document.documentElement.lang = language;
  document.title = language === "es" ? "Pulso · Paletas" : "Pulso · Soundboard";
  $("language").value = language;
  for (const el of document.querySelectorAll("[data-i18n]"))
    el.textContent = translate(el.dataset.i18n);
  for (const el of document.querySelectorAll("[data-label]"))
    el.setAttribute("aria-label", translate(el.dataset.label));
}
$("language").onchange = (event) => {
  language = event.target.value;
  try {
    localStorage.setItem("pulso.language", language);
  } catch {}
  applyLanguage();
  if (!$("shade").hidden)
    $("title").textContent = translate("Pad ") + (target + 1);
  say("");
  if (project) render();
  if (!$("qr").hidden) $("connect").click();
};
