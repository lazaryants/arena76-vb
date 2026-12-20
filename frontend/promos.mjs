// Only bundled illustrations are markup. The ticker always uses textContent.
const posters = [
  ["Игра онлайн", "Настольный\nтеннис", "ttennis.arena76.top", "#b43757",
    '<g transform="rotate(33 60 60)"><rect x="51" y="62" width="18" height="58" rx="6" fill="#ffce86"/><ellipse cx="60" cy="45" rx="38" ry="42" fill="#ff6450" stroke="#fff2cc" stroke-width="4"/><path d="M32 71H88L73 86H47Z" fill="#102942"/></g><circle cx="95" cy="90" r="15" fill="white"/><path d="M79 94H58M77 87H68" stroke="#ffc262" stroke-width="4" stroke-linecap="round"/>'],
  ["Игра онлайн", "Пляжный\nволейбол", "vb.arena76.top", "#007d86",
    '<circle cx="60" cy="60" r="50" fill="#ffcd54"/><g fill="none" stroke="#fff" stroke-width="5"><circle cx="60" cy="60" r="49"/><path d="M60 60Q30 33 48 12M60 60Q98 50 108 70M60 60Q54 94 21 89M17 35Q10 56 36 83M71 13Q65 30 76 57M93 96Q82 80 56 75"/></g>'],
  ["Арена76", "Падел", "Соберите четвёрку", "#1457bc",
    '<g transform="rotate(32 60 60)"><path stroke="white" stroke-width="14" d="M60 72V114"/><ellipse cx="60" cy="45" rx="34" ry="40" fill="#35c2be" stroke="white" stroke-width="5"/><path stroke="#10355f" stroke-width="6" stroke-linecap="round" stroke-dasharray="0 12" d="M48 21h25M42 33h37M42 45h37M42 57h37M48 69h25"/></g><circle cx="96" cy="90" r="13" fill="#ffcd54"/>'],
  ["Арена76", "Кёрлинг", "Две дорожки", "#007a9a",
    '<ellipse cx="60" cy="93" rx="56" ry="17" fill="#53bde6"/><ellipse cx="60" cy="93" rx="43" ry="12" fill="#fff"/><ellipse cx="60" cy="93" rx="24" ry="7" fill="#ff6553"/><rect x="12" y="40" width="96" height="48" rx="22" fill="#c3d6de"/><path d="M12 60H108V70H12Z" fill="#678199"/><ellipse cx="60" cy="41" rx="42" ry="13" fill="#fff"/><ellipse cx="60" cy="41" rx="30" ry="9" fill="#e84438"/><path d="M78 39V26Q78 18 67 18H37" stroke="#ff6250" stroke-width="11" fill="none" stroke-linecap="round"/>'],
  ["Арена76 ТВ", "Матч\nроботов", "vb.arena76.top/tv", "#5b449f",
    '<rect x="6" y="19" width="108" height="75" rx="10" fill="#11233f" stroke="#fff" stroke-width="6"/><path d="M48 35L81 56L48 77Z" fill="#ffce54"/><path d="M60 94V106M36 107H84" stroke="#fff" stroke-width="6" stroke-linecap="round"/><circle cx="99" cy="33" r="5" fill="#ff5a47"/>'],
  ["Арена76", "Спортивные\nтрансляции", "studio.arena76.top", "#006b79",
    '<path d="M19 78L5 102H83L68 78" fill="#9abfcd"/><rect x="6" y="34" width="76" height="54" rx="10" fill="#fff"/><path d="M86 49L113 35V88L86 73Z" fill="#ffcc4f"/><circle cx="28" cy="60" r="12" fill="#057286"/><circle cx="28" cy="60" r="6" fill="#8ee4dc"/><path d="M32 34V22H62" stroke="#fff" stroke-width="7" stroke-linecap="round" fill="none"/><circle cx="67" cy="49" r="5" fill="#ff5949"/>'],
  ["Арена76", "Пиклбол", "Попробуйте игру", "#237766",
    '<g transform="rotate(-29 60 60)"><rect x="53" y="66" width="14" height="53" rx="5" fill="#fff"/><path d="M26 17Q26 6 38 6H82Q94 6 94 17V62L70 81H50L26 62Z" fill="#19aab3" stroke="#fff" stroke-width="4"/><path d="M29 48L90 19V36L29 65Z" fill="#ffe497"/></g><circle cx="27" cy="91" r="22" fill="#ffd352"/><path d="M20 81h16M14 92h26M21 102h15" stroke="#735b28" stroke-width="7" stroke-linecap="round" stroke-dasharray="0 13"/>'],
  ["Арена76", "Настольный\nтеннис", "Сыграйте в зале", "#3c548d",
    '<path d="M23 83V105M97 83V105" stroke="#d0ddea" stroke-width="8"/><path d="M23 31H97L115 87H5Z" fill="#128cca" stroke="white" stroke-width="4"/><path d="M60 31V86" stroke="#fff" stroke-width="3"/><path d="M10 57V41H110V57" fill="#102642" stroke="#fff" stroke-width="3"/><path d="M72 18Q99 20 90 67" fill="none" stroke="#ffda74" stroke-dasharray="4 4" stroke-width="3"/><circle cx="62" cy="18" r="10" fill="#ffcd52"/>'],
];

