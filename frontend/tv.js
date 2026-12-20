import { startPromos } from "./promos.mjs";
import { draw } from "./court.js";
import { playEffect } from "./sound.mjs";
import { commentator } from "./commentary.mjs";
import { screenControl } from "./screen.mjs";
import { broadcastScore, tvOptions } from "./broadcast.mjs";

const $ = (q) => document.querySelector(q);
const options = tvOptions(location.search);
const results = [];
const lines = [...document.querySelectorAll(".line")];
const teams = lines.map(row => row.firstElementChild.textContent);
const button = $("button");
const keepScreen = screenControl(document.createElement("input"), document.createElement("span"));
let stopPromos;
let audio, sound = !new URLSearchParams(location.search).has("training"), started = false, disconnected = false;
let m, lastSnapshot, lastDraw = -Infinity, scoreKey, interval, pendingBreak = false;
const voiceMode = { value: "full" };
const voice = commentator(voiceMode, document.createElement("span"), () => sound);
voiceMode.value = options.voice ? "full" : "off";

function enableAudio() {
  if (window.AudioContext) {
    audio ??= new AudioContext();
    audio.resume().catch(() => {});
  }
}

function paint(now) {
  const elapsed = !m || m.paused ? 0 : (now - lastSnapshot) / 1000;
  draw(m, 0, false, null, null, elapsed, null, undefined, false, null, 0, true, true);
}
new ResizeObserver(() => paint(performance.now())).observe($("canvas"));
function animate(now) {
  if (disconnected) return;
  if (!m?.paused && now - lastDraw >= 1000 / 30 - 1) {
    lastDraw = now;
    paint(now);
  }
  if (m?.phase !== "over" || m.scene) requestAnimationFrame(animate);
}

function scoreboard() {
  const score = broadcastScore(m, results);
  const key = [score.number, score.serving, ...m.sets, ...score.points].join("/");
  if (key === scoreKey) return;
  scoreKey = key;
  $("#format").textContent = "Партия " + score.number + "  ·  До " + score.target;
  lines.forEach((row, i) => {
    row.querySelector("i").classList.toggle("on", i === score.serving);
    row.querySelector("span").hidden = !!m.single;
    row.querySelector("span").textContent = m.sets[i];
    row.querySelector("b").textContent = score.points[i];
  });
}

function summary(final) {
  $("#shade").hidden = false;
  $("#score").hidden = true;
  const winner = Number(m.sets[1] > m.sets[0]);
  $("#title").textContent = final ? "Победа команды «" + teams[winner] + "»" :
    "Итоги " + results.length + "-й партии";
  $("#result").textContent = (m.single ? results[0] : m.sets).join(" : ");
  $("#details").textContent = (m.single ? "" : results.map(s => s.join(":")).join("  ·  ") + "   /   ") +
    "Розыгрышей за матч — " + m.stats.rallies;
  const table = $("table");
  table.hidden = false;
  table.replaceChildren();
  for (const [key, label] of [
    ["points", "Всего очков"], ["holds", "Очки на подаче"], ["aces", "Эйсы"],
    ["faults", "Ошибки подачи"], ["kills", "Очки блоком"],
  ]) {
    const row = table.insertRow();
    row.insertCell().textContent = m.stats.teams[0][key];
    row.appendChild(document.createElement("th")).textContent = label;
    row.insertCell().textContent = m.stats.teams[1][key];
  }
  $("footer").textContent = final ? "Матч завершён" : "Далее · Партия " + (results.length + 1);
  if (final) {
    socket.close();
    keepScreen(false);
    document.body.classList.remove("live");
  }
}

let socket;
function send(type, value) {
  if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify({ type, value }));
}
function receive({ data }) {
  const packet = JSON.parse(data);
  if (packet.error) return socket.close();
  if (!packet.match) return;
  m = packet.match;
  lastSnapshot = performance.now();
  scoreboard();
  if (!started) {
    if (button.hidden) {
      paint(lastSnapshot);
      button.hidden = false;
      $("footer").textContent = "Enter · Старт     /     F · Полный экран";
      if (options.auto) start();
    }
    return;
  }
  if (!m.started) return;
  if (sound && audio?.state === "running")
    for (const event of m.events) playEffect(audio, event);
  if (m.events.includes("point")) voice.point(m);
  if (m.events.includes("toss")) voice.stop();
  if (m.phase === "over") {
    if (!m.scene && !$("#score").hidden) summary(true);
    return;
  }
  // Finish the celebration, then hold the next serve for the statistics.
  if (m.scene?.setWon) pendingBreak = true;
  if (pendingBreak && !m.scene && m.phase === "ready") {
    pendingBreak = false;
    send("pause", true);
    summary(false);
    interval = setTimeout(() => {
      interval = null;
      $("#shade").hidden = true;
      $("#score").hidden = false;
      send("pause", false);
    }, 7000);
  }
  if (m.phase === "live") pendingBreak = false;
  $("#pause").hidden = !m.paused || !!interval;
  keepScreen(!m.paused || !!interval);
}

function start() {
  if (started || disconnected || button.hidden) return;
  enableAudio();
  started = true;
  document.body.classList.add("live");
  $("footer").textContent = "Начало матча";
  button.hidden = true;
  requestAnimationFrame(animate);
  setTimeout(() => {
    if (disconnected) return;
    $("#shade").hidden = true;
    $("#score").hidden = false;
    stopPromos = startPromos();
    send("start");
  }, 3000);
}
button.onclick = start;
document.addEventListener("pointerdown", enableAudio, { once: true });
document.addEventListener("keydown", e => {
  if (e.repeat || e.ctrlKey || e.altKey || e.metaKey) return;
  if (e.code === "KeyF") {
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen?.().catch(() => {});
  }
  if (e.code === "KeyM") {
    enableAudio();
    sound = !sound;
    voice.refresh();
  }
  if (e.code === "KeyV") {
    voiceMode.value = voiceMode.value === "off" ? "full" : "off";
    voice.refresh();
  }
  if (e.code === "Enter") {
    if (disconnected || (m?.phase === "over" && !m.scene)) location.reload();
    else start();
  }
  if (e.code === "Space" && m?.started && m.phase !== "over" && !interval) {
    e.preventDefault();
    send("pause", !m.paused);
  }
});

$("#details").textContent = "Профи · Блок включён · " +
  (options.single ? "Одна партия до " + options.single : "До двух побед в партиях");
$("footer").textContent = "Подключение к площадке…";
socket = new WebSocket((location.protocol === "https:" ? "wss://" : "ws://") + location.host + "/ws");
socket.onopen = () => socket.send(options.request);
socket.onmessage = receive;
socket.onclose = () => {
  stopPromos?.();
  if (m?.phase === "over" && !m.scene) return;
  disconnected = true;
  clearTimeout(interval);
  voice.stop();
  keepScreen(false);
  document.body.classList.remove("live");
  $("#score").hidden = $("#pause").hidden = button.hidden = $("table").hidden = true;
  $("#shade").hidden = false;
  $("#title").textContent = "Связь с площадкой прервана";
  $("#details").textContent = "";
  $("footer").textContent = "Enter · Новый матч";
};
