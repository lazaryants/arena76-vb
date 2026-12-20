import { sampleText } from "./training.mjs";

function https(address) {
  const url = new URL(address);
  if (url.protocol !== "https:" || url.username || url.password) throw Error();
  return url.href;
}

export function parseFeed(data) {
  const {news = [], images = []} = data;
  if (![news, images].every(list => Array.isArray(list) && list.length <= 10 &&
    list.every(s => typeof s === "string" && s.trim())) || !news.length && !images.length ||
    news.some(s => s.length > 300)) throw Error();
  return { news: news.map(s => s.trim()), images: images.map(https) };
}

async function download(url, limit) {
  const r = await fetch(https(url), {credentials:"omit", referrerPolicy:"no-referrer",
    redirect:"error", signal:AbortSignal.timeout(12000)});
  if (!r.ok || !r.body) throw Error();
  const reader = r.body.getReader(), chunks = [];
  let size = 0;
  for (;;) {
    const {done, value} = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > limit) { await reader.cancel(); throw Error(); }
    chunks.push(value);
  }
  return new Blob(chunks, {type:(r.headers.get("content-type") || "").split(";")[0]});
}

export function setupSources(draft) {
  const $ = id => document.getElementById(id);
  const source = $("provider"), connect = $("connect"), external = $("external");
  const guide = $("guide"), training = $("training"), catalog = $("catalog");
  const intro = guide.textContent;
  let frame, generation = 0;
  function update() {
    const own = $("own").checked, banners = $("showBanners").checked, text = $("showText").checked;
    $("what").textContent = own ? "Есть свои объявления. В кадре только материалы Арены76." :
      "Своих объявлений нет. " + (banners ? "Баннеры партнёров включены. " : "Баннеры скрыты. ") +
      (text ? "В строке идут сообщения партнёров." : "Строка скрыта.");
    frame?.contentWindow.postMessage({type:"training",own,banners,text}, location.origin);
  }
  window.addEventListener("message", event => {
    if (frame && event.origin === location.origin && event.source === frame.contentWindow &&
      event.data?.type === "training-ready") update();
  });
  training.onchange = update;
  $("fullDemo").onclick = async () => {
    if (!frame) return;
    try {
      await frame.requestFullscreen();
    } catch {
      guide.textContent = "Браузер не разрешил полный экран. Откройте панель в отдельном окне и попробуйте снова.";
    }
  };
  function reset() {
    generation++;
    frame?.remove();
    frame = null;
    training.hidden = true;
    catalog.replaceChildren();
    const kind = source.value;
    $("feed").hidden = kind !== "partner";
    external.hidden = !["admitad","yandex"].includes(kind);
    connect.hidden = !external.hidden;
    connect.disabled = false;
    connect.textContent = kind === "partner" ? "Загрузить каталог" : "Подключить демо";
    if (kind === "admitad") {
      external.href = "https://promo.admitad.com/ru";
      external.textContent = "Открыть Admitad ↗";
      guide.textContent = "Партнёрские программы. Уточните у рекламодателя возможность показа в видеотрансляции и записи. Согласованные файлы и тексты добавьте ниже как «Партнёр · резерв». Автоматического подключения нет.";
    } else if (kind === "yandex") {
      external.href = "https://yandex.ru/support/partner/ru/video/";
      external.textContent = "Условия Яндекса ↗";
      guide.textContent = "InStream показывает видеорекламу через SDK в плеере. Это отдельная интеграция. Сеть не подключена к боковым баннерам и строке.";
    } else guide.textContent = kind === "partner"
      ? "Разовый импорт из доверенного источника. Выберите материал, проверьте его и сохраните в расписании. Автопубликации нет." : intro;
  }
  source.onchange = reset;
  $("disconnect").onclick = reset;
  function showList(news, images, seq) {
    catalog.replaceChildren();
    const info = document.createElement("b");
    info.textContent = "Получено сообщений — " + news.length + ", баннеров — " + images.length;
    catalog.append(info);
    function entry(title, url) {
      const row = document.createElement("div"), label = document.createElement("div");
      row.className = "row";
      label.textContent = title;
      row.append(label);
      if (!training.hidden) { catalog.append(row); return; }
      const button = document.createElement("button");
      button.textContent = "В редактор";
      button.onclick = async () => {
        if (!url) return draft(title);
        button.disabled = true;
        try {
          const blob = await download(url, 4194304);
          if (!["image/png","image/jpeg","image/webp"].includes(blob.type)) throw Error();
          if (seq === generation) draft(title,new File([blob],"partner",{type:blob.type}));
        } catch { button.textContent = "Ошибка загрузки · повторить"; }
        finally { button.disabled = false; }
      };
      row.append(button);
      catalog.append(row);
    }
    for (const message of news) entry(message);
    images.forEach((url,i) => {
      if (!training.hidden) entry("Баннер · " + url);
      else entry("Баннер " + (i+1) + " · " + new URL(url).hostname,url);
    });
  }
  connect.onclick = async () => {
    const seq = ++generation;
    if (source.value === "training") {
      connect.hidden = true;
      training.hidden = false;
      $("own").checked = false;
      $("showText").checked = $("showBanners").checked = true;
      guide.textContent = "Подключён учебный источник. Переключайте наличие своих объявлений и форматы резерва. «Демо на весь экран» развернёт этот матч. «Рабочий эфир» откроет другую игру по сохранённому расписанию.";
      frame = document.createElement("iframe");
      frame.title = "Учебный матч с рекламой партнёров";
      frame.src = "/tv?training=1&auto=1&voice=0&to=11";
      $("screen").append(frame);
      update();
      showList(sampleText,["Спортмагазин «Линия мяча»","Кафе «Третий сет»"],seq);
      return;
    }
    connect.disabled = true;
    catalog.textContent = "Загрузка…";
    try {
      const data = await download($("url").value,65536);
      const {news,images} = parseFeed(JSON.parse(await data.text()));
      if (generation === seq) showList(news,images,seq);
    } catch {
      if (generation === seq) catalog.textContent = "Каталог не загружен. Проверьте HTTPS, доступ CORS и формат JSON. Лимит 64 КиБ.";
    } finally { if (generation === seq) connect.disabled = false; }
  };
  reset();
}
