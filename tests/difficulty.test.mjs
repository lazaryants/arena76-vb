import test from "node:test";
import assert from "node:assert/strict";
import { newMatch, changeSeat, input, step } from "../backend/match.mjs";
import { profile } from "../backend/bots.mjs";
import { crossing, flightAt, blocker } from "../frontend/physics.mjs";
test("Повышение сложности в одиночной игре усиливает только соперников", () => {
  const a = newMatch(),
    b = newMatch(false, 1),
    c = newMatch(false, 2, true);
  assert.equal(profile(a, 2), profile(c, 2));
  for (const i of [1, 3]) {
    assert.ok(
      profile(a, i).speed < profile(b, i).speed &&
        profile(b, i).speed < profile(c, i).speed,
    );
    assert.ok(
      profile(a, i).delay > profile(b, i).delay &&
        profile(b, i).delay > profile(c, i).delay,
    );
  }
  changeSeat(c, 1, false);
  assert.equal(profile(c, 2), profile(c, 3));
  c.phase = "over";
  input(c, 0, { type: "ready" });
  assert.equal(c.level, 2);
  assert.equal(c.blocks, true);
});
function match(x = 0, s = 1) {
  const m = newMatch(false, 0, true);
  m.phase = "live";
  m.bots.fill(false);
  const f = (m.flight = {
    from: { x: 0, y: -s * 1.4, z: 1.95 },
    x: 0,
    y: s * 4,
    duration: 1,
    endZ: 0.72,
    t: 0,
    receiver: s === 1 ? 0 : 1,
  });
  m.last = s === 1 ? 1 : 0;
  f.net = crossing(f);
  f.t = f.net.time - 0.003;
  m.ball = flightAt(f, f.t);
  m.players[f.receiver] = { x, y: 0.5 * s };
  m.targets = structuredClone(m.players);
  return m;
}
for (const s of [1, -1]) {
  test(
    "Прямой блок возвращает мяч без автоматического очка, сторона " + s,
    () => {
      const m = match(0, s);
      step(m, 1 / 120);
      assert.ok(m.flight.block);
      assert.equal(m.touches, 0);
      assert.ok(m.flight.y * s < 0);
      assert.equal(m.flight.net, null);
      assert.deepEqual(m.score, [0, 0]);
      assert.deepEqual(m.events, ["block"]);
    },
  );
  test(
    "После касания края блока тот же игрок может сыграть второй мяч, сторона " +
      s,
    (t) => {
      t.mock.method(Math, "random", () => 0.5);
      const m = match(0.61, s);
      step(m, 1 / 120);
      assert.equal(m.touches, 1);
      const i = m.last;
      assert.equal(m.flight.receiver, i);
      input(m, i, { type: "move", x: m.flight.x, y: m.flight.y });
      for (let n = 0; n < 125; n++) step(m, 1 / 120);
      assert.equal(m.touches, 2);
      assert.equal(m.last, i);
      assert.equal(m.flight.receiver, i ^ 2);
    },
  );
}
test("Нет блока при подаче, высокой дуге, выключенной опции и вне зоны", () => {
  const m = match(),
    f = m.flight;
  assert.equal(crossing({ ...f, serve: true }), null);
  assert.equal(crossing({ ...f, duration: 1.7 }), null);
  assert.equal(crossing({ ...f, y: -2 }), null);
  m.blocks = false;
  assert.equal(blocker(m, f), -1);
  m.blocks = true;
  m.players[0].y = 1.1;
  assert.equal(blocker(m, f), -1);
  const n = match(0.9);
  step(n, 1 / 120);
  assert.equal(n.flight.block, undefined);
});

