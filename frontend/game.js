import { screenControl } from "./screen.mjs";
import { commentator } from "./commentary.mjs";
import { serveAim, servePower } from "./serve.mjs";
import {
  isPadTap,
  slideTarget,
  stickInput,
  stickStep,
  stickRadius,
} from "./joystick.mjs";
import { kit } from "./kit.mjs";
import {
  assistAim,
  landing,
  guide,
  destination,
  move,
  speed,
  outside,
  blockDepth,
  attacking,
  blocker,
} from "./physics.mjs";
import { aimPosition, draw, position } from "./court.js";
const $ = (s) => document.querySelector(s);
const paths = {
  watch: "M2 12Q12 -3 22 12Q12 27 2 12ZM9 12a3 3 0 1 0 6 0a3 3 0 1 0 -6 0",
  book: "M12 6Q7 3 2 5V20Q7 18 12 21Q17 18 22 20V5Q17 3 12 6V21",
  pad: "M7 6H17Q21 6 22 16Q22 22 16 16H8Q2 22 2 16Q3 6 7 6ZM6 11H10M8 9V13M16 12h.2M18 10h.2",
  expand: "M4 9V4H9M15 4H20V9M20 15V20H15M9 20H4V15",
  sound: "M3 9H7L12 5V19L7 15H3ZM16 9Q19 12 16 15M19 6Q25 12 19 18",
  mute: "M3 9H7L12 5V19L7 15H3ZM16 9L22 15M22 9L16 15",
  mouse: "M5 9A7 7 0 0 1 19 9V15A7 7 0 0 1 5 15ZM12 6V10",
  click: "M5 9A7 7 0 0 1 19 9V15A7 7 0 0 1 5 15ZM12 2V11H5M9 6V8",
  hand: "M3 12Q2 9 5 11L8 14V5Q9 2 11 5V11V3Q13 1 14 3V11V5Q16 3 17 5V12V8Q20 6 20 9V15Q20 22 13 22Q8 22 3 12Z",
  play: "M7 4L20 12L7 20Z",
  solo: "M8 8a4 4 0 1 0 8 0a4 4 0 1 0 -8 0M4 21V19Q4 14 12 14T20 19V21",
  vs: "M2 8H21L17 4M22 16H3L7 20",
  coop: "M4 8a3.5 3.5 0 1 0 7 0a3.5 3.5 0 1 0 -7 0M2 20Q2 14 8 14T14 20M15 5Q21 8 15 11M17 14Q22 15 22 20",
  all: "M4 4H10V10H4ZM14 4H20V10H14ZM4 14H10V20H4ZM14 14H20V20H14Z",
};
function icon(name) {
  return (
    '<i><svg viewBox="0 0 24 24" aria-hidden="true"><path d="' +
    paths[name] +
    '"/></svg></i>'
  );
}
document
  .querySelectorAll("[data-icon]")
  .forEach((el) => (el.outerHTML = icon(el.dataset.icon)));
let host = false;
let mode,
  ws,
  m,
  seat = 0,
  id,
  sound = true,
  audio,
  last = 0;
const modes = [
  ["watch", "Роботы против роботов", "Смотреть матч 2 × 2"],
  ["solo", "Один игрок", "Вы и три робота"],
  ["vs", "Друг против друга", "У каждого свой робот"],
  ["coop", "Вместе против роботов", "Вы с другом в одной паре"],
  ["all", "Своя компания", "До четырёх игроков"],
];
function showControls(watch) {
  document.body.classList.toggle("watching", watch);
  $(".tips h3").textContent = watch ? "Просмотр" : "Управление";
}
modes.forEach(([ic, title, desc]) => {
  const btn = document.createElement("button");
  btn.innerHTML =
    icon(ic) + "<span>" + title + "<small>" + desc + "</small></span>";
  btn.onclick = () => {
    mode = ic;
    paint();
    [...$("#modes").children].forEach((b) =>
      b.setAttribute("aria-pressed", b === btn),
    );
    showControls(mode === "watch");
    $("#start").innerHTML =
      (ic === "watch"
        ? "Смотреть матч"
        : ic === "solo"
          ? "Начать игру"
          : "Создать комнату") + icon("play");
  };
  $("#modes").append(btn);
});

for (let name of ["help", "rules"])
  $("#" + name + "Btn").onclick = () => $("#" + name).showModal();
$("#full").onclick = () =>
  document.fullscreenElement
    ? document.exitFullscreen()
    : $("#arena")
        .requestFullscreen()
        .catch(
          () =>
            ($("#error").textContent = "Браузер не поддерживает полный экран"),
        );
