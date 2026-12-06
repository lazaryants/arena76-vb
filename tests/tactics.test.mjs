import test from "node:test";
import assert from "node:assert/strict";
import { newMatch, step, input } from "../backend/match.mjs";
import { blocker, flightAt, attacking } from "../frontend/physics.mjs";
import { stroke } from "../frontend/motion.mjs";
import { quickAttack } from "../backend/bots.mjs";

function first(i, blocks = true, touches = 0) {
  const m = newMatch(false, 1, blocks);
  const s = i % 2 ? -1 : 1;
  m.phase = "live";
  m.touches = touches;
  m.last = touches ? i : i ^ 1;
  m.players[i] = { x: 0, y: s * (touches ? 1.4 : 2.5) };
  m.players[i ^ 2] = { x: 2, y: s * 2.5 };
  m.players[i ^ 1] = { x: 0, y: -s * 4.6 };
  m.players[i ^ 3] = { x: 2, y: -s * 4.6 };
  m.targets = structuredClone(m.players);
  m.flight = {
    from: { x: 2, y: touches ? s * 4 : -s * 1.4, z: 1.95 },
    x: 2,
    y: s * 2.5,
    duration: 1.32,
    t: 1.319,
    receiver: i ^ 2,
  };
  m.ball = flightAt(m.flight, m.flight.t);
  return m;
}
function play(m) {
  const f = m.flight;
  for (let n = 0; n < 210 && m.flight === f; n++) step(m, 1 / 120);
  assert.notEqual(m.flight, f);
}
for (const i of [1, 3])
  test("Робот атакует открытый угол вторым касанием, место " + i, (t) => {
    t.mock.method(Math, "random", () => 0.1);
    const m = first(i, false);
    play(m);
    assert.ok(m.flight.quick);
    assert.equal(stroke(m, m.flight, true), "attack");
    play(m);
    assert.equal(m.touches, 0);
    assert.equal(m.last, i);
    assert.equal(m.flight.contact.landing.x, -3.35);
    assert.ok(m.flight.y > 0);
  });
test("В детском режиме, при закрытых углах и заряженном напарнике остаётся пас", (t) => {
  t.mock.method(Math, "random", () => 0.01);
  const m = first(1);
  m.easy = true;
  play(m);
  assert.ok(!m.flight.quick);
  m.easy = false;
  m.players[0] = { x: -3, y: 6 };
  m.players[2] = { x: 3, y: 6 };
  assert.equal(quickAttack(m, 1, m.flight), null);
  const a = first(2);
  a.power[0] = true;
  play(a);
  assert.ok(!a.flight.quick);
  play(a);
  assert.equal(a.touches, 2);
  assert.ok(a.power[0]);
});
for (const touches of [0, 1])
  for (const style of ["lob", "line", "direct"])
    test("Атака " + (touches + 2) + "-м касанием, " + style, (t) => {
      t.mock.method(Math, "random", () => 0.5);
      const m = first(0, true, touches);
      m.free[0] = true;
      play(m);
      if (!touches) assert.equal(m.flight.front, undefined);
      input(m, 0, { type: "power" });
      assert.equal(m.flight.front, 1);
      step(m, 1 / 120);
      assert.ok(m.flight.lock);
      input(m, 0, { type: "aim", x: style === "line" ? 3.7 : 0, y: -4 });
      if (style === "lob") input(m, 0, { type: "lob" });
      assert.ok(attacking(m, m.flight));
      play(m);
      assert.ok(Math.abs(m.players[1].y) <= 1.05);
      assert.equal(m.flight.strong, style !== "lob");
      if (style === "lob") assert.equal(m.flight.net, null);
      if (style === "line") assert.ok(m.flight.net);
      assert.equal(blocker(m, m.flight), style === "direct" ? 1 : -1);
    });
test("Без блока и на обычном пасе робот не выходит к сетке", (t) => {
  t.mock.method(Math, "random", () => 0.1);
  for (const blocks of [false, true]) {
    const m = first(0, blocks);
    play(m);
    if (!blocks) input(m, 0, { type: "power" });
    assert.equal(m.flight.front, undefined);
    assert.equal(m.flight.net, blocks ? null : undefined);
  }
});
