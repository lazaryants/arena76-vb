import { setupSources } from "./admin-feed.mjs";
const $ = q => document.querySelector(q);
const editor = $("#editor"), fields = editor.elements, settings = $("#settings");
const file = $('input[type="file"]'), preview = $("#preview");
let state, editing, picture, notice, busy = false, generation = 0;
function message(text) {
  const out = $("output");
  clearTimeout(notice);
  out.hidden = false;
  out.textContent = text;
  notice = setTimeout(() => out.hidden = true, 6000);
}
for (const select of settings.querySelectorAll("select")) {
  for (const [value, title] of [["arena","Встроенные Арена76"],["partner","Резерв партнёров"],["off","Не показывать"]])
    select.add(new Option(title, value));
}
async function request(action) {
  if (busy) return false;
  busy = true;
  try {
    const response = await fetch("/admin/api", action ? {
      method:"POST", headers:{"Content-Type":"application/json"},
      body:JSON.stringify({ ...action, version:state.version })
    } : {});
    if (!response.ok) throw Error(response.status === 409 ? "Расписание изменилось. Обновите страницу." :
      "Не удалось выполнить запрос. Проверьте данные и доступ к серверу.");
    state = await response.json();
    updateLiveStatus();
    render();
    if (action) message("Сохранено. Эфир обновится в течение 30 секунд.");
    return true;
  } catch (error) { message(error.message); return false; }
  finally { busy = false; }
}
function format(day) { return day.split("-").reverse().join("."); }
function status(item) {
  if (!item.enabled) return "Отключено";
  if (item.from && item.from > state.today) return "Запланировано";
  if (item.until && item.until < state.today) return "Завершено";
  if (item.partner) return state[item.kind] === "partner" ? "В резерве" : "Резерв отключён";
  return "Активно";
}
function render() {
  $("#today").textContent = format(state.today) + " · Москва · Обновление эфира каждые 30 секунд";
  for (const key of ["text","banner"]) settings.elements[key].value = state[key];
  $("#total").textContent = "Расписание · " + state.items.length;
  const list = $("#list");
  list.replaceChildren();
  if (!state.items.length) list.textContent = "В панели пока нет объявлений.";
  for (const item of state.items) {
    const row = document.createElement("div");
    row.className = "row";
    if (item.file) {
      const img = new Image();
      img.src = "/admin/img/" + item.file;
      row.append(img);
    }
    const info = document.createElement("div");
    const label = document.createElement("em"), dates = document.createElement("small");
    label.textContent = [item.file ? "Баннер" : "Строка",item.partner ? "Партнёр" : "Арена76",status(item)].join(" · ");
    dates.textContent = [item.from && "с " + format(item.from), item.until && "по " + format(item.until)].filter(Boolean).join(" ") || "Без ограничения по датам";
    info.append(label, document.createElement("br"), item.title, dates);
    const buttons = document.createElement("div");
    buttons.className = "buttons";
    function add(title, handler) {
      const button = document.createElement("button");
      button.textContent = title;
      button.onclick = handler;
      buttons.append(button);
    }
    add("Изменить", () => edit(item));
    add(item.enabled ? "Отключить" : "Включить", async () => {
      if (await request({ ...item, action:"save", enabled:!item.enabled }) && editing === item.id)
        fields.enabled.checked = !item.enabled;
    });
    add("Удалить", async () => {
      if (confirm("Удалить «" + item.title + "»?") && await request({ action:"delete", id:item.id }) && editing === item.id) edit();
    });
    row.append(info, buttons);
    list.append(row);
  }
}
function mode() {
  const banner = fields.kind.value === "banner";
  $("#art").hidden = !banner;
  $("#caption").textContent = banner ? "Название для расписания" : "Текст объявления";
  file.required = banner && !editing;
}
function edit(item) {
  generation++;
  editor.reset();
  editor.querySelector("button").disabled = false;
  editing = item?.id;
  picture = null;
  fields.kind.disabled = !!item;
  editor.querySelector("h2").textContent = item ? "Изменить объявление" : "Новое объявление";
  preview.hidden = !item?.file;
  if (item) {
    for (const key of ["kind","title","from","until"]) fields[key].value = item[key];
    fields.source.value = item.partner ? "partner" : "own";
    fields.enabled.checked = item.enabled;
    if (item.file) preview.src = "/admin/img/" + item.file;
    editor.scrollIntoView({block:"nearest"});
  }
  mode();
}
file.onchange = async () => {
  const seq = ++generation;
  picture = null;
  preview.hidden = true;
  const src = file.files[0];
  if (!src) return;
  editor.querySelector("button").disabled = true;
  try {
    if (src.size > 4194304 || !["image/jpeg","image/png","image/webp"].includes(src.type)) throw Error();
    const image = await createImageBitmap(src);
    if (seq !== generation) { image.close(); return; }
    const canvas = document.createElement("canvas");
    canvas.width = 576; canvas.height = 768;
    const ctx = canvas.getContext("2d");
    const k = Math.min(576/image.width,768/image.height);
    ctx.fillStyle = "#08233a";
    ctx.fillRect(0,0,576,768);
    ctx.drawImage(image,(576-image.width*k)/2,(768-image.height*k)/2,image.width*k,image.height*k);
    image.close();
    const data = canvas.toDataURL("image/webp",.92);
    if (!data.startsWith("data:image/webp")) throw Error();
    preview.src = picture = data;
    preview.hidden = false;
    if (!fields.title.value) fields.title.value = src.name;
  } catch {
    if (seq === generation) { file.value = ""; message("Не удалось подготовить макет. Используйте PNG, JPG или WebP до 4 МиБ в Chromium."); }
  } finally { if (seq === generation) editor.querySelector("button").disabled = false; }
};
fields.kind.onchange = mode;
$("#cancel").onclick = () => edit();
editor.onsubmit = async e => {
  e.preventDefault();
  const data = Object.fromEntries(new FormData(editor));
  if (data.from && data.until && data.from > data.until) return message("Дата окончания раньше даты начала.");
  if (!data.title.trim()) return message("Заполните текст или название.");
  if (await request({ action:"save", id:editing, ...data, kind:fields.kind.value,
    partner:data.source === "partner", enabled:fields.enabled.checked, data:picture })) edit();
};
settings.onsubmit = e => {
  e.preventDefault();
  request({ action:"settings", ...Object.fromEntries(new FormData(settings)) });
};
edit();
request();

setupSources((title, image) => {
  if ((editing || fields.title.value || picture) && !confirm("Заменить содержимое редактора?")) return;
  edit();
  fields.kind.value = image ? "banner" : "text";
  fields.source.value = "partner";
  fields.enabled.checked = false;
  fields.title.value = title;
  mode();
  if (image) {
    const transfer = new DataTransfer();
    transfer.items.add(image);
    file.files = transfer.files;
    file.dispatchEvent(new Event("change"));
  }
  editor.scrollIntoView({block:"center"});
  message("Черновик партнёра. Проверьте материал, задайте даты и разрешите показ перед сохранением.");
});

async function updateLiveStatus() {
  const line = $("#liveStatus");
  try {
    const response = await fetch("/tv-media/playlist");
    if (!response.ok) throw Error();
    const {images, news, builtins} = await response.json();
    const banners = images.length ? images.length + " шт." : builtins ? "встроенные Арена76" : "нет";
    line.textContent = "Рабочий эфир · Баннеры — " + banners + " · Сообщений в строке — " + news.length;
  } catch {
    line.textContent = "Не удалось проверить материалы рабочего эфира.";
  }
}
setInterval(updateLiveStatus, 30000);