const voice = commentator($("#voice"), $("#voiceNote"), () => sound);
$("#sound").innerHTML = icon("sound");
$("#sound").onclick = () => {
  if (m?.watch && window.AudioContext && !audio) {
    audio = new AudioContext();
    audio.resume();
    sound = true;
  } else sound = !sound;
  $("#sound").innerHTML = icon(sound ? "sound" : "mute");
  voice.refresh();
};
function gestureSound(event) {
  const now = audio.currentTime;
  function burst(delay, duration, freq, volume, quality) {
    const len = Math.ceil(duration * audio.sampleRate);
    const buffer = audio.createBuffer(1, len, audio.sampleRate);
    const samples = buffer.getChannelData(0);
    for (let i = 0; i < len; i++)
      samples[i] =
        (Math.random() * 2 - 1) *
        Math.min(1, i / 45) *
        Math.exp((-5 * i) / len);
    const source = audio.createBufferSource(),
      filter = audio.createBiquadFilter(),
      gain = audio.createGain();
    filter.type = "bandpass";
    filter.frequency.value = freq;
    filter.Q.value = quality;
    source.buffer = buffer;
    gain.gain.value = volume;
    source.connect(filter).connect(gain).connect(audio.destination);
    source.start(now + delay);
  }
  if (event === "clap" || event === "doubleClap") {
    for (const offset of event === "clap" ? [0] : [0, 0.052]) {
      burst(offset, 0.14, 1450, 0.91, 0.8);
      burst(offset + 0.009, 0.09, 3400, 0.52, 1.4);
      burst(offset + 0.024, 0.21, 870, 0.34, 1.1);
    }
  } else if (event === "steps") {
    // Soft heel strike with a short, low-pitched decay and a muted sand rustle.
    for (let n = 0; n < 5; n++) {
      const at = now + n * 0.123;
      const osc = audio.createOscillator(),
        gain = audio.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(n % 2 ? 128 : 143, at);
      osc.frequency.exponentialRampToValueAtTime(54, at + 0.095);
      gain.gain.setValueAtTime(0, at);
      gain.gain.linearRampToValueAtTime(n % 2 ? 0.055 : 0.075, at + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.125);
      osc.connect(gain).connect(audio.destination);
      osc.start(at);
      osc.stop(at + 0.13);
      burst(n * 0.123, 0.12, 185, 0.048, 0.58);
    }
  } else if (event === "block") {
    burst(0, 0.16, 820, 0.66, 0.9);
    burst(0.025, 0.12, 270, 0.5, 0.65);
  } else if (event === "sigh" || event === "toss") {
    const up = event === "toss",
      duration = up ? 0.18 : 0.34;
    const src = audio.createOscillator(),
      gain = audio.createGain();
    src.type = "sine";
    src.frequency.setValueAtTime(up ? 260 : 330, now);
    src.frequency.exponentialRampToValueAtTime(up ? 510 : 165, now + duration);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(up ? 0.035 : 0.044, now + 0.035);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    src.connect(gain).connect(audio.destination);
    src.start(now);
    src.stop(now + duration);
    burst(0, duration, up ? 1900 : 540, 0.16, 1.2);
  } else return false;
  return true;
}
function beep(event) {
  if (!sound || !audio || gestureSound(event)) return;
  const o = audio.createOscillator(),
    g = audio.createGain(),
    t = audio.currentTime;
  if (event === "spike") o.type = "triangle";
  o.frequency.value = event === "spike" ? 420 : event === "point" ? 660 : 200;
  o.frequency.exponentialRampToValueAtTime(
    event === "point" ? 880 : 60,
    t + 0.1,
  );
  g.gain.value = event === "spike" ? 0.38 : 0.14;
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
  o.connect(g).connect(audio.destination);
  o.start();
  o.stop(t + 0.17);
}
function send(data) {
  if (ws?.readyState === 1) ws.send(JSON.stringify(data));
}
const ready = $("#ready");
const serveChoice = $("#serveMode");
try {
  if (localStorage.getItem("vb-serve-mode") === "manual")
    serveChoice.value = "manual";
} catch {}
serveChoice.onchange = () => {
  try {
    localStorage.setItem("vb-serve-mode", serveChoice.value);
  } catch {}
  // Changing the preference never submits the serve.
  if (serving) serveMode(false);
  else if (m) render();
};
let serving = null,
  press = null;
const canServe = () =>
  serveChoice.value === "manual" &&
  m?.phase === "ready" &&
  !m.scene &&
  seat === m.server &&
  !m.bots[seat] &&
  !m.ready[seat];
function serveMode(active) {
  serving = active ? { x: 0, y: seat % 2 ? 5.5 : -5.5 } : null;
  press = null;
  canvas.style.cursor = active ? "crosshair" : "";
  $("#serveMeter").hidden = !active;
  $("#padMode").textContent = active ? "Подача" : "Бег";
  render();
}
function previewServe() {
  if (!serving) return null;
  const force =
    press && !press.swipe ? servePower(performance.now() - press.start) : 0;
  const aim = serveAim(serving, seat, force, m.easy);
  const risk =
    Math.abs(aim.x) + aim.radius > 4.000001 ||
    Math.abs(aim.y) + aim.radius > 8.000001;
  const hint = $("#hint");
  const label = outside(aim) ? "Цель за линией" : risk ? "Риск аута" : "Подача";
  const text =
    label +
    (press && !press.swipe
      ? " · Отпустите для удара"
      : pad.offsetHeight
        ? " · Тап или удержание"
        : " · Клик или удержание ЛКМ");
  if (hint.textContent !== text) hint.textContent = text;
  hint.classList.toggle("power", risk);
  $("#serveFill").style.width = 35 + 65 * force + "%";
  const caption =
    force > 0 ? "Сила " + Math.round(35 + 65 * force) + "%" : "Обычная подача";
  if ($("#serveLabel").textContent !== caption)
    $("#serveLabel").textContent = caption;
  return aim;
}
ready.onclick = () => {
  if (window.AudioContext) {
    audio ??= new AudioContext();
    audio.resume();
  }
  if (m?.watch) {
    if (host && !m.started) send({ type: "start" });
    return;
  }
  if (canServe()) {
    pending = null;
    release();
    serveMode(true);
    return;
  }
  send({
    type: "ready",
    free: free.checked,
    rematch: m.phase === "over",
    auto: serveChoice.value === "auto",
  });
};
window.addEventListener("keydown", (e) => {
  if (
    m?.watch &&
    host &&
    e.code === "Space" &&
    !e.repeat &&
    e.target === document.body &&
    !$("dialog[open]")
  ) {
    e.preventDefault();
    if (m.started) $("#pause").click();
    else ready.click();
    return;
  }
  if (
    e.code === "Space" &&
    !m?.watch &&
    e.target !== serveChoice &&
    !ready.hidden &&
    !$("dialog[open]")
  ) {
    e.preventDefault();
    ready.click();
  }
});
const canvas = $("#arena canvas");
const picker = $("#characters");
const defaults = [false, true, true, false];
let preferred = defaults.slice(),
  custom = false;
