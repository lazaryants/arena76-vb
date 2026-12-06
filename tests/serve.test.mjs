import test from "node:test";
import assert from "node:assert/strict";
import {
  serveAim,
  serveFlight,
  scatter,
  servePower,
} from "../frontend/serve.mjs";
import { flightAt, outside, guide, crossing } from "../frontend/physics.mjs";
import { newMatch, input, step, changeSeat } from "../backend/match.mjs";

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
