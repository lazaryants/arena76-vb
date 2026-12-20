// Keep the viewer's display awake only while the visible match is running.
export function screenControl(toggle, note) {
  let playing = false, lock = null, pending = false;
  const wanted = () => playing && toggle.checked && !document.hidden;

  function status(text = "") {
    note.textContent = text;
    note.hidden = !text;
  }
  try {
    toggle.checked = localStorage.getItem("vb-keep-screen") !== "off";
  } catch {}
  if (!navigator.wakeLock?.request) {
    toggle.checked = false;
    toggle.disabled = true;
    status("Браузер не поддерживает эту функцию. Откройте ссылку во внешнем браузере.");
    return () => {};
  }

  async function update() {
    if (!wanted()) {
      const old = lock;
      lock = null;
      status();
      if (old) await old.release().catch(() => {});
      return;
    }
    if (pending || (lock && !lock.released)) return;
    pending = true;
    try {
      const next = await navigator.wakeLock.request("screen");
      // A request may resolve after a pause or a tab switch.
      if (!wanted()) {
        next.release().catch(() => {});
        return;
      }
      if (next.released) throw new Error("released");
      lock = next;
      status("Экран останется включённым.");
      next.addEventListener("release", () => {
        if (lock !== next) return;
        lock = null;
        if (wanted()) status("Устройство сняло запрет на отключение экрана. Включите флажок повторно.");
      }, { once: true });
    } catch {
      if (wanted()) status("Экран может погаснуть. Проверьте энергосбережение или откройте ссылку во внешнем браузере.");
    } finally {
      pending = false;
    }
  }
  toggle.onchange = () => {
    try {
      localStorage.setItem("vb-keep-screen", toggle.checked ? "on" : "off");
    } catch {}
    update();
  };
  document.addEventListener("visibilitychange", update);
  return (active) => {
    if (playing === active) return;
    playing = active;
    update();
  };
}
