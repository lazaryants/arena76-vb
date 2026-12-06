import test from "node:test";
import assert from "node:assert/strict";
import {
  serveAim,
  serveFlight,
  scatter,
  servePower,
} from "../frontend/serve.mjs";
import { flightAt, outside, guide, crossing } from "../frontend/physics.mjs";
import { newMatch, input, step, changeSeat, point } from "../backend/match.mjs";

test("Сила растёт после короткого клика, затем достигает предела", () => {
  assert.deepEqual(
    [0, 170, 200, 600, 1000, 3000].map(servePower),
    [0, 0, 0, 0.5, 1, 1],
  );
  assert.ok(
    serveAim({ x: 0, y: 5 }, 0, 0, false).radius <
      serveAim({ x: 0, y: 5 }, 0, 1, false).radius,
  );
});
test("Сервер выбирает точку внутри диска, линия и угол дают разный риск", (t) => {
  let state = 31;
  t.mock.method(
    Math,
    "random",
    () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296,
  );
  for (const [x, y, risk] of [
    [0, 5, 0],
    [4, 5, 0.5],
    [4, 8, 0.75],
  ]) {
    const aim = serveAim({ x, y }, 0, 1, false);
    let misses = 0;
    for (let i = 0; i < 10000; i++) {
      const b = scatter(aim);
      assert.ok(Math.hypot(b.x - aim.x, b.y - aim.y) <= aim.radius + 1e-9);
      if (outside(b)) misses++;
      assert.ok(!outside(scatter(serveAim({ x, y }, 1, 1, true))));
    }
    assert.ok(Math.abs(misses / 10000 - risk) < 0.02);
  }
});
test("Перелёт через сетку и падение ровно в выбранную сервером точку", () => {
  for (const s of [-1, 1])
    for (const power of [0, 0.5, 1])
      for (const depth of [1.35, 3, 6, 8, 9.9]) {
        const target = { x: 3.99, y: -s * depth };
        const f = serveFlight({ x: -2, y: s * 8.45, z: 2.55 }, target, power);
        assert.ok(f.y * s < 0 && f.duration < f.total);
        assert.equal(crossing(f), null);
        assert.ok(flightAt(f, (f.total * 8.45) / (8.45 + depth)).z > 2.43);
        const end = flightAt(f, f.total);
        assert.ok(Math.hypot(target.x - end.x, target.y - end.y, end.z) < 1e-8);
      }
});
test("До подброса замысел скрыт, чужая и повторная команды его не меняют", (t) => {
  t.mock.method(Math, "random", () => 0);
  const m = newMatch();
  changeSeat(m, 1, false);
  const serve = { x: 3.12345, y: -6, power: 1 };
  input(m, 0, { type: "ready", serve: { ...serve, x: NaN } });
  assert.ok(!m.ready[0]);
  input(m, 0, { type: "ready", serve });
  input(m, 0, { type: "ready", serve: { x: 0, y: -3, power: 0 } });
  step(m, 0.01);
  assert.equal(m.scene, null);
  assert.ok(!JSON.stringify(m).includes("3.12345"));
  input(m, 1, { type: "ready", serve: { x: 2, y: 5, power: 0 } });
  step(m, 0.01);
  assert.ok(!JSON.stringify(m).includes("3.12345"));
  step(m, 0.9);
  assert.equal(m.flight.servePower, 1);
  assert.equal(m.flight.contact.landing.x, serve.x);
});
test("Подача за линию проходит мимо зоны приёма и даёт очко принимающим", (t) => {
  let draws = [0, 0.81];
  const m = newMatch();
  t.mock.method(Math, "random", () => draws.shift() ?? 0.5);
  input(m, 0, { type: "ready", serve: { x: 3.9, y: 6, power: 0 } });
  step(m, 0.01);
  step(m, 0.9);
  const f = m.flight;
  assert.ok(guide(m, f.receiver).out);
  m.players[f.receiver] = { x: f.x, y: f.y };
  for (let n = 0; n < 280 && m.phase === "live"; n++) step(m, 1 / 120);
  assert.deepEqual(m.score, [0, 1]);
  assert.ok(m.note.startsWith("Аут"));
  assert.ok(Math.abs(m.scene.ball.x - 4.485) < 1e-8);
});

test("Автоподача ждёт остальных и меняет направление и глубину", (t) => {
  const m = newMatch();
  changeSeat(m, 1, false);
  const shots = [];
  for (const roll of [0.1, 0.9]) {
    const game = structuredClone(m);
    const random = t.mock.method(Math, "random", () => roll);
    input(game, 0, { type: "ready", auto: true });
    step(game, 0.1);
    assert.equal(game.scene, null);
    input(game, 1, { type: "ready" });
    step(game, 0.01);
    step(game, 0.9);
    random.mock.restore();
    assert.equal(game.flight.servePower, 0);
    const p = game.flight.contact.landing;
    assert.ok(!outside(p));
    shots.push(p);
  }
  assert.ok(shots[0].x < 0 && shots[1].x > 0 && shots[0].y > shots[1].y);
});

test("Расстановка роботов меняется между розыгрышами и сохраняется до подачи", (t) => {
  let seed = 315;
  t.mock.method(
    Math,
    "random",
    () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296,
  );
  const m = newMatch();
  const old = structuredClone(m.players);
  for (let n = 0; n < 100; n++) {
    point(m, 0, "Песок");
    m.score = [0, 0];
    step(m, 2.3);
    for (const i of [1, 2, 3]) {
      const p = m.players[i];
      assert.ok(Math.abs(Math.abs(p.x) - 2) <= 0.85);
      assert.ok(Math.abs(Math.abs(p.y) - 5) <= 1.05);
      assert.equal(Math.sign(p.y), i % 2 ? -1 : 1);
      assert.ok(m.players[i ^ 2].x * p.x < 0);
      assert.deepEqual(p, m.targets[i]);
    }
    assert.deepEqual(m.players[0], old[0]);
  }
  assert.notEqual(m.players[1].x, old[1].x);
  assert.notEqual(m.players[1].y, old[1].y);
  const waiting = structuredClone(m.players);
  step(m, 10);
  input(m, 0, { type: "ready", serve: { x: 2, y: -7, power: 1 } });
  step(m, 0.01);
  step(m, 0.9);
  assert.deepEqual(m.players, waiting);
});

test("Смена места перед подачей возвращает человека на стандартную позицию", () => {
  const m = newMatch();
  changeSeat(m, 1, false);
  changeSeat(m, 0, true);
  assert.equal(Math.abs(m.players[1].x), 2);
  assert.equal(m.players[1].y, -5);
  assert.equal(m.players[0].y, 8.45);
  assert.equal(m.players[0].x, m.ball.x);
  assert.deepEqual(m.players, m.targets);
  m.phase = "over";
  input(m, 1, { type: "ready", rematch: true });
  assert.equal(Math.abs(m.players[1].x), 2);
  assert.equal(m.players[1].y, -5);
});