try {
  const saved = JSON.parse(localStorage.getItem("vb-kit-v1"));
  if (
    Array.isArray(saved) &&
    saved.length === 4 &&
    saved.every((x) => typeof x === "boolean")
  ) {
    preferred = saved;
    custom = true;
  }
} catch {}
function watching() {
  return m ? !!m.watch : mode === "watch";
}
function kitLocked(i) {
  if (!m) return false;
  if (m.watch) return !host || !m.paused;
  return m.phase === "live" || (!m.bots[i] && i !== seat);
}
function editKit(i, girl) {
  if (kitLocked(i)) return;
  if (m) send({ type: "kit", seat: i, girl });
  // Keep the local player's own preference in the first slot for new games.
  const slot = i === seat ? 0 : i === 0 ? seat : i;
  preferred[slot] = girl;
  try {
    localStorage.setItem("vb-kit-v1", JSON.stringify(preferred));
  } catch {}
  if (!m) {
    paint();
    updatePicker();
  }
}
const rows = [];
for (const i of [0, 2, 1, 3]) {
  const row = document.createElement("div");
  row.className = "kitRow";
  const portrait = document.createElement("canvas");
  portrait.width = 160;
  portrait.height = 176;
  portrait.style.background = i % 2 ? "#ffebe4" : "#e5f3ff";
  const label = document.createElement("div"),
    choices = document.createElement("div");
  choices.className = "kitChoices";
  for (const girl of [false, true]) {
    const b = document.createElement("button");
    b.textContent = girl ? "Девочка" : "Мальчик";
    b.onclick = () => editKit(i, girl);
    choices.append(b);
  }
  row.append(portrait, label, choices);
  $("#looks").append(row);
  rows[i] = { portrait, label, choices };
}
function updatePicker() {
  rows.forEach(({ portrait, label, choices }, i) => {
    const girl = (m?.girls ?? preferred)[i];
    const ctx = portrait.getContext("2d");
    ctx.clearRect(0, 0, 160, 176);
    ctx.drawImage(kit(i, girl, false), 0, -1, 160, 200);
    const role = watching()
      ? "Робот"
      : i === seat
        ? "Вы"
        : !m || m.bots[i]
          ? "Робот"
          : "Игрок";
    label.textContent = role;
    const sub = document.createElement("small");
    sub.textContent = "Пара " + team(i) + " · №" + (i < 2 ? 1 : 2);
    sub.style.color = i % 2 ? "#b53220" : "#095bbb";
    label.append(sub);
    [...choices.children].forEach((b, j) => {
      b.disabled = kitLocked(i);
      b.setAttribute("aria-pressed", Boolean(j) === girl);
      b.setAttribute(
        "aria-label",
        sub.textContent + " · " + role + " · " + b.textContent,
      );
    });
  });
}
$("#looksBtn").onclick = () => {
  updatePicker();
  picker.showModal();
};

const trace = $("#trace");
const free = $("#free");
let locked = false,
  rawAim = null,
  selected = null;
free.onchange = () => {
  send({ type: "free", enabled: free.checked });
};
let snapshotTime = 0;
let pulseUntil = 0,
  shownChanges = 0;
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
let pending,
  local,
  goal,
  frame = 0,
  previous = 0;
let showDestination = false;
function updateAimHint() {
  if (!locked || !m?.flight?.lock) return;
  const risk = outside(selected ?? m.flight.lock);
  const text = m.power[seat]
    ? risk
      ? "Аут · Сместите прицел внутрь"
      : m.blocks
        ? "Удар заряжен · Ещё раз — навес"
        : "Цельтесь · Удар заряжен"
    : risk
      ? "Навес в поле · Для силы цельтесь ближе"
      : (m.blocks ? "Навес над блоком" : "Цельтесь") +
        " · " +
        (pad.offsetHeight ? "Сильный удар" : "ЛКМ для силы");
  const hint = $("#hint");
  if (hint.textContent !== text) hint.textContent = text;
}
function paint() {
  updateAimHint();
  draw(
    m,
    seat,
    trace.checked,
    local,
    goal,
    m?.paused ? 0 : Math.max(0, performance.now() - snapshotTime) / 1000,
    selected,
    m?.girls ?? preferred,
    showDestination,
    previewServe(),
    Math.max(0, pulseUntil - performance.now()),
    watching(),
  );
}
trace.onchange = paint;
function flush() {
  if (!pending) return;
  last = performance.now();
  send(pending);
  pending = null;
}
function setAim(aim) {
  const wasOutside = outside(selected ?? m.flight.lock);
  rawAim = landing(aim.x, aim.y, seat);
  selected = assistAim(rawAim, m, seat);
  pending = { type: "aim", ...selected };
  // Send a last-moment correction without waiting for the next frame.
  if (wasOutside && !outside(selected)) flush();
}
// A return movement can arrive before the snapshot that releases the aim.
// Retain only a recent motion back over our half, never a click or stale aim.
let recovery = null;
function pointAt(e) {
  showDestination = false;
  if (!m || m.bots[seat]) return;
  if (locked) {
    const aim = aimPosition(e, seat, selected ?? m.flight.lock);
    if (e.type === "pointermove" && e.pointerType === "mouse") {
      const rect = canvas.getBoundingClientRect();
      const own = (e.clientY - rect.top) / rect.height > 0.51;
      const now = performance.now();
      const remaining =
        m.flight.duration - m.flight.t - (now - snapshotTime) / 1000;
      recovery =
        own && remaining < 0.16 ? { at: now, move: position(e, seat) } : null;
    }
    if (!aim) return;
    setAim(aim);
  } else {
    pending = position(e, seat);
    if (m.phase === "live") goal = destination(pending, seat);
  }
  if (performance.now() - last >= 14) flush();
  if (!frame) frame = requestAnimationFrame(tick);
}
const pad = $("#pad"),
  stick = $("#stick"),
  smash = $("#smash");
