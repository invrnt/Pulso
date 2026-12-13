function unlock() {
  if (!ctx) {
    ctx = new AudioContext();
    master = ctx.createGain();
    master.connect(ctx.destination);
    volume();
  }
  ctx.resume();
  ready = true;
  $("activate").hidden = true;
}
$("activate").onclick = () => {
  unlock();
  say(translate("Audio enabled · Keep this tab open"));
};
function end(v, hard = false) {
  if (v.ending && !hard) return;
  v.ending = true;
  const t = ctx.currentTime,
    out = hard ? 0 : v.pad.Out;
  v.gain.gain.cancelScheduledValues(t);
  v.gain.gain.setValueAtTime(v.gain.gain.value, t);
  v.gain.gain.linearRampToValueAtTime(0, t + out);
  v.src.stop(t + out);
}
function stop(hard = false) {
  generation++;
  for (const v of active) end(v, hard);
}
const durations = new WeakMap(),
  cache = new Map();
let cacheBytes = 0;
async function decode(pad) {
  if (cache.has(pad)) return cache.get(pad);
  const raw = await (await fetch(pad.Audio)).arrayBuffer();
  const buffer = await ctx.decodeAudioData(raw);
  const bytes = buffer.length * buffer.numberOfChannels * 4;
  if (bytes < 33554432) {
    while (cache.size && cacheBytes + bytes > 33554432) {
      const first = cache.keys().next().value,
        old = cache.get(first);
      cacheBytes -= old.length * old.numberOfChannels * 4;
      cache.delete(first);
    }
    if (!cache.has(pad)) {
      cache.set(pad, buffer);
      cacheBytes += bytes;
    }
  }
  return buffer;
}
async function play(id) {
  if (id === "stop") {
    stop(true);
    return;
  }
  if (!ready)
    return say(translate("Enable audio on Windows to receive commands."));
  const [b, i] = id.split("-").map(Number),
    pad = project.Banks[b]?.Pads[i];
  if (!pad) return;
  const previous = active.find((v) => v.id === id && v.pad.Loop && !v.ending);
  if (previous) {
    end(previous);
    return;
  }
  if (pad.Mode === "solo" || (pad.Mode !== "mix" && !project.Mix)) stop();
  const ticket = generation;
  const buffer = await decode(pad);
  if (ticket !== generation) return;
  durations.set(pad, buffer.duration);
  if (active.length >= 12) end(active.shift(), true);
  const src = ctx.createBufferSource(),
    gain = ctx.createGain(),
    t = ctx.currentTime,
    d = buffer.duration;
  src.buffer = buffer;
  src.loop = pad.Loop;
  src.connect(gain);
  gain.connect(master);
  const level = pad.Volume / 100,
    entry = Math.min(d, pad.In);
  gain.gain.setValueAtTime(entry ? 0 : level, t);
  if (entry) gain.gain.linearRampToValueAtTime(level, t + entry);
  if (pad.Out && !pad.Loop) {
    gain.gain.setValueAtTime(level, t + Math.max(entry, d - pad.Out));
    gain.gain.linearRampToValueAtTime(0, t + d);
  }
  const v = { src, gain, pad, id, t, d };
  active.push(v);
  src.onended = () => {
    active = active.filter((x) => x !== v);
    src.disconnect();
    gain.disconnect();
  };
  src.start();
  say("");
}
function state() {
  const result = {};
  for (const v of active) result[v.id] = [(ctx.currentTime - v.t) % v.d, v.d];
  return result;
}
function playbackTime(v) {
  if (v[1] < 1) return v[0].toFixed(1) + " / " + v[1].toFixed(2) + " s";
  return clock(v[0]) + " / " + clock(v[1]);
}
function clock(s) {
  return Math.floor(s / 60) + ":" + String(Math.floor(s % 60)).padStart(2, "0");
}
function updatePlayback() {
  if (!project) return;
  const status = local || host ? state() : remote;
  updateTransport(status);
  Array.from($("pads").children).forEach((b, i) => {
    const v = status[index + "-" + i],
      p = bank().Pads[i];
    if (!p) return;
    if (v) durations.set(p, v[1]);
    if (b.classList.contains("playing") !== !!v) {
      b.classList.toggle("playing", !!v);
      b.querySelector(".launch").innerHTML = glyph(
        edit ? "pen" : v ? (p.Loop ? "stop" : "wave") : "play",
      );
    }
    b.lastChild.style.width = v ? (100 * v[0]) / v[1] + "%" : "0";
    const displayTime = v
      ? playbackTime(v)
      : durations.has(p)
        ? durations.get(p) < 1
          ? durations.get(p).toFixed(2) + " s"
          : clock(durations.get(p))
        : p.Volume + "%";
    if (b.children[2].textContent !== displayTime)
      b.children[2].textContent = displayTime;
  });
}
setInterval(updatePlayback, 100);
async function trigger(id) {
  try {
    if (host || local) {
      unlock();
      await play(id);
    } else {
      await saves;
      await api("command?id=" + id + "&rev=" + rev);
      say(
        id === "stop"
          ? translate("Stop requested")
          : translate("Sent to Windows"),
      );
    }
    if (id === "stop") say("");
  } catch (e) {
    say(
      translate(
        "Playback failed. Check the audio file and your connection to Windows.",
      ),
    );
  }
}
$("stop").onclick = () => trigger("stop");
$("local").onclick = () => {
  if (local) stop(true);
  else unlock();
  local = !local;
  render();
  say(
    local
      ? translate("Audio plays here. Edits still sync with the computer.")
      : translate("Remote control enabled"),
  );
};
document.onkeydown = (e) => {
  if (
    e.repeat ||
    e.altKey ||
    e.ctrlKey ||
    e.metaKey ||
    !project ||
    !$("shade").hidden ||
    /INPUT|SELECT/.test(e.target.tagName)
  )
    return;
  if (!$("qr").hidden || $("settings").open) return;
  if (e.key === "Escape") return trigger("stop");
  const i = bank().Pads.findIndex((p) => p && p.Key === e.key.toUpperCase());
  if (i >= 0) trigger(index + "-" + i);
};