// Play through an actual third touch, including the robot's trajectory choice.
function botShot(level, blocks = true) {
  const m = newMatch(false, level, blocks);
  m.phase = "live";
  m.touches = 2;
  m.last = 3;
  m.players[0] = { x: -1.7, y: 0.5 };
  m.players[1] = { x: -2, y: -1.4 };
  m.players[2] = { x: 1.9, y: 2 };
  m.targets = structuredClone(m.players);
  m.flight = {
    from: { x: 2, y: -2.5, z: 1.95 },
    x: -2,
    y: -1.4,
    duration: 1.32,
    t: 1.319,
    receiver: 1,
  };
  m.ball = flightAt(m.flight, m.flight.t);
  step(m, 1 / 120);
  return m;
}
test("Любитель чередует высокую дугу с обычным ударом под блок", (t) => {
  t.mock.method(Math, "random", () => 0.3);
  const m = botShot(0);
  assert.equal(blocker(m, m.flight), 0);
  for (let k = 0; k < 100 && !m.flight.block; k++) step(m, 1 / 120);
  assert.equal(m.last, 0);
  assert.ok(m.flight.block);
  assert.equal(botShot(0, false).flight.total, 1.76);
});
test("При высокой атаке страхует задний игрок, даже если он дальше от цели", (t) => {
  const rolls = [0.5, 0.5, 0.23, 0.25, 0.8, 0.5, 0.8];
  t.mock.method(Math, "random", () => rolls.shift() ?? 0.5);
  const m = botShot(0);
  assert.equal(m.flight.net, null);
  assert.equal(m.flight.receiver, 2);
  assert.ok(m.flight.defense);
});
test("У сетки напарник не дублирует блок человека", () => {
  const m = botShot(1);
  m.touches = 2;
  m.flight = {
    from: { x: 2, y: -2.5, z: 1.95 },
    x: -2,
    y: -1.4,
    duration: 1.32,
    t: 0,
    receiver: 1,
    front: 2,
    cover: -1.7,
  };
  m.ball = { ...m.flight.from };
  step(m, 0.01);
  assert.ok(m.players[2].y > 2);
});
test("Напарник на Опытном целится диагонально в песок, а не в точку приёма", (t) => {
  const m = newMatch(false, 1, true);
  const rolls = [0.02, 0.95, 0.5, 0.1, 0.8];
  t.mock.method(Math, "random", () => rolls.shift() ?? 0.5);
  m.phase = "live";
  m.touches = 2;
  m.last = 0;
  m.players[2] = { x: 2.4, y: 1.4 };
  m.targets = structuredClone(m.players);
  const f = (m.flight = {
    from: { x: -2, y: 2.5, z: 1.95 },
    x: 2.4,
    y: 1.4,
    duration: 1.32,
    t: 1.319,
    receiver: 2,
  });
  m.ball = flightAt(f, f.t);
  step(m, 1 / 120);
  const shot = m.flight;
  const end = flightAt(shot, shot.total);
  assert.ok(
    Math.abs(end.x + 3.6) < 1e-8 &&
      Math.abs(end.y + 7.3375) < 1e-8 &&
      Math.abs(end.z) < 1e-8,
  );
  assert.ok(shot.x > end.x);
});

test("После атаки и встречного блока свободный прицел сразу отпускает игрока", (t) => {
  t.mock.method(Math, "random", () => 0.5);
  const m = newMatch(false, 1, true);
  m.bots.fill(false);
  m.phase = "live";
  m.last = 2;
  m.touches = 2;
  m.free[0] = true;
  m.players = [
    { x: 0, y: 1.4 },
    { x: 0, y: -0.5 },
    { x: -3, y: 6 },
    { x: 3, y: -6 },
  ];
  m.targets = structuredClone(m.players);
  m.flight = {
    from: { x: -1, y: 2.5, z: 1.95 },
    x: 0,
    y: 1.4,
    duration: 1.55,
    t: 1.54,
    receiver: 0,
  };
  m.ball = flightAt(m.flight, m.flight.t);
  step(m, 1 / 120);
  assert.ok(m.flight.lock);
  input(m, 0, { type: "power" });
  step(m, 1 / 120);
  assert.equal(m.last, 0);
  assert.ok(!m.flight.lock);
  input(m, 0, { type: "move", x: 1.5, y: 1.4 });
  step(m, 1 / 120);
  assert.ok(Math.abs(m.players[0].x - 8.5 / 120) < 1e-8);
  for (let n = 0; n < 45 && !m.flight.block; n++) step(m, 1 / 120);
  assert.ok(m.flight.block);
  assert.equal(m.flight.receiver, 0);
  for (let n = 0; n < 36; n++) step(m, 1 / 120);
  input(m, 0, { type: "move", x: m.flight.x, y: m.flight.y });
  const before = { ...m.players[0] };
  step(m, 1 / 120);
  assert.ok(
    Math.abs(
      Math.hypot(m.players[0].x - before.x, m.players[0].y - before.y) -
        8.5 / 120,
    ) < 1e-8,
  );
  for (let n = 0; n < 55 && m.flight.block; n++) step(m, 1 / 120);
  assert.equal(m.last, 0);
  assert.equal(m.touches, 1);
});