function card(index) {
  const [category, title, text, accent, icon] = posters[index];
  const el = document.createElement("div");
  el.className = "poster";
  el.style.setProperty("--accent", accent);
  el.innerHTML = '<small>' + category + '</small><svg viewBox="0 0 120 120" aria-hidden="true">' +
    icon + "</svg><b>" + title + "</b><span>" + text + "</span>";
  return el;
}

export function startPromos() {
  const params = new URLSearchParams(location.search);
  const training = params.get("training") === "1" && window.parent !== window;
  const slots = [document.querySelector("#promo"), document.querySelector("#promoLeft")];
  const ticker = document.querySelector("#news");
  const track = ticker.querySelector("span");
  const controller = new AbortController();
  let builtins = true, images = [], news = [], current, loading = false, next = 0, nextLine = 0;

  async function rotate() {
    if ((!builtins && !images.length) || loading || params.get("banner") === "0") return;
    loading = true;
    const list = images;
    const count = list.length || posters.length;
    const pair = [];
    try {
      if (current && count <= 2 && current.length === count) return;
      for (let i = 0; i < count && pair.length < 2; i++) {
        const index = next++ % count;
        if (!list.length) {
          pair.push({ key: index, el: card(index) });
          continue;
        }
        const key = list[index];
        const el = new Image();
        el.alt = "Арена76";
        el.src = key;
        try { await el.decode(); } catch { continue; }
        pair.push({ key, el });
      }
      if (controller.signal.aborted || list !== images) return;
      slots.forEach((slot, i) => {
        // Keep a lone uploaded banner on the right, without a duplicate.
        const item = pair[pair.length - 1 - i];
        slot.hidden = !item;
        if (!item) return slot.replaceChildren();
        if (current?.[i] === item.key) return;
        const old = slot.lastElementChild;
        slot.append(item.el);
        if (old) setTimeout(() => old.remove(), 800);
      });
      current = pair.map(item => item.key).reverse();
    } finally {
      loading = false;
      if (list !== images && !controller.signal.aborted) rotate();
    }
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

  function apply(data) {
    if (builtins !== (data.builtins !== false) || JSON.stringify(images) !== JSON.stringify(data.images) || current === undefined) {
      builtins = data.builtins !== false;
      images = data.images;
      if (!builtins && !images.length) slots.forEach(slot => { slot.hidden = true; slot.replaceChildren(); });
      current = undefined;
      next = 0;
      rotate();
    }
    if (params.get("ticker") !== "0" && JSON.stringify(news) !== JSON.stringify(data.news)) {
      news = data.news;
      nextLine = 0;
      if (!news.length) {
        ticker.hidden = true;
        track.classList.remove("running");
      } else if (ticker.hidden || !news.includes(track.textContent)) nextMessage();
    }
  }

  async function refresh() {
    try {
      const response = await fetch(params.get("demo") === "1" ? "/tv-media/examples" : "/tv-media/playlist", { signal: controller.signal });
      if (!response.ok) return;
      const data = await response.json();
      if (controller.signal.aborted) return;
      apply(data);
    } catch { /* Keep the last valid playlist during an interruption. */ }
  }
  let poll;
  if (training) {
    window.addEventListener("message", event => {
      if (event.source !== window.parent || event.origin !== location.origin ||
          event.data?.type !== "training") return;
      import("./training.mjs").then(({ trainingList }) => {
        if (!controller.signal.aborted) apply(trainingList(event.data));
      });
    }, {signal:controller.signal});
    window.parent.postMessage({type:"training-ready"}, location.origin);
  } else {
    refresh();
    poll = setInterval(refresh, 30000);
  }
  const cycle = setInterval(rotate, 20000);
  return () => {
    controller.abort();
    clearInterval(poll);
    clearInterval(cycle);
    ticker.hidden = true;
    slots.forEach(slot => slot.hidden = true);
  };
}
