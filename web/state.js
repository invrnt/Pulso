"use strict";
const $ = (id) => document.getElementById(id),
  standalone =
    $("bundle").textContent !== "null" ||
    location.protocol === "file:" ||
    location.protocol === "content:",
  host = !standalone && location.hostname === "127.0.0.1";
const colors = [
  "#74e6c2",
  "#bdacff",
  "#ffbb91",
  "#95d2ff",
  "#f4d478",
  "#fb9cb9",
];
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
  say = (s) => ($("notice").textContent = s);
const fail = (e) => say(e.message || String(e));
