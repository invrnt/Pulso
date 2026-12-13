"use strict";
const $ = (id) => document.getElementById(id),
  standalone =
    $("bundle").textContent !== "null" ||
    location.protocol === "file:" ||
    location.protocol === "content:",
  host = !standalone && location.hostname === "127.0.0.1";
const colors = [
  "#ffb598",
  "#cfbdff",
  "#96e6ce",
  "#ffda75",
  "#a3d6ff",
  "#ffb5cd",
];
let toastTimer;
let key = location.hash.slice(1),
  project,
  rev = 0,
  index = 0,
  edit = false,
  target = 0,
  local = standalone,
  ctx,
  master,
  active = [],
  pending = 0,
  remote = {},
  generation = 0,
  drag,
  ready = false;
const template =
  "<!doctype html>" +
  document.documentElement.outerHTML.replace(/<script>[^]*$/, "") +
  "<script>" +
  document.currentScript.textContent +
  "<\/script></body></html>";
const bank = () => project.Banks[index],
  say = (s) => {
    clearTimeout(toastTimer);
    $("notice").textContent = s;
    if (s)
      toastTimer = setTimeout(() => {
        $("notice").textContent = "";
      }, 4500);
  };
const fail = (e) => say(e.message || String(e));