let finger = null,
  stickRect = null;
let tilt = { x: 0, y: 0 };
const velocity = { x: 0, y: 0 };
let aimGrace = 0;
const taps = new Map();
const inputMode = $("#inputMode");
let track = true,
  pointer = null;
try {
  if (localStorage.getItem("vb-input") === "stick") inputMode.value = "stick";
} catch {}
function configurePad() {
  release();
  track = inputMode.value === "track";
  pad.classList.toggle("track", track);
  $("#powerTip").textContent = track ? "Тап по тачпаду" : "Кнопка справа";
  showDestination = false;
  stick.setAttribute(
    "aria-label",
    (track ? "Тачпад" : "Джойстик") + " движения и прицела",
  );
}
configurePad();
inputMode.onchange = () => {
  configurePad();
  try {
    localStorage.setItem("vb-input", inputMode.value);
  } catch {}
};
// Keep the target entirely local, including when others are slow to ready up.
function servePointer(e) {
  if (!serving) return;
  e.stopImmediatePropagation();
  if (!canServe() || (press && e.pointerId !== press.id)) return;
  const padInput = e.currentTarget === stick;
  const locate = () => {
    if (e.currentTarget !== canvas) return;
    const aim = aimPosition(e, seat, null);
    if (aim) serving = serveAim(aim, seat, 0, m.easy);
  };
  if (e.type === "pointerdown" && e.button === 0) {
    locate();
    e.currentTarget.setPointerCapture(e.pointerId);
    press = {
      id: e.pointerId,
      start: performance.now(),
      x: e.clientX,
      y: e.clientY,
      origin: serving,
    };
  } else if (e.type === "pointermove") {
    if (padInput && press) {
      const dx = e.clientX - press.x,
        dy = e.clientY - press.y;
      if (Math.hypot(dx, dy) > 6) press.swipe = true;
      if (press.swipe)
        serving = serveAim(
          slideTarget(press.origin, dx, dy, seat, true),
          seat,
          0,
          m.easy,
        );
    } else locate();
  } else if (e.type === "pointerup" && press) {
    const gesture = press;
    press = null;
    if (gesture.swipe) return;
    locate();
    const aim = serveAim(
      serving,
      seat,
      servePower(performance.now() - gesture.start),
      m.easy,
    );
    send({
      type: "ready",
      free: free.checked,
      serve: { x: aim.x, y: aim.y, power: aim.power },
    });
    serveMode(false);
    ready.disabled = true;
    ready.textContent = "Подача выбрана";
  } else if (e.type === "pointercancel" || e.type === "lostpointercapture")
    press = null;
}
for (const el of [canvas, stick, smash]) {
  for (const type of [
    "pointerdown",
    "pointermove",
    "pointerup",
    "pointercancel",
    "lostpointercapture",
  ])
    el.addEventListener(type, servePointer, true);
  el.addEventListener("contextmenu", (e) => {
    if (serving) e.preventDefault();
  });
}
window.addEventListener("blur", () => {
  press = null;
});
window.addEventListener("keydown", (e) => {
  if (serving && e.key === "Escape") serveMode(false);
});
let serveGoal = null;
function padPower() {
  if (smash.disabled || !m || m.phase !== "live" || m.bots[seat]) return;
  flush();
  send({ type: locked && m.blocks && m.power[seat] ? "lob" : "power" });
}
function slide(e, r) {
  const x = e.clientX - r.left;
  const y = e.clientY - r.top;
  stick.firstElementChild.style.transform = `translate(${x}px,${y}px)`;
  const prev = pointer;
  pointer = { x, y };
  if (!prev || !m || m.bots[seat]) return;
  const dx = x - prev.x,
    dy = y - prev.y;
  if (!dx && !dy) return;
  if (m.scene?.type === "toss") {
    serveGoal = slideTarget(serveGoal ?? m.players[seat], dx, dy, seat, false);
    return;
  }
  if (!local || m.phase !== "live") return;
  if (locked) {
    setAim(slideTarget(rawAim ?? m.flight.lock, dx, dy, seat, true));
  } else {
    goal = slideTarget(goal ?? local, dx, dy, seat, false);
    showDestination = true;
    pending = { type: "move", ...goal };
  }
  if (performance.now() - last >= 14) flush();
}
function steer(e) {
  if (track && taps.has(e.pointerId) && e.type === "pointermove") {
    const start = taps.get(e.pointerId);
    if (Math.hypot(e.clientX - start.clientX, e.clientY - start.clientY) <= 4)
      return;
    taps.delete(e.pointerId);
  }
  if (e.pointerId !== finger) return;
  const r = (stickRect ??= stick.getBoundingClientRect());
  if (track) return slide(e, r);
  const x = e.clientX - r.left - r.width / 2;
  const y = e.clientY - r.top - r.height / 2;
  tilt = stickInput(x, y, r.width);
  const k = Math.min(1, stickRadius(r.width) / (Math.hypot(x, y) || 1));
  stick.firstElementChild.style.transform = `translate(${x * k}px,${y * k}px)`;
}
stick.onpointerdown = (e) => {
  if (e.button !== 0) return;
  if (track) {
    taps.set(e.pointerId, e);
    stick.setPointerCapture(e.pointerId);
  }
  if (finger !== null) return;
  stickRect = null;
  finger = e.pointerId;
  if (!track) stick.setPointerCapture(finger);
  stick.classList.add("held");
  steer(e);
};
stick.onpointermove = steer;
function invalidateStickRect() {
  pointer = null;
  stickRect = null;
}
window.addEventListener("resize", invalidateStickRect);
window.addEventListener("scroll", invalidateStickRect, { passive: true });
new ResizeObserver(invalidateStickRect).observe(stick);
function release(e) {
  if (e?.pointerId !== undefined) {
    const start = taps.get(e.pointerId);
    taps.delete(e.pointerId);
    if (track && e.type === "pointerup" && isPadTap(start, e)) padPower();
  } else taps.clear();
  if (finger === null || (e?.pointerId !== undefined && e.pointerId !== finger))
    return;
  finger = null;
  pointer = null;
  stick.classList.remove("held");
  tilt = { x: 0, y: 0 };
  velocity.x = velocity.y = aimGrace = 0;
  stick.firstElementChild.style.transform = "";
  if (track) {
    flush();
    return;
  }
  if (local && !locked && m.phase === "live") {
    goal = { ...local };
    pending = { type: "move", ...goal };
    flush();
  }
}
stick.onpointerup =
  stick.onpointercancel =
  stick.onlostpointercapture =
    release;
