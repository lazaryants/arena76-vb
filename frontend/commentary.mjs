// One announcement per completed rally. The order is always blue, then red.
export function announcePoint(m, mode) {
  const p = m.scene;
  if (mode === "off" || p?.type !== "point" || !p.score) return "";
  const score = p.score.join(", ");
  if (mode === "score") return score;
  const pair = p.team ? "красные" : "синие";
  if (m.phase === "over") return score + ". Победили " + pair + "!";
  if (p.setWon) return score + ". Партию выиграли " + pair + ".";
  if (p.switched) return score + ". Смена сторон.";
  const finish = {
    ace: "Эйс!",
    fault: "Ошибка подачи.",
    block: "Отличный блок!",
    spike: "Мощный удар!",
  }[p.finish];
  if (finish) return score + ". " + finish;
  if (!p.double) return score + ". Подают " + pair + ".";
  if (p.reason === "Аут" || p.reason === "Сетка") return score + ". " + p.reason + ".";
  return score;
}

export function commentator(select, note, enabled) {
  let synth, active;
  const mode = () => select.value;
  function status(text = "") {
    note.hidden = !text;
    note.textContent = text;
  }
  function stop() {
    if (active) {
      active = null;
      synth.cancel();
    }
  }
  function check() {
    if (mode() === "off") return status();
    if (!enabled()) return status("Включите звук вверху страницы.");
    synth = window.speechSynthesis;
    if (!synth || !window.SpeechSynthesisUtterance)
      return status("Браузер не поддерживает озвучку.");
    const voice = synth.getVoices().find(v => v.localService && /^ru(-|_|$)/i.test(v.lang));
    status(voice ? "Сначала счёт синих, затем красных." : "Русский голос не найден. Проверьте голоса в системе.");
    return voice;
  }
  function say(text) {
    stop();
    const voice = check();
    if (!voice || !text) return;
    const line = new SpeechSynthesisUtterance(text);
    line.voice = voice;
    line.lang = voice.lang;
    line.rate = 1.12;
    line.onend = () => { if (active === line) active = null; };
    line.onerror = () => {
      if (active !== line) return;
      active = null;
      status("Голос недоступен. Попробуйте выбрать режим заново.");
    };
    active = line;
    try { synth.speak(line); } catch { line.onerror(); }
  }
  select.onchange = () => {
    try { localStorage.setItem("vb-voice", mode()); } catch {}
    say(mode() === "score" ? "Ноль, ноль" : "Комментатор включён.");
  };
  try {
    const saved = localStorage.getItem("vb-voice");
    if (saved === "score" || saved === "full") select.value = saved;
  } catch {}
  window.speechSynthesis?.addEventListener?.("voiceschanged", check);
  document.addEventListener("visibilitychange", () => { if (document.hidden) stop(); });
  check();
  return {
    stop,
    refresh() { stop(); check(); },
    point(m) {
      if (mode() !== "off" && enabled() && !document.hidden)
        say(announcePoint(m, mode()));
    },
  };
}
