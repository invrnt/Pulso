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
// Stream compressed clips rather than decoding a whole song into an AudioBuffer.
// Register each voice before the first await, so simultaneous taps cannot race.
const durations = new WeakMap();
function release(v) {
  if (v.closed) return;
  v.closed = true;
  active = active.filter((x) => x !== v);
  v.media.pause();
  v.media.onended = v.media.onerror = v.media.ontimeupdate = null;
  v.media.removeAttribute("src");
  v.media.load();
  v.src.disconnect();
  v.gain.disconnect();
}
function end(v, hard = false) {
  if (hard || !v.pad.Out) return release(v);
  if (v.ending) return;
  v.ending = true;
  const t = ctx.currentTime,
    param = v.gain.gain;
  param.cancelScheduledValues(t);
  param.setValueAtTime(param.value, t);
  param.linearRampToValueAtTime(0, t + v.pad.Out);
  setTimeout(() => release(v), v.pad.Out * 1000);
}
function stop(hard = false) {
  for (const v of active) end(v, hard);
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
  const mixing = pad.Mode === "mix" || (pad.Mode !== "solo" && project.Mix);
  const previous = active.find((v) => v.pad.Audio === pad.Audio);
  if (previous) {
    if (
      !previous.ending &&
      (mixing || (previous.pad.Loop && previous.id === id))
    ) {
      end(previous);
      return;
    }
    // Also cancel pending playback and fades of the same recording.
    release(previous);
  }
  if (!mixing) stop();
  if (active.length >= 12) release(active[0]);
  const media = new Audio(),
    src = ctx.createMediaElementSource(media),
    gain = ctx.createGain();
  const v = { id, pad, media, src, gain };
  media.loop = pad.Loop;
  media.onended = () => release(v);
  media.onerror = () => {
    if (!v.closed) {
      release(v);
      say(translate("Unsupported audio") + " · " + pad.Name);
    }
  };
  src.connect(gain);
  gain.connect(master);
  const level = pad.Volume / 100;
  gain.gain.value = pad.In ? 0 : level;
  media.onplaying = () => {
    if (pad.In && !v.started && !v.ending) {
      gain.gain.setValueAtTime(0, ctx.currentTime);
      gain.gain.linearRampToValueAtTime(level, ctx.currentTime + pad.In);
    }
    v.started = true;
  };
  media.ontimeupdate = () => {
    const remaining = media.duration - media.currentTime;
    if (
      !v.ending &&
      !media.loop &&
      pad.Out &&
      !v.fading &&
      remaining <= pad.Out
    ) {
      v.fading = true;
      gain.gain.cancelScheduledValues(ctx.currentTime);
      gain.gain.setValueAtTime(gain.gain.value, ctx.currentTime);
      gain.gain.linearRampToValueAtTime(
        0,
        ctx.currentTime + Math.max(0, remaining),
      );
    }
  };
  active.push(v);
  media.src = pad.Audio;
  try {
    await media.play();
    say("");
  } catch (e) {
    if (!v.closed) {
      release(v);
      throw e;
    }
  }
}
function state() {
  const result = {};
  for (const v of active) {
    const d = v.media.duration;
    if (Number.isFinite(d) && d > 0) result[v.id] = [v.media.currentTime, d];
  }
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
let stopSequence = 0;
async function trigger(id) {
  if (id === "stop") stopSequence++;
  const seq = stopSequence;
  try {
    if (host || local) {
      unlock();
      if (id !== "stop") await saves;
      if (seq !== stopSequence) return;
      await play(id);
    } else {
      if (id !== "stop") await saves;
      if (seq !== stopSequence) return;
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
      host || local
        ? translate("Unsupported audio")
        : e.message ||
            translate("Connection lost. Reopen the QR link or check Wi-Fi."),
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