window.addEventListener("blur", release);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) release();
});
smash.onpointerdown = (e) => {
  if (e.button === 0) padPower();
};
function drive(dt) {
  if (track || finger === null || !local) return;
  if (aimGrace > 0) {
    aimGrace = Math.max(0, aimGrace - dt);
    return;
  }
  const { x: dx, y: dy } = stickStep(velocity, tilt, dt);
  if (!dx && !dy) return;
  const side = seat % 2 ? -1 : 1;
  if (locked) {
    const a = rawAim ?? m.flight.lock;
    setAim(landing(a.x + side * dx * 8, a.y + side * dy * 8, seat));
  } else {
    goal = destination(
      {
        x: local.x + side * dx * speed,
        y: Math.max(0.35, side * local.y + dy * speed),
      },
      seat,
    );
    pending = { type: "move", ...goal };
  }
}
function tick(now) {
  const held = track && taps.get(finger);
  if (held && now - held.timeStamp >= 260) {
    taps.delete(finger);
    if (local && !locked && showDestination && m.phase === "live") {
      showDestination = false;
      goal = { ...local };
      pending = { type: "move", ...goal };
      flush();
    }
  }
  const dt = Math.min(
    finger === null ? 0.05 : 0.085,
    Math.max(0, now - previous) / 1000,
  );
  drive(dt);
  frame = 0;
  if (pending && now - last >= 14) flush();
  if (local && goal) {
    move(local, goal, dt);
  }
  previous = now;
  paint();
  if (
    !m?.paused &&
    (serving || local || pending || m?.scene || now < pulseUntil)
  )
    frame = requestAnimationFrame(tick);
}
canvas.onpointermove = pointAt;
let lastTap = -Infinity;
canvas.onpointerdown = (e) => {
  if (m?.watch) return;
  if (e.button === 0) {
    pointAt(e);
    flush();
    if (e.pointerType !== "touch" || e.timeStamp - lastTap < 350)
      send({ type: locked && m.blocks && m.power[seat] ? "lob" : "power" });
    if (e.pointerType === "touch") lastTap = e.timeStamp;
  }
};
function sync() {
  if (m.watch) {
    if (!frame && !m.paused) frame = requestAnimationFrame(tick);
    return;
  }
  const active = !!(
    m.phase === "live" &&
    m.flight.receiver === seat &&
    m.flight.lock
  );
  if (active !== locked) {
    // Keep a held stick active across both transitions. Allow a moment
    // to centre it before moving the target after running into the zone.
    velocity.x = velocity.y = 0;
    aimGrace = active && finger !== null && (tilt.x || tilt.y) ? 0.12 : 0;
    showDestination = false;
    locked = active;
    $("#padMode").textContent = locked ? "Прицел" : "Бег";
    pending = null;
    rawAim = selected = null;
    canvas.style.cursor = locked ? "crosshair" : "";
    if (locked) {
      local = { ...m.players[seat] };
      goal = m.targets[seat];
    } else if (
      recovery &&
      m.phase === "live" &&
      !m.bots[seat] &&
      performance.now() - recovery.at < 300 &&
      (m.last === seat || m.flight.block)
    ) {
      goal = destination(recovery.move, seat);
      send(recovery.move);
    }
    recovery = null;
  }

  if (m.phase !== "live" || m.bots[seat]) {
    // A thumb held before the serve is still down on the first live frame.
    showDestination = false;
    if (m.scene?.type !== "toss" || m.bots[seat]) serveGoal = null;
    if (local || m.bots[seat]) release();
    local = null;
    goal = null;
  } else if (!local) {
    local = { ...m.players[seat] };
    goal = m.targets[seat];
    if (track && serveGoal) {
      goal = serveGoal;
      showDestination = true;
      send({ type: "move", ...goal });
    }
    serveGoal = null;
    previous = performance.now();
  } else {
    // Keep local input responsive while older snapshots are in transit.
    const p = m.players[seat],
      a = m.targets[seat];
    if (
      a.x === goal.x &&
      a.y === goal.y &&
      Math.hypot(p.x - a.x, p.y - a.y) < 0.01
    )
      local = { ...p };
  }
  if (!frame) frame = requestAnimationFrame(tick);
}
let key = "",
  hud = "";
