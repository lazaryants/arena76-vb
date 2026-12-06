import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { WebSocket } from "ws";
import { newMatch, point, step, input, changeSeat } from "../backend/match.mjs";
import { createGameServer } from "../backend/server.mjs";
function startServe(m) {
  step(m, 1 / 120);
  assert.equal(m.scene.type, "toss");
  for (let n = 0; n < 120 && m.scene; n++) step(m, 1 / 120);
  assert.equal(m.phase, "live");
}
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
    if (m.events.includes("hit")) {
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
    startServe(m);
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
import {
  move,
  flightAt,
  destination,
  guide,
  reach,
} from "../frontend/physics.mjs";
test("Прогноз и сервер используют одну траекторию", () => {
  const m = newMatch();
  input(m, 0, { type: "ready" });
  startServe(m);
  for (let j = 0; j < 100; j++) step(m, 1 / 120);
  assert.deepEqual(m.ball, flightAt(m.flight, m.flight.t));
  const f = m.flight,
    b = flightAt(f, f.duration);
  assert.ok(
    Math.abs(b.x - f.x) < 1e-8 && Math.abs(b.y - f.y) < 1e-8 && b.z === 1.95,
  );
});
test("Зона приёма для обеих сторон и напарника", () => {
  for (let i of [0, 1, 2, 3]) {
    const m = newMatch();
    m.phase = "live";
    m.bots[i] = false;
    m.flight = { x: 0, y: i % 2 ? -4 : 4, receiver: i, t: 0.1, duration: 1 };
    m.players[i] = { x: reach - 0.01, y: m.flight.y };
    assert.ok(guide(m, i).inside);
    m.players[i].x = reach + 0.01;
    assert.equal(guide(m, i).inside, false);
    assert.equal(guide(m, i ^ 2).mine, false);
    assert.equal(guide(m, i ^ 1), null);
    m.flight.x = 4.1;
    assert.equal(guide(m, i).out, true);
    m.flight.t = 1.1;
    assert.equal(guide(m, i), null);
  }
});
test("Перемещение на клиенте и сервере совпадает при разных частотах кадров", () => {
  const m = newMatch();
  input(m, 0, { type: "ready" });
  startServe(m);
  const msg = { type: "move", x: 4, y: 0.5 };
  input(m, 0, msg);
  const p = { ...m.players[0] };
  for (let j = 0; j < 30; j++) move(p, destination(msg, 0), 1 / 60);
  for (let j = 0; j < 60; j++) step(m, 1 / 120);
  assert.ok(Math.hypot(p.x - m.players[0].x, p.y - m.players[0].y) < 1e-8);
  move(p, destination(msg, 0), 2);
  assert.deepEqual(p, { x: 4, y: 0.5 });
});
function incoming(t, easy = false) {
  t.mock.method(Math, "random", () => 0.5);
  const m = newMatch(easy);
  changeSeat(m, 1, false);
  m.ready.fill(true);
  startServe(m);
  input(m, 1, { type: "move", x: 0, y: 4.85 });
  return m;
}
function advance(m, seconds) {
  for (let j = 0; j < Math.round(seconds * 120); j++) step(m, 1 / 120);
}
test("Раннее нажатие переживает приём и передачу", (t) => {
  const m = incoming(t);
  input(m, 1, { type: "power" });
  advance(m, 1.8);
  assert.equal(m.touches, 1);
  assert.ok(m.power[1]);
  input(m, 1, { type: "move", x: 0, y: 1.4 });
  advance(m, 2.64);
  assert.equal(m.last, 1);
  assert.ok(m.flight.strong);
  assert.equal(m.flight.total, 0.94);
  assert.equal(m.power.length, 0);
  assert.ok(m.flight.defense.reaction > 0);
  assert.ok(m.events.includes("spike"));
  advance(m, 0.42);
  assert.ok(m.ball.y > 0);
  assert.equal(m.phase, "live");
});
test("Клик после касания компенсирует сетевую задержку только один раз", (t) => {
  const m = incoming(t);
  advance(m, 1.8);
  input(m, 1, { type: "move", x: 0, y: 1.4 });
  advance(m, 2.64);
  assert.equal(m.touches, 0);
  assert.equal(m.last, 1);
  assert.equal(m.flight.total, 1.76);
  input(m, 1, { type: "power" });
  assert.ok(m.flight.strong);
  const f = m.flight;
  input(m, 1, { type: "power" });
  assert.equal(m.flight, f);
  point(m, 0, "");
  assert.equal(m.power.length, 0);
});
test("Детский режим и удар вторым касанием", (t) => {
  const m = incoming(t, true);
  changeSeat(m, 3, false);
  input(m, 0, { type: "power" });
  assert.equal(m.power[0], undefined);
  advance(m, 1.8);
  input(m, 3, { type: "move", x: 2, y: 2.5 });
  input(m, 3, { type: "power" });
  advance(m, 1.3);
  assert.ok(m.flight.strong);
  assert.equal(m.flight.total, 1.32);
  assert.equal(m.flight.defense, undefined);
  m.phase = "over";
  input(m, 0, { type: "ready" });
  assert.equal(m.easy, true);
});
test("Робот не знает точку приёма мгновенно, в детском режиме бежит сразу", (t) => {
  t.mock.method(Math, "random", () => 0.5);
  for (const easy of [true, false]) {
    const m = newMatch(easy);
    m.ready.fill(true);
    startServe(m);
    const r = m.flight.receiver;
    const before = { ...m.players[r] };
    advance(m, 0.1);
    if (easy) assert.notDeepEqual(m.players[r], before);
    else {
      assert.deepEqual(m.players[r], before);
      assert.notEqual(m.flight.defense.x, m.flight.x);
    }
  }
});
import { attackTarget } from "../frontend/physics.mjs";
for (const s of [1, -1])
  for (const strong of [false, true]) {
    test(
      "Прицел и третий удар совпадают, сторона " + s + " сильный " + strong,
      () => {
        for (const dx of [-0.82, -0.42, 0, 0.42, 0.82]) {
          const m = newMatch(),
            i = s === 1 ? 0 : 1;
          changeSeat(m, i, false);
          m.phase = "live";
          m.touches = 2;
          m.last = i ^ 2;
          const f = (m.flight = {
            from: { x: -s, y: 2.5 * s, z: 1.95 },
            x: s,
            y: 1.4 * s,
            duration: 1.32,
            t: 1.32 - 1 / 120,
            receiver: i,
          });
          m.ball = flightAt(f, f.t);
          const x = s * (1 + dx);
          m.players[i] = { x, y: f.y };
          input(m, i, { type: "move", x, y: 1.4 });
          if (strong) input(m, i, { type: "power" });
          const target = attackTarget(f, x, strong);
          step(m, 1 / 120);
          assert.equal(m.last, i);
          const end = flightAt(m.flight, m.flight.total);
          assert.ok(
            Math.abs(end.x - target.x) < 1e-8 &&
              Math.abs(end.y - target.y) < 1e-8,
          );
          assert.equal(Math.sign(target.x * s - 1), Math.sign(dx));
          assert.ok(Math.abs(m.flight.from.z - (strong ? 2.48 : 1.95)) < 0.001);
          advance(m, 0.48);
          assert.equal(m.phase, "live");
          assert.ok(m.ball.y * s < 0);
        }
      },
    );
  }
for (const i of [0, 1])
  for (const strong of [false, true]) {
    test(
      "Свободный прицел и место падения, игрок " + i + ", сила " + strong,
      () => {
        for (const [x, depth] of [
          [-3.94, 7.94],
          [3.94, 0.65],
          [0, 4.7],
        ]) {
          const s = i ? -1 : 1,
            m = newMatch();
          changeSeat(m, i, false);
          m.phase = "live";
          m.touches = 2;
          m.last = i ^ 2;
          const f = (m.flight = {
            from: { x: -s, y: s * 2.5, z: 1.95 },
            x: s,
            y: 1.4 * s,
            duration: 1.32,
            t: 1.1,
            receiver: i,
          });
          m.ball = flightAt(f, f.t);
          m.players[i] = { x: s, y: f.y };
          input(m, i, { type: "free", enabled: true });
          step(m, 1 / 120);
          assert.ok(f.lock);
          const fixed = { ...m.players[i] };
          input(m, i, { type: "move", x: -3, y: 7 });
          input(m, i, { type: "aim", x, y: -s * depth });
          if (strong) input(m, i, { type: "power" });
          advance(m, 0.24);
          assert.deepEqual(m.players[i], fixed);
          assert.equal(m.last, i);
          const shot = m.flight;
          assert.ok(!shot.lock);
          assert.equal(shot.strong, strong);
          const end = flightAt(shot, shot.total);
          assert.ok(
            Math.abs(end.x - x) < 1e-6 &&
              Math.abs(end.y + s * depth) < 1e-6 &&
              Math.abs(end.z) < 1e-6,
          );
          const crossing = (shot.total * shot.from.y) / (shot.from.y - end.y);
          const height = flightAt(shot, crossing).z;
          assert.ok(strong ? height > 2.43 && height <= 3.16 : height > 3.16);
          input(m, i, { type: "move", x: -3, y: 7 });
          step(m, 1 / 120);
          assert.notDeepEqual(m.players[i], fixed);
        }
      },
    );
  }
test("Свободный прицел не перехватывает подачу и первый приём", (t) => {
  const m = incoming(t);
  input(m, 1, { type: "free", enabled: true });
  input(m, 1, { type: "power" });
  advance(m, 1.45);
  assert.equal(m.flight.lock, undefined);
  advance(m, 0.5);
  assert.equal(m.touches, 1);
  assert.equal(m.flight.lock, undefined);
});
test("Случайная расстановка и обмен флангами через 7/5 очков сохраняют порядок подачи", (t) => {
  const rand = t.mock.method(Math, "random", () => 0.1);
  const m = newMatch();
  assert.equal(m.players[0].x, 2);
  rand.mock.mockImplementation(() => 0.9);
  for (let i = 0; i < 6; i++) point(m, 0, "");
  assert.equal(m.players[0].x, 2);
  point(m, 0, "");
  assert.equal(m.server, 0);
  assert.deepEqual(
    m.players.map((p) => p.x),
    [-2, -2, 2, 2],
  );
  m.score = [20, 1];
  point(m, 0, "");
  assert.equal(m.players[0].x, -2);
  m.score = [0, 20];
  point(m, 1, "");
  for (let i = 0; i < 5; i++) point(m, 0, "");
  assert.equal(m.players[0].x, 2);
  assert.equal(m.players[2].x, -2);
});
for (const s of [-1, 1])
  for (const strong of [false, true]) {
    test(
      "Атака в линию и за линию с реальным начислением очка, камера " +
        s +
        " сила " +
        strong,
      () => {
        for (const [x, y, out] of [
          [4, 5, false],
          [4.2, 5, true],
          [-4.5, 7, true],
          [1, 8, false],
          [1, 8.3, true],
        ]) {
          const m = newMatch(false, 1, true),
            i = s === 1 ? 0 : 1;
          m.bots.fill(false);
          m.phase = "live";
          m.touches = 2;
          m.last = i ^ 2;
          const f = (m.flight = {
            from: { x: 1, y: 2.5 * s, z: 1.95 },
            x: 2 * s,
            y: 1.4 * s,
            duration: 1.32,
            t: 1.31,
            receiver: i,
          });
          m.players[i] = { x: f.x, y: f.y };
          // Keep both defenders out of reception range regardless of the
          // random opening formation. This test follows the shot to the sand.
          for (const j of [1 - i, 3 - i]) m.players[j] = { x: 0, y: -2 * s };
          m.targets = structuredClone(m.players);
          m.ball = flightAt(f, f.t);
          input(m, i, { type: "free", enabled: true });
          step(m, 1 / 120);
          input(m, i, { type: "aim", x, y: -s * y });
          if (strong) input(m, i, { type: "power" });
          step(m, 1 / 120);
          assert.equal(!!m.flight.net, strong);
          assert.equal(guide(m, 1 - i).out, out && strong);
          advance(m, 3);
          assert.equal(m.score[out && strong ? 1 - i : i], 1);
          const expectedX =
            !strong && Math.abs(x) > 4 ? Math.sign(x) * 3.65 : x;
          const expectedY = !strong && y > 8 ? 7.6 : y;
          assert.ok(
            Math.abs(m.scene.ball.x - expectedX) < 1e-7 &&
              Math.abs(m.scene.ball.y + s * expectedY) < 1e-7,
          );
        }
      },
    );
  }

test("После предупреждения об ауте можно поправить заряженный удар до касания", () => {
  const m = newMatch(false, 1, true);
  m.phase = "live";
  m.touches = 2;
  m.last = 2;
  m.players[0] = { x: 1, y: 1.4 };
  m.targets = structuredClone(m.players);
  const f = (m.flight = {
    from: { x: -2, y: 2.5, z: 1.95 },
    x: 1,
    y: 1.4,
    duration: 1.4,
    t: 1.1,
    receiver: 0,
  });
  m.ball = flightAt(f, f.t);
  input(m, 0, { type: "free", enabled: true });
  step(m, 1 / 120);
  input(m, 0, { type: "power" });
  input(m, 0, { type: "aim", x: -5, y: -9 });
  assert.deepEqual(f.lock, { x: -5, y: -9 });
  advance(m, 0.25);
  input(m, 0, { type: "aim", x: 2.8, y: -5 });
  advance(m, 0.06);
  assert.ok(m.flight.strong);
  assert.deepEqual(m.flight.contact.landing, { x: 2.8, y: -5 });
});
