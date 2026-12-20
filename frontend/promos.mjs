// Built-in artwork only. External announcements are always plain text.
const posters = [
  ["Пляжный волейбол", "Играйте на песке", '<circle cx="60" cy="60" r="50" fill="#ffcd54"/><g fill="none" stroke="#fff" stroke-width="5"><circle cx="60" cy="60" r="49"/><path d="M60 60Q30 33 48 12M60 60Q98 50 108 70M60 60Q54 94 21 89M17 35Q10 56 36 83M71 13Q65 30 76 57M93 96Q82 80 56 75"/></g>'],
  ["Падел", "Соберите четвёрку", '<g transform="rotate(32 60 60)"><path stroke="white" stroke-width="14" d="M60 72V114"/><ellipse cx="60" cy="45" rx="34" ry="40" fill="#35c2be" stroke="white" stroke-width="5"/><path stroke="#10355f" stroke-width="6" stroke-linecap="round" stroke-dasharray="0 12" d="M48 21h25M42 33h37M42 45h37M42 57h37M48 69h25"/></g><circle cx="96" cy="90" r="13" fill="#ffcd54"/>'],
];

function card(index) {
  const [title, text, icon] = posters[index];
  const el = document.createElement("div");
  el.className = index ? "poster alt" : "poster";
  el.innerHTML = '<small>Арена76</small><svg viewBox="0 0 120 120" aria-hidden="true">' +
    icon + "</svg><b>" + title + "</b><span>" + text + "</span>";
  return el;
}

export function startPromos() {
  const params = new URLSearchParams(location.search);
  const banner = document.querySelector("#promo");
  const ticker = document.querySelector("#news");
  const track = ticker.querySelector("span");
  const controller = new AbortController();
  let images = [], news = [], current, loading = false, next = 0, nextLine = 0;

  async function rotate() {
    if (loading || params.get("banner") === "0") return;
    loading = true;
    try {
      const count = images.length || posters.length;
      for (let i = 0; i < count; i++) {
        const index = next++ % count;
        const key = images[index] ?? index;
        if (key === current) return;
        let el;
        if (images.length) {
          el = new Image();
          el.alt = "Арена76";
          el.src = key;
          try { await el.decode(); } catch { continue; }
          if (controller.signal.aborted || !images.includes(key)) return;
        } else el = card(index);
        current = key;
        const old = banner.lastElementChild;
        banner.append(el);
        banner.hidden = false;
        if (old) setTimeout(() => old.remove(), 800);
        return;
      }
      banner.hidden = true;
      current = undefined;
    } finally { loading = false; }
  }

  function nextMessage() {
    if (!news.length) return;
    track.classList.remove("running");
    track.textContent = news[nextLine++ % news.length];
    ticker.hidden = false;
    // One loop per message at about 110 pixels/s on a 1920-wide output.
    const seconds = track.offsetWidth / ticker.offsetWidth * 1920 / 110;
    track.style.setProperty("--duration", seconds + "s");
    track.classList.add("running");
  }
  track.addEventListener("animationiteration", nextMessage, { signal: controller.signal });

  async function refresh() {
    try {
      const response = await fetch("/tv-media/playlist", { signal: controller.signal });
      if (!response.ok) return;
      const data = await response.json();
      if (controller.signal.aborted) return;
      if (JSON.stringify(images) !== JSON.stringify(data.images) || current === undefined) {
        images = data.images;
        next = 0;
        rotate();
      }
      if (params.get("ticker") !== "0" && JSON.stringify(news) !== JSON.stringify(data.news)) {
        news = data.news;
        nextLine = 0;
        if (!news.length) {
          ticker.hidden = true;
          track.classList.remove("running");
        } else if (ticker.hidden) nextMessage();
      }
    } catch { /* Keep the last valid playlist during an interruption. */ }
  }
  refresh();
  const poll = setInterval(refresh, 30000);
  const cycle = setInterval(rotate, 20000);
  return () => {
    controller.abort();
    clearInterval(poll);
    clearInterval(cycle);
    ticker.hidden = banner.hidden = true;
  };
}