const team = (i) => (i % 2 ? "Б" : "А");
$("#flipView").onclick = () => send({ type: "flipView" });
$("#pause").onclick = () => {
  if (!host || !m?.watch) return;
  send(
    m.phase === "over"
      ? { type: "rematch" }
      : { type: "pause", value: !m.paused },
  );
};
let statsKey = "";
function renderStats({ rallies, blocks, teams }) {
  // Only points and block touches change the counters. Camera flips do not.
  const key = rallies + "/" + blocks;
  if (statsKey === key) return;
  statsKey = key;
  $("#rallies").textContent = rallies;
  const rate = (wins, total) =>
    total ? wins + " (" + Math.round(100 * wins / total) + "%)" : "—";
  const rows = [
    ["Очки", (t) => t.points],
    ["Подачи", (t) => t.serves],
    ["На подаче", (t) => rate(t.holds, t.serves)],
    ["На приёме", (t) => rate(t.points - t.holds, rallies - t.serves)],
    ["Эйсы", (t) => t.aces],
    ["Ошибки подачи", (t) => t.faults],
    ["Касания блока", (t) => t.blocks],
    ["Очки блоком", (t) => t.kills],
  ];
  const body = $("#teamStats");
  body.replaceChildren();
  for (const [label, value] of rows) {
    const row = body.insertRow();
    const title = document.createElement("th");
    title.scope = "row";
    title.textContent = label;
    row.append(title);
    for (const t of teams) row.insertCell().textContent = value(t);
  }
}
const keepScreen = screenControl($("#keepScreen"), $("#screenStatus"));
function renderWatch() {
  keepScreen(m.started && !m.paused && m.phase !== "over");
  const waiting = !m.started;
  ready.hidden = !waiting || !host;
  ready.textContent = "Начать матч";
  $("#matchLink").hidden = !waiting;
  $("#watchStats").hidden = waiting;
  const over = m.phase === "over";
  const hint = $("#hint");
  const f = m.flight;
  hint.hidden = false;
  hint.classList.toggle("live", m.phase === "live" || m.scene?.type === "toss");
  hint.textContent = waiting
    ? host
      ? "Пригласите зрителей или начните матч"
      : "Ведущий скоро начнёт матч"
    : m.paused
      ? "Пауза"
      : m.phase === "live"
        ? "Пара " +
          team(m.last) +
          " · №" +
          (m.last < 2 ? 1 : 2) +
          " · " +
          (f.serve
            ? "Подача"
            : f.block
              ? "Блок"
              : f.strong
                ? "Сильный удар"
                : m.touches === 0
                  ? "Атака"
                  : m.touches === 1
                    ? "Приём"
                    : "Передача")
        : m.note || "Подаёт пара " + team(m.server);
  $("#board").classList.toggle(
    "toss",
    m.scene?.type === "toss" && m.server % 2 !== seat % 2,
  );
  $("#room h2").textContent =
    "Уровень · " +
    (m.easy ? "Детский" : ["Любитель", "Опытный", "Профи"][m.level]);
  const view = "Пара " + team(seat) + " внизу";
  $("#status").textContent =
    view + " · " + (m.blocks ? "Блок включён" : "Без блока");
  canvas.setAttribute("aria-label", "Матч роботов. " + view);
  if (!waiting) renderStats(m.stats);
  $("#pause").hidden = !host || waiting;
  $("#pause").disabled = over && !!m.scene;
  $("#pause").textContent = over ? "Реванш" : m.paused ? "Продолжить" : "Пауза";
  if (m.paused) paint();
  else sync();
}
function render() {
  if (m.paused) voice.stop();
  $("#looksBtn").disabled = m.watch
    ? !m.paused
    : m.phase === "live" || !!m.scene;
  if (picker.open) {
    if ($("#looksBtn").disabled) picker.close();
    else updatePicker();
  }
  $("#a").textContent = m.score[0];
  $("#b").textContent = m.score[1];
  $("#set").textContent =
    m.single ? "До " + m.single :
    Math.min(3, m.sets[0] + m.sets[1] + (m.phase === "over" ? 0 : 1)) +
    " партия · " + m.sets.join(":");
  if (m.watch) return renderWatch();
  ready.hidden = !!serving || !!m.scene || m.phase === "live" || m.bots[seat];
  $("#board").classList.toggle(
    "toss",
    m.scene?.type === "toss" && m.server % 2 !== seat % 2,
  );
  ready.disabled = m.phase === "ready" && m.ready[seat];
  ready.textContent =
    m.phase === "over"
      ? "Реванш"
      : ready.disabled
        ? "Ждём остальных…"
        : canServe()
          ? "Подать"
          : "Готов";
  const hint = $("#hint");
  hint.hidden = false;
  hint.classList.toggle("live", m.phase === "live");
  const g = guide(m, seat);
  const action =
    m.phase === "live" && attacking(m, m.flight)
      ? m.touches === 1
        ? "Атака со второго"
        : "Атака"
      : m.touches === 0
        ? "Приём"
        : "Передача";
  hint.textContent = g?.out
    ? "Мяч за линией"
    : g?.mine
      ? (g.inside ? "На месте · Ждите мяч" : "Ваш мяч · Кольцо на крестик") +
        " · " +
        action
      : m.phase === "live"
        ? m.bots[seat]
          ? "Войдёте после розыгрыша"
          : (m.flight.receiver === seat
              ? "Ваш мяч"
              : "Пара " +
                team(m.flight.receiver) +
                " · №" +
                (m.flight.receiver < 2 ? 1 : 2)) +
            " · " +
            action
        : m.note ||
          "Подаёт пара " + team(m.server) + " · №" + (m.server < 2 ? 1 : 2);
  const strong = m.phase === "live" && m.flight.strong;
  hint.classList.toggle("power", !!strong || !!m.power[seat]);
  if (strong && !m.power[seat])
    hint.textContent =
      "Мощный удар! · " +
      (g?.mine
        ? g.inside
          ? "На месте"
          : "Принимайте!"
        : "Пара " + team(m.last));
  else if (m.phase === "live" && m.power[seat])
    hint.textContent =
      "Удар заряжен · " +
      (g?.mine ? (g.inside ? "На месте" : "Кольцо на крестик") : "Ждите пас");
  else if (g?.mine && m.touches > 0)
    hint.textContent =
      (g.inside ? "На месте" : "Кольцо на крестик") + " · ЛКМ — удар";
  if (g?.mine && g.inside && attacking(m, m.flight))
    hint.textContent =
      (m.power[seat] ? "Удар заряжен" : "Атака") + " · Мышь ← → для прицела";
  if (m.scene?.type === "toss")
    hint.textContent =
      "Подаёт пара " + team(m.server) + " · №" + (m.server < 2 ? 1 : 2);
  // Keep the result banner off the far baseline while the mark is visible.
  const farPoint =
    m.scene?.type === "point" && m.scene.ball.y * (seat % 2 ? -1 : 1) < 0;
  hint.classList.toggle(
    "live",
    m.phase === "live" || m.scene?.type === "toss" || farPoint,
  );
  if (m.phase === "live" && m.blocks) {
    const f = m.flight;
    if (
      !f.serve &&
      !f.block &&
      f.y * (seat % 2 ? -1 : 1) > 0 &&
      m.touches === 0 &&
      Math.abs(m.players[seat].y) <= blockDepth &&
      m.ball.y * f.y < 0
    )
      hint.textContent = f.net
        ? blocker(m, f) === seat
          ? "Блок · Направление закрыто"
          : "Блок · К точке на сетке"
        : f.receiver === seat
          ? "Выше блока · Принимайте!"
          : "Выше блока · Страхует напарник";
    else if (f.block)
      hint.textContent =
        m.touches === 1
          ? "Касание блока · Осталось 2 удара"
          : g?.mine
            ? g.inside
              ? "Блок · На месте"
              : "После блока · Ваш мяч!"
            : g
              ? "После блока · Мяч напарника"
              : "Блок! · Мяч вернулся";
    else if (attacking(m, f) && f.receiver % 2 !== seat % 2)
      hint.textContent =
        Math.abs(m.players[seat].y) <= blockDepth
          ? "Блок · Закройте направление"
          : "Атака соперника · К сетке для блока";
  }
  const touch = pad.offsetHeight > 0;
  smash.disabled = !serving && (m.phase !== "live" || m.bots[seat]);
  smash.classList.toggle("charged", !!m.power[seat]);
  stick.dataset.action = m.power[seat]
    ? "Удар заряжен"
    : "Тап — удар · Удержание — стоп";
  smash.textContent = m.power[seat] ? "Заряжен" : "Сильный удар";
  if (serving) {
    hint.classList.add("live");
    stick.dataset.action = "Свайп — цель · Удержание — сила";
    smash.textContent = "Подать";
  }
  if (touch)
    hint.textContent = hint.textContent
      .replace("ЛКМ для силы", "Сильный удар")
      .replace("ЛКМ — удар", "Сильный удар")
      .replace("Мышь", track ? "Тачпад" : "Джойстик");
  const state = JSON.stringify([seat, m.started, m.bots, m.ready]);
  if (key !== state) {
    key = state;
    $("#room h2").textContent = m.easy
      ? "Детский режим"
      : "Роботы · " + ["Любитель", "Опытный", "Профи"][m.level];
    $("#seats").replaceChildren();
    for (let i of [0, 2, 1, 3]) {
      const b = document.createElement("button");
      b.disabled = m.started || !m.bots[i];
      b.style.color = i % 2 ? "#bf351e" : "#005cc4";
      b.textContent =
        team(i) +
        " · №" +
        (i < 2 ? 1 : 2) +
        "   " +
        (i === seat
          ? "Вы"
          : m.bots[i]
            ? m.started
              ? "Робот"
              : "Робот · Занять"
            : "Игрок") +
        (!m.bots[i] && m.ready[i] ? " ✓" : "");
      b.onclick = () => send({ type: "seat", seat: i });
      $("#seats").append(b);
    }
    $("#status").textContent =
      (m.blocks ? "Блок включён. " : "") +
      (m.started
        ? "Ваша пара " + team(seat) + " играет внизу."
        : "Можно занять место робота до первой подачи.");
  }
  sync();
  updateAimHint();
}
const format = $("#format"),
  level = $("#level"),
  blocks = $("#blocks");
