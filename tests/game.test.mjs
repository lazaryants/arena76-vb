import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { WebSocket } from "ws";
import { newMatch, point, step, input, changeSeat } from "../backend/match.mjs";
import { createGameServer } from "../backend/server.mjs";
test("Переход подачи и смена сторон", () => {
  const m = newMatch();
  for (const team of [0, 1, 1, 0, 1, 0, 0]) point(m, team, "");
  assert.equal(m.server, 0);
  assert.equal(m.changes, 1);
  assert.deepEqual(m.score, [4, 3]);
});
test("Баланс в партии и тай-брейке, реванш", () => {
  const m = newMatch();
  m.score = [20, 20];
  point(m, 0, "");
  assert.deepEqual(m.sets, [0, 0]);
  point(m, 0, "");
  assert.deepEqual(m.sets, [1, 0]);
  m.score = [0, 20];
  point(m, 1, "");
  m.score = [14, 14];
  point(m, 1, "");
  assert.equal(m.phase, "ready");
  point(m, 1, "");
  assert.equal(m.phase, "over");
  input(m, 0, { type: "ready" });
  assert.deepEqual(m.sets, [0, 0]);
  assert.equal(m.phase, "ready");
});
test("Подача после подтверждения, три касания и перелёт", (t) => {
  t.mock.method(Math, "random", () => 0.5);
  const m = newMatch();
  changeSeat(m, 1, false);
  input(m, 0, { type: "ready" });
  step(m, 1 / 120);
  assert.equal(m.phase, "ready");
  changeSeat(m, 1, true);
  let seq = [];
  for (let k = 0; k < 800; k++) {
    step(m, 1 / 120);
    if (m.events.length) {
      seq.push([m.last, m.touches]);
      m.events = [];
    }
  }
  assert.deepEqual(seq.slice(0, 4), [
    [0, 0],
    [1, 1],
    [3, 2],
    [1, 0],
  ]);
});
test("Песок и аут сразу завершают розыгрыш", () => {
  for (const x of [3, 4.2]) {
    const m = newMatch();
    input(m, 0, { type: "ready" });
    step(m, 0.01);
    m.ball = { x, y: 6, z: 0.01 };
    m.last = 1;
    m.flight = {
      from: { x, y: 6, z: 2 },
      x,
      y: 6,
      duration: 1,
      t: 1.5,
      receiver: 0,
    };
    step(m, 0.01);
    assert.equal(m.phase, "ready");
    assert.deepEqual(m.score, x > 4 ? [1, 0] : [0, 1]);
  }
});
for (const mode of ["doubles", "coop"])
  test("Комната " + mode, { timeout: 5000 }, async (t) => {
    const server = createGameServer();
    server.listen(0, "127.0.0.1");
    await once(server, "listening");
    const sockets = [];
    t.after(() => {
      sockets.forEach((s) => s.terminate());
      server.close();
    });
    function until(s, check) {
      return new Promise((res) => {
        function listen(raw) {
          const d = JSON.parse(raw);
          if (check(d)) {
            s.off("message", listen);
            res(d);
          }
        }
        s.on("message", listen);
      });
    }
    async function join(key) {
      const s = new WebSocket(
        "ws://127.0.0.1:" + server.address().port + "/ws",
        { origin: "https://vb.arena76.top" },
      );
      sockets.push(s);
      await once(s, "open");
      s.send(key);
      return until(s, (d) => d.id || d.error);
    }
    const { id } = await join(mode);
    const second = await join(id);
    assert.equal(second.seat, mode === "coop" ? 2 : 1);
    const third = await join(id),
      fourth = await join(id);
    assert.equal(new Set([0, second.seat, third.seat, fourth.seat]).size, 4);
    assert.equal((await join(id)).error, "full");
    sockets.slice(0, 4).forEach((s) => s.send('{"type":"ready"}'));
    await until(sockets[0], (d) => d.match?.phase === "live");
    sockets[1].close();
    await until(sockets[0], (d) => d.match?.bots[second.seat]);
    assert.equal((await join(id)).seat, second.seat);
  });
