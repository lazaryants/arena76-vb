import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { WebSocket } from "ws";
import { exhibition, newMatch, point, step } from "../backend/match.mjs";
import { profile } from "../backend/bots.mjs";
import { createGameServer } from "../backend/server.mjs";

test("Две равные пары играют без команд человека до конца матча", () => {
  const m = exhibition(false, 1, true);
  for (let i = 0; i < 4; i++) {
    assert.equal(profile(m, i), profile(m, 0));
    assert.ok(!profile(m, i).partner);
  }
  let rallies = 0,
    holds = 0,
    blocks = 0;
  for (let i = 0; i < 120 * 7200 && m.phase !== "over"; i++) {
    const server = m.server;
    step(m, 1 / 120);
    if (m.events.includes("block")) blocks++;
    if (m.events.includes("point")) {
      rallies++;
      if (server % 2 === m.scene.team) holds++;
    }
    m.events.length = 0;
  }
  assert.equal(m.phase, "over");
  assert.ok(m.sets.includes(2));
  assert.ok(rallies >= 42);
  const { teams, ...totals } = m.stats;
  assert.deepEqual(totals, { rallies, holds, blocks });
  const sum = (key) => teams[0][key] + teams[1][key];
  assert.equal(sum("points"), rallies);
  assert.equal(sum("serves"), rallies);
  assert.equal(sum("holds"), holds);
  assert.equal(sum("blocks"), blocks);
  for (const t of teams) {
    assert.ok(t.aces <= t.holds && t.holds <= t.serves);
    assert.ok(t.kills <= t.blocks);
    assert.ok(t.faults <= t.serves - t.holds);
    assert.ok(t.points - t.holds <= rallies - t.serves);
  }
});
test("Статистика пары учитывает подачу до перехода и только решающий блок", () => {
  const m = exhibition(false, 2, true);
  m.server = 2;
  m.flight = { serve: true };
  point(m, 0, "Мяч на песке");
  m.flight = { serve: true };
  point(m, 1, "Аут");
  assert.equal(m.server % 2, 1);
  m.last = 2;
  m.flight = { block: true };
  point(m, 0, "Мяч на песке");
  m.last = 3;
  m.flight = { block: true };
  point(m, 0, "Аут");
  const [a, b] = m.stats.teams;
  assert.deepEqual([a.points, a.serves, a.holds, a.aces, a.faults, a.kills], [3, 3, 2, 1, 1, 1]);
  assert.deepEqual([b.points, b.serves, b.holds, b.aces, b.faults, b.kills], [1, 1, 0, 0, 0, 0]);
});
test("Подача во второй партии у другой пары", () => {
  const m = exhibition(true, 0, false);
  const initial = m.server;
  m.score = [20, 10];
  point(m, 0, "");
  assert.equal(m.server, 1 - initial);
  assert.equal(m.stats.teams[0].points, 1);
  assert.equal(m.stats.teams[initial].serves, 1);
  assert.deepEqual(m.score, [0, 0]);
});
test(
  "Зрители не занимают места, управлять паузой может только ведущий",
  { timeout: 5000 },
  async (t) => {
    const server = createGameServer();
    server.listen(0, "127.0.0.1");
    await once(server, "listening");
    const sockets = [];
    t.after(() => {
      for (const s of sockets) s.terminate();
      server.close();
    });
    function wait(s, check) {
      return new Promise((resolve) => {
        function read(raw) {
          const d = JSON.parse(raw);
          if (check(d)) {
            s.off("message", read);
            resolve(d);
          }
        }
        s.on("message", read);
      });
    }
    async function join(code) {
      const s = new WebSocket(
        "ws://127.0.0.1:" + server.address().port + "/ws",
        { origin: "https://vb.arena76.top" },
      );
      sockets.push(s);
      await once(s, "open");
      s.send(code);
      return wait(s, (d) => d.id || d.error);
    }
    const owner = await join("watch-pro-blocks");
    assert.equal(owner.host, true);
    const guest = await join(owner.id);
    assert.equal(owner.seat, 0);
    assert.equal(guest.seat, 1);
    assert.equal((await join(owner.id)).seat, 0);
    assert.equal((await join(owner.id)).seat, 1);
    assert.equal((await join(owner.id)).error, "full");
    assert.equal(guest.host, false);
    assert.equal(guest.watch, true);
    const [a, b] = sockets;
    b.send(JSON.stringify({ type: "start" }));
    a.send(JSON.stringify({ type: "pause", value: false }));
    a.send("ping");
    await wait(a, (d) => d.pong);
    const waiting = await wait(a, (d) => d.match);
    assert.equal(waiting.match.started, false);
    assert.equal(waiting.match.paused, true);
    assert.equal(waiting.match.scene, null);
    assert.deepEqual(waiting.match.score, [0, 0]);
    a.send(JSON.stringify({ type: "start" }));
    await wait(b, (d) => d.match?.phase === "live");
    a.send(JSON.stringify({ type: "pause", value: true }));
    const { match } = await wait(b, (d) => d.match?.paused);
    b.send(JSON.stringify({ type: "flipView" }));
    const turned = await wait(b, (d) => d.match && d.seat === 0);
    assert.deepEqual(turned.match, match);
    b.send(JSON.stringify({ type: "flipView" }));
    await wait(b, (d) => d.match && d.seat === 1);
    assert.equal((await wait(a, (d) => d.match)).seat, 0);
    assert.equal(match.level, 2);
    assert.equal(match.blocks, true);
    for (const msg of [
      { type: "seat", seat: 2 },
      { type: "pause", value: false },
      { type: "power" },
      { type: "ready" },
    ])
      b.send(JSON.stringify(msg));
    b.send("ping");
    await wait(b, (d) => d.pong);
    const next = await wait(b, (d) => d.match);
    assert.deepEqual(next.match.bots, [true, true, true, true]);
    assert.equal(next.match.paused, true);
    assert.deepEqual(next.match.scene, match.scene);
    a.close();
    const promoted = await wait(b, (d) => d.host);
    assert.equal(promoted.seat, 1);
    assert.equal(promoted.players, 3);
    b.send(JSON.stringify({ type: "pause", value: false }));
    const live = await wait(b, (d) => d.match?.phase === "live");
    assert.ok(live.match.bots.every(Boolean));
    for (const s of sockets.slice(2, 4)) s.close();
    await wait(b, (d) => d.players === 1);
    b.close();
    await once(b, "close");
    assert.equal((await join(owner.id)).error, "missing");
  },
);

test("Матч роботов ждёт 3,5 секунды после очка, сохраняя обычный темп анимации", () => {
  const m = exhibition(false, 1, true);
  const dt = 1 / 120;
  step(m, dt);
  assert.equal(m.scene.type, "toss");
  point(m, 0, "");
  for (let n = 0; n < 300; n++) step(m, dt);
  assert.equal(m.scene, null);
  assert.equal(m.phase, "ready");
  m.paused = true;
  for (let n = 0; n < 600; n++) step(m, dt);
  m.paused = false;
  for (let n = 0; n < 119; n++) step(m, dt);
  assert.equal(m.scene, null);
  step(m, dt);
  step(m, dt);
  assert.equal(m.scene.type, "toss");

  const human = newMatch();
  point(human, 0, "");
  for (let n = 0; n < 270; n++) step(human, dt);
  assert.equal(human.scene, null);
  human.ready[0] = true;
  step(human, dt);
  assert.equal(human.scene.type, "toss");
});
