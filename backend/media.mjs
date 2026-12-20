import { select } from "./schedule.mjs";
import { open, readdir, lstat } from "node:fs/promises";
import { constants } from "node:fs";
import { join } from "node:path";

const examples = [
  "Настольный теннис онлайн  •  Сыграйте с роботом или отправьте другу ссылку на матч  •  ttennis.arena76.top",
  "Пляжный волейбол 2 × 2  •  Выберите уровень соперников и выходите на виртуальный песок  •  vb.arena76.top",
  "Арена76 ТВ  •  В эфире четыре робота. Исход каждого розыгрыша решается на площадке  •  vb.arena76.top/tv",
  "Падел в «Арене76»  •  Соберите четвёрку и попробуйте сыграть мяч после отскока от стекла",
  "Студия Арена76  •  Смотрите матчи с разных камер спортивного комплекса  •  studio.arena76.top",
  "Кёрлинг  •  Две ледовые дорожки в «Арене76». Пригласите друзей на игру",
  "Пляжный волейбол онлайн  •  Включите ручную подачу и попробуйте попасть в дальний угол  •  vb.arena76.top",
  "Арена76 ТВ  •  Хотите увидеть короткий матч? Откройте партию до 11 очков  •  vb.arena76.top/tv?to=11",
];
const types = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp" };
const banner = /^[a-z0-9_-][a-z0-9_.-]{0,99}\.(png|jpe?g|webp)$/i;
const limit = 4 * 1024 * 1024;
async function read(dir, name, max) {
  const file = await open(join(dir, name), constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
  try {
    const stat = await file.stat();
    if (!stat.isFile() || stat.size > max) throw Error("Invalid TV media");
    return await file.readFile();
  } finally {
    await file.close();
  }
}

export async function media(dir, name, schedule) {
  if (name.startsWith("spot/")) {
    const playlist = JSON.parse((await media(dir, "playlist", schedule))[1]);
    return playlist.images.includes("/tv-media/" + name) ? schedule.image(name.slice(5)) : null;
  }
  const ext = banner.exec(name)?.[1];
  if (ext) return [types[ext.toLowerCase()], await read(dir, name, limit)];
  if (name === "examples") {
    const news = [
      examples[0],
      "Пример анонса  •  15 января в 12:00 — турнир по пляжному волейболу 2 × 2. Сбор участников в 11:30",
      examples[1],
      "Пример результата  •  Кубок по паделу. В финале «Волга» победила «Маяк» со счётом 6:4, 7:5",
      ...examples.slice(2),
    ];
    return ["application/json", JSON.stringify({ images: [], news })];
  }
  if (name !== "playlist") return null;
  const entries = await readdir(dir, { withFileTypes: true }).catch(error => {
    if (error.code !== "ENOENT") throw error;
    return [];
  });
  const names = entries.filter(e => e.isFile() && banner.test(e.name)).map(e => e.name).sort().slice(0, 50);
  const images = await Promise.all(names.map(async file => {
    const stat = await lstat(join(dir, file)).catch(() => null);
    if (!stat?.isFile() || !stat.size || stat.size > limit) return null;
    return "/tv-media/" + file + "?v=" + Math.floor(stat.mtimeMs);
  }));
  const news = entries.some(e => e.isFile() && e.name === "news.txt")
    ? (await read(dir, "news.txt", 65536)).toString("utf8").split(/\r?\n/).map(s => s.trim()).filter(Boolean)
    : null;
  const state = await schedule.load();
  return ["application/json", JSON.stringify(select(state, { images: images.filter(Boolean), news }, examples))];
}
