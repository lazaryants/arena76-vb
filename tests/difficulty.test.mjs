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
