import { open, readdir, lstat } from "node:fs/promises";
import { constants } from "node:fs";
import { join } from "node:path";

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

export async function media(dir, name) {
  const ext = banner.exec(name)?.[1];
  if (ext) return [types[ext.toLowerCase()], await read(dir, name, limit)];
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
    : ["Спортивный комплекс «Арена76»  •  Пляжный волейбол, падел, кёрлинг и настольный теннис",
       "Соберите свою четвёрку и сыграйте онлайн  •  vb.arena76.top"];
  return ["application/json", JSON.stringify({ images: images.filter(Boolean), news })];
}
