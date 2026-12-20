import { schedule } from "./schedule.mjs";
import { media } from "./media.mjs";
import { createServer } from "node:http";
import { randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { exhibition, newMatch, input, step, changeSeat } from "./match.mjs";
import { WebSocketServer } from "ws";

export function createGameServer(origin = "https://vb.arena76.top", mediaDir = "/opt/arena76-vb-tv", options = {}) {
  const creds = process.env.CREDENTIALS_DIRECTORY;
  const secret = options.secret ?? (creds ? readFileSync(creds + "/ads", "utf8").trim() : "");
  const ads = schedule(options.dir ?? mediaDir + "/schedule", secret, origin);
  const files = new Map();
  for (const name of [
    "index.html",
    "sound.mjs",
    "tv.html",
    "admin.html",
    "admin.js",
    "admin-feed.mjs",
    "training.mjs",
    "admin.css",
    "tv.css",
    "tv.js",
    "promos.mjs",
    "broadcast.mjs",
    "game.js",
    "joystick.mjs",
    "style.css",
    "court.js",
    "projection.mjs",
    "physics.mjs",
    "serve.mjs",
    "motion.mjs",
    "commentary.mjs",
    "screen.mjs",
    "interlude.mjs",
    "kit.mjs",
  ]) {
    const type = name.endsWith(".html")
      ? "text/html"
      : name.endsWith(".css")
        ? "text/css"
        : "text/javascript";
    files.set("/" + name, [
      type,
      readFileSync(new URL("../frontend/" + name, import.meta.url)),
    ]);
  }
  files.set("/sand-waves-v2.webp", [
    "image/webp",
    readFileSync(new URL("../frontend/sand-waves-v2.webp", import.meta.url)),
  ]);
  files.set("/", files.get("/index.html"));
  files.set("/admin", files.get("/admin.html"));
  files.set("/tv", files.get("/tv.html"));
  files.set("/tv/", files.get("/tv.html"));
  files.set("/health", ["application/json", '{"ok":true,"mode":"beach"}']);
  const server = createServer(async (req, res) => {
    const path = req.url.split("?")[0];
    if (path.startsWith("/admin")) {
      if (!ads.authorized(req, res)) return;
      if (path === "/admin/api") return ads.api(req,res).catch(() => res.writeHead(500).end());
      if (path.startsWith("/admin/img/")) {
        const file = await ads.image(path.slice(11)).catch(() => null);
        if (!file) return res.writeHead(404).end();
        return res.writeHead(200, { "Content-Type": file[0], "X-Content-Type-Options": "nosniff" }).end(file[1]);
      }
    }
    if (!["GET", "HEAD"].includes(req.method)) return res.writeHead(404).end();
    const item = path.startsWith("/tv-media/")
      ? await media(mediaDir, path.slice("/tv-media/".length), ads).catch(() => null)
      : files.get(path);
    if (!item)
      return res.writeHead(404).end();
    res
      .writeHead(200, {
        "Content-Type":
          item[0].startsWith("image/") ? item[0] : item[0] + "; charset=utf-8",
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      })
      .end(item[1]);
  });
  const wss = new WebSocketServer({ noServer: true, maxPayload: 512 });
  const rooms = new Map();
  function isHost(room, peer) {
    return room.watch && room.values().next().value === peer;
  }
  function notify(room) {
    for (const peer of room) {
      if (peer.readyState !== 1) continue;
      const info = {
        id: room.id,
        players: room.size,
        watch: room.watch,
        host: isHost(room, peer),
      };
      Object.assign(info, { doubles: true, seat: peer.seat });
      peer.send(JSON.stringify(info));
    }
  }
  function startRoom(room) {
    const create = room.watch ? exhibition : newMatch;
    room.match = create(room.easy, room.level, room.blocks);
    room.match.single = room.single;
    // Only newly created spectator rooms wait. Rematches are explicitly requested.
    if (room.watch) room.match.paused = true;
    const peers = [...room];
    let last = performance.now(),
      carry = 0;
    peers.forEach((peer, seat) => {
      peer.seat = seat;
    });
    room.timer = setInterval(() => {
      const match = room.match;
      const now = performance.now();
      carry += Math.min(0.1, (now - last) / 1000);
      last = now;
      while (carry >= 1 / 120) {
        step(match, 1 / 120);
        carry -= 1 / 120;
      }
      if (
        !room.watch &&
        match.phase !== "live" &&
        match.scene?.type !== "toss"
      ) {
        for (const peer of room) {
          if (match.bots[peer.seat]) changeSeat(match, peer.seat, false);
        }
      }
      room.forEach((peer) => {
        const seat = peer.seat;
        if (peer.readyState !== 1) return;
        if (peer.bufferedAmount > 128 * 1024) return peer.terminate();
        peer.send(JSON.stringify({ seat, match }));
      });
      match.events.length = 0;
    }, 1000 / 40);
  }
  server.on("upgrade", (req, socket, head) => {
    if (
      req.url !== "/ws" ||
      req.headers.origin !== origin ||
      wss.clients.size >= 128
    )
      return socket.end("HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n");
    wss.handleUpgrade(req, socket, head, (ws) => {
      let id,
        count = 0,
        since = Date.now();
      const send = (data) => ws.send(JSON.stringify(data));

      ws.on("error", () => ws.terminate());
      ws.on("message", (data, binary) => {
        if (Date.now() - since > 1000) {
          since = Date.now();
          count = 0;
        }
        if (binary || ++count > 100) return ws.close(1008);
        const message = data.toString();
        if (message === "ping") return send({ pong: true });
        if (id) {
          const room = rooms.get(id);
          const match = room?.match;
          if (!match) return;
          let msg;
          try {
            msg = JSON.parse(message);
          } catch {
            return;
          }
          // In watch rooms seat only selects a camera, never a player.
          if (match.watch) {
            if (msg?.type === "flipView") {
              ws.seat ^= 1;
              return;
            }
            if (!isHost(room, ws)) return;
            if (msg?.type === "start" && !match.started) match.paused = false;
            if (
              msg?.type === "pause" &&
              match.started &&
              match.phase !== "over" &&
              typeof msg.value === "boolean"
            )
              match.paused = msg.value;
            if (
              msg?.type === "rematch" &&
              match.phase === "over" &&
              !match.scene
            ) {
              room.match = exhibition(match.easy, match.level, match.blocks);
              room.match.girls = match.girls;
              room.match.single = room.single;
            }
            if (
              msg?.type === "kit" &&
              (match.paused || match.stats.rallies === 0) &&
              Number.isInteger(msg.seat) &&
              msg.seat >= 0 &&
              msg.seat < 4 &&
              typeof msg.girl === "boolean"
            )
              match.girls[msg.seat] = msg.girl;
            return;
          }
          if (msg?.type === "seat") {
            const seat = msg.seat;
            if (
              match.phase === "ready" &&
              !match.started &&
              Number.isInteger(seat) &&
              seat >= 0 &&
              seat < 4 &&
              match.bots[seat] &&
              ![...rooms.get(id)].some((peer) => peer.seat === seat)
            ) {
              [match.girls[ws.seat], match.girls[seat]] = [
                match.girls[seat],
                match.girls[ws.seat],
              ];
              changeSeat(match, ws.seat, true);
              ws.seat = seat;
              changeSeat(match, seat, false);
              notify(room);
            }
            return;
          }
          input(match, ws.seat, msg);
          return;
        }
        const create =
          /^(doubles|coop|watch)(?:-(easy|advanced|pro))?(-blocks)?(?:-one(11|15|21))?$/.exec(
            message,
          );
        if (create) {
          id = randomBytes(12).toString("hex");
          const room = new Set([ws]);
          room.id = id;
          room.watch = create[1] === "watch";
          room.coop = message.startsWith("coop");
          room.easy = create[2] === "easy";
          room.level =
            create[2] === "pro" ? 2 : create[2] === "advanced" ? 1 : 0;
          room.blocks = !!create[3];
          room.single = Number(create[4] || 0);

          rooms.set(id, room);
          startRoom(room);
        } else {
          const room = rooms.get(message);
          if (!room || room.size >= 4)
            return send({ error: room ? "full" : "missing" });
          id = message;
          if (room.watch) {
            const nearA = [...room].filter((peer) => peer.seat === 0).length;
            ws.seat = nearA > room.size - nearA ? 1 : 0;
          } else {
            const free = [0, 1, 2, 3].filter(
              (i) => ![...room].some((peer) => peer.seat === i),
            );
            const size = (team) =>
              [...room].filter((peer) => peer.seat % 2 === team).length;
            ws.seat =
              (room.coop && room.size === 1
                ? free.find((i) => i % 2 === [...room][0].seat % 2)
                : undefined) ??
              free.find((i) => size(i % 2) < size(1 - (i % 2))) ??
              free[0];
            if (
              room.match.phase !== "live" &&
              room.match.scene?.type !== "toss"
            )
              changeSeat(room.match, ws.seat, false);
          }
          room.add(ws);
        }
        notify(rooms.get(id));
      });
      ws.on("close", () => {
        const room = rooms.get(id);
        if (!room) return;
        room.delete(ws);
        if (room.size) {
          if (!room.watch) changeSeat(room.match, ws.seat, true);
        } else {
          clearInterval(room.timer);
          room.match = null;
        }
        if (!room.size) rooms.delete(id);
        else notify(room);
      });
    });
  });
  return server;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  createGameServer(process.env.ORIGIN || "http://127.0.0.1:8020").listen(
    8020,
    "127.0.0.1",
  );