try {
  const length = localStorage.getItem("vb-format");
  if (["11", "15", "21"].includes(length)) format.value = length;
  const saved = localStorage.getItem("vb-level");
  if ([...level.options].some((o) => o.value === saved)) level.value = saved;
  blocks.checked = localStorage.getItem("vb-blocks") === "true";
} catch {}
function connect(room) {
  if (!room)
    try {
      localStorage.setItem("vb-format", format.value);
      localStorage.setItem("vb-level", level.value);
      localStorage.setItem("vb-blocks", blocks.checked);
    } catch {}
  $("#error").textContent = "";
  $("#start").disabled = true;
  ws = new WebSocket(
    (location.protocol === "https:" ? "wss://" : "ws://") +
      location.host +
      "/ws",
  );
  let initial = true;
  ws.onopen = () =>
    ws.send(
      room ||
        (mode === "watch"
          ? "watch"
          : mode === "coop"
            ? "coop"
            : "doubles") +
          (level.value === "normal" ? "" : "-" + level.value) +
          (blocks.checked ? "-blocks" : "") +
          (format.value ? "-one" + format.value : ""),
    );
  ws.onmessage = (e) => {
    const data = JSON.parse(e.data);
    if (data.error) {
      $("#error").textContent =
        data.error === "full"
          ? "В комнате уже четыре игрока."
          : "Комната закрыта. Создайте новую.";
      ws.close();
      return;
    }
    if (data.id) {
      id = data.id;
      host = data.host;
      showControls(!!data.watch);
      if (data.watch) {
        if (initial && room) {
          sound = false;
          voice.refresh();
          $("#sound").innerHTML = icon("mute");
        }
        $("#observation").hidden = false;
        $("#seats").hidden = true;
        $("#looksBtn").hidden = !host;
        $("#matchLink").value =
          location.origin + location.pathname + location.search + "#" + id;
        $("#viewers").textContent = data.players + " из 4";
        $("#viewerRole").textContent = host ? "Вы ведущий" : "Вы зритель";
        hud = "";
      }
      if (initial && !room)
        preferred.forEach((girl, i) => send({ type: "kit", seat: i, girl }));
      if (initial && room && custom && !data.watch)
        send({ type: "kit", seat: data.seat, girl: preferred[0] });
      initial = false;
      history.replaceState(null, "", "#" + id);
      $("#setup").hidden = true;
      $("#room").hidden = false;
      pad.hidden = !!data.watch;
      if (pad.offsetHeight || (data.watch && innerWidth <= 950))
        $("#arena").scrollIntoView({ block: "nearest" });
    }
    if (data.match) {
      seat = data.seat;
      m = data.match;
      // Wait for the celebration to finish before highlighting the new position.
      if (m.watch || m.phase !== "ready" || m.scene) pulseUntil = 0;
      else if (m.changes !== shownChanges) {
        if (m.changes > shownChanges && !reducedMotion.matches)
          pulseUntil = performance.now() + 1200;
        shownChanges = m.changes;
      }
      if (serving && !canServe()) serveMode(false);
      snapshotTime = performance.now();
      m.events.forEach(beep);
      if (m.events.includes("point")) voice.point(m);
      else if (m.events.includes("toss")) voice.stop();
      const next = JSON.stringify([
        seat,
        m.phase,
        m.paused,
        m.last,
        m.flight?.serve,
        m.scene?.type,
        m.girls,
        m.score,
        m.sets,
        m.bots,
        m.ready,
        m.server,
        m.note,
        m.flight?.receiver,
        m.flight?.strong,
        !!m.flight?.lock,
        m.flight?.lock && outside(m.flight.lock),
        m.power[seat],
        m.easy,
        m.level,
        m.blocks,
        !!m.flight?.block,
        !!m.flight?.quick,
        !!m.power[m.flight?.receiver],
        m.blocks && m.flight && blocker(m, m.flight),
        m.blocks && m.flight && m.ball.y * m.flight.y < 0,
        m.blocks && Math.abs(m.players[seat].y) <= blockDepth,
        m.touches,
        !m.watch && guide(m, seat),
      ]);
      if (next !== hud) {
        hud = next;
        render();
      } else if (m.phase === "live" || m.scene) sync();
    }
  };
  ws.onclose = () => {
    keepScreen(false);
    voice.stop();
    serving = press = null;
    $("#serveMeter").hidden = true;
    pad.hidden = true;
    release();
    cancelAnimationFrame(frame);
    frame = 0;
    local = goal = pending = null;
    $("#start").disabled = false;
    if (!$("#error").textContent)
      $("#error").textContent =
        "Связь прервана. Обновите страницу для повторного входа.";
    ready.hidden = true;
    $("#flipView").disabled = $("#pause").disabled = true;
    $("#hint").hidden = false;
    $("#hint").textContent = $("#error").textContent;
  };
}
$("#start").onclick = () => {
  if (mode === "watch" && window.AudioContext) {
    audio ??= new AudioContext();
    audio.resume();
  }
  connect();
};
$("#matchLink").onclick = (event) => event.target.select();
$("#invite").onclick = async () => {
  try {
    await navigator.clipboard.writeText(location.href);
    $("#invite").textContent = "Ссылка скопирована";
    setTimeout(() => ($("#invite").textContent = "Скопировать ссылку"), 1800);
  } catch {
    prompt("Ссылка для друзей", location.href);
  }
};
$("#leave").onclick = () => {
  keepScreen(false);
  history.replaceState(null, "", "/");
  location.reload();
};
$("#modes button").click();
new ResizeObserver(paint).observe(canvas);
if (/^#[a-f0-9]{24}$/.test(location.hash)) connect(location.hash.slice(1));
