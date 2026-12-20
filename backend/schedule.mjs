import { readFile, writeFile, rename, unlink } from "node:fs/promises";
import { join } from "node:path";
import { randomUUID, timingSafeEqual } from "node:crypto";

const modes = ["arena", "partner", "off"];
const validImage = /^[0-9a-f-]{36}\.webp$/;
const clock = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Moscow" });
export const today = () => clock.format(new Date());
export function active(item, day) {
  return item.enabled && (!item.from || item.from <= day) && (!item.until || item.until >= day);
}
const initial = () => ({ version: 0, text: "arena", banner: "arena", items: [] });
export function select(state, files, defaults, day = today()) {
  const items = state.items.filter(x => active(x, day));
  function pick(kind, legacy, fallback) {
    const get = partner => items.filter(x => x.kind === kind && x.partner === partner)
      .map(x => kind === "banner" ? "/tv-media/spot/" + x.file : x.title);
    const own = get(false);
    if (own.length) return own;
    if (legacy?.length) return legacy;
    if (state[kind] === "partner") {
      const partners = get(true);
      return partners.length ? partners : fallback;
    }
    if (state[kind] === "arena") return fallback;
    return [];
  }
  const images = pick("banner", files.images, null);
  return { images: images ?? [], builtins: images === null,
    news: pick("text", files.news, files.news === null ? defaults : []) };
}

function check(value) {
  if (!value) throw Error("invalid");
}
function date(value) {
  if (value === "") return value;
  check(typeof value === "string" && /^\d{4}-\d\d-\d\d$/.test(value) &&
    new Date(value).toISOString().slice(0,10) === value);
  return value;
}
function picture(data) {
  check(typeof data === "string" && data.startsWith("data:image/webp;base64,"));
  const bytes = Buffer.from(data.split(",")[1], "base64");
  check(bytes.length > 30 && bytes.length < 600000 &&
    bytes.toString("latin1",0,4) === "RIFF" && bytes.toString("latin1",8,12) === "WEBP");
  return bytes;
}

export function schedule(dir, secret, origin) {
  const filename = join(dir, "schedule.json");
  const expected = secret && Buffer.from("Basic " + Buffer.from("arena:" + secret).toString("base64"));
  let busy = false;
  async function load() {
    try { return JSON.parse(await readFile(filename, "utf8")); }
    catch (err) { if (err.code === "ENOENT") return initial(); throw err; }
  }
  async function image(name) {
    if (!validImage.test(name)) return null;
    return ["image/webp", await readFile(join(dir, name))];
  }
  function authorized(req, res) {
    const value = Buffer.from(req.headers.authorization || "");
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("X-Frame-Options", "DENY");
    res.setHeader("Content-Security-Policy", "default-src 'self'; connect-src 'self' https:; img-src 'self' blob: data:; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
    if (!expected) { res.writeHead(404).end(); return false; }
    if (value.length !== expected.length || !timingSafeEqual(value, expected)) {
      res.writeHead(401, { "WWW-Authenticate": 'Basic realm="Arena76 TV"' }).end();
      return false;
    }
    return true;
  }
  async function save(state, body) {
    const old = state.items.find(x => x.id === body.id);
    let bytes, remove;
    if (body.action === "settings") {
      check(modes.includes(body.text) && modes.includes(body.banner));
      state.text = body.text;
      state.banner = body.banner;
    } else if (body.action === "delete") {
      check(old);
      remove = old.file;
      state.items = state.items.filter(x => x !== old);
    } else {
      check(body.action === "save" && (body.id ? old : state.items.length < 100));
      const { kind, enabled, partner, title } = body;
      check(["text","banner"].includes(kind) && (!old || old.kind === kind));
      check(typeof enabled === "boolean" && typeof partner === "boolean");
      check(typeof title === "string" && title.trim() && title.length <= 300);
      const item = { id: old?.id ?? randomUUID(), kind, enabled, partner,
        title: title.trim().replace(/\s+/g," "), from: date(body.from), until: date(body.until) };
      check(!item.from || !item.until || item.from <= item.until);
      if (kind === "banner") {
        if (body.data) {
          bytes = picture(body.data);
          item.file = randomUUID() + ".webp";
          remove = old?.file;
        } else { check(old?.file); item.file = old.file; }
      }
      if (old) Object.assign(old, item);
      else state.items.push(item);
      if (bytes) await writeFile(join(dir,item.file), bytes, { flag: "wx", mode: 0o600 });
    }
    state.version++;
    await writeFile(filename + ".new", JSON.stringify(state), { mode: 0o600 });
    await rename(filename + ".new", filename);
    if (remove) await unlink(join(dir, remove)).catch(() => {});
  }
  async function api(req, res) {
    const reply = state => res.writeHead(200, { "Content-Type": "application/json" })
      .end(JSON.stringify({ ...state, today: today() }));
    if (req.method === "GET") return reply(await load());
    if (req.method !== "POST" || req.headers.origin !== origin ||
        req.headers["content-type"] !== "application/json") return res.writeHead(403).end();
    let size = 0;
    const parts = [];
    for await (const chunk of req) {
      size += chunk.length;
      if (size > 850000) return res.writeHead(413).end();
      parts.push(chunk);
    }
    if (busy) return res.writeHead(409).end();
    busy = true;
    try {
      const body = JSON.parse(Buffer.concat(parts).toString());
      const state = await load();
      if (state.version !== body.version) return res.writeHead(409).end();
      await save(state, body);
      reply(state);
    } catch (error) { res.writeHead(error.code ? 500 : 400).end(); }
    finally { busy = false; }
  }
  return { authorized, api, load, image };
}
