import test from "node:test";
import assert from "node:assert/strict";
import { newMatch, input, step } from "../backend/match.mjs";
import { flightAt } from "../frontend/physics.mjs";

function pass(i = 0, touches = 2) {
  const m = newMatch(false, 1, true);
  m.bots.fill(false);
  input(m, i, { type: "ready", free: true, manual: true });
  const s = i ? -1 : 1;
  m.phase = "live";
  m.last = i ^ 2;
  m.touches = touches;
  m.players[i] = { x: 0, y: s * 1.4 };
  m.players[i ^ 1] = { x: 0, y: -s * 0.5 };
  m.targets = structuredClone(m.players);
  const f = (m.flight = {
    id: ++m.serial,
    receiver: i,
    from: { x: 2, y: 2.5 * s, z: 1.95 },
    x: 0,
    y: 1.4 * s,
    duration: 1.55,
    t: 1.35,
  });
  m.ball = flightAt(f, f.t);
  return m;
}
const move = { type: "move", x: 0, y: 5 };

test("В ручном режиме зона не останавливает бег, отмена отпускает игрока", () => {
  const m = pass();
  input(m, 0, move);
  step(m, 1 / 120);
  assert.ok(m.players[0].y > 1.4 && !m.flight.lock);
  input(m, 0, { type: "hold", id: 1, strong: true });
  input(m, 0, move);
  assert.deepEqual(m.targets[0], m.players[0]);
  input(m, 0, { type: "cancel", id: 1 });
  assert.ok(!m.flight.lock && !m.power[0]);
  input(m, 0, move);
  assert.equal(m.targets[0].y, 5);
});

for (const i of [0, 1])
  for (const strong of [false, true])
    test(
      "Выбор цели на втором касании, место " + i + ", сила " + strong,
      () => {
        const m = pass(i, 1);
        const aim = { x: 2.8, y: i ? 5 : -5 };
        input(m, i, { type: "hold", id: 1, strong });
        input(m, i, { type: "commit", id: 1, ...aim });
        input(m, i, { type: "aim", id: 1, x: -2, y: 3 });
        input(m, i, { type: "move", x: 0.3, y: 1.4 });
        assert.equal(m.targets[i].x, 0.3);
        for (let n = 0; n < 25; n++) step(m, 1 / 120);
        assert.equal(m.last, i);
        assert.equal(m.flight.strong, strong);
        assert.deepEqual(m.flight.contact.landing, aim);
        if (!strong) assert.equal(m.flight.net, null);
      },
    );

test("Блок освобождает бег даже при удержании и запоздалом отпускании", () => {
  const m = pass();
  input(m, 0, { type: "hold", id: 1, strong: true });
  for (let n = 0; n < 90 && !m.flight.block; n++) step(m, 1 / 120);
  assert.ok(m.flight.block);
  for (const type of ["hold", "aim", "commit"])
    input(m, 0, { type, id: 1, x: 0, y: 5, strong: true });
  input(m, 0, move);
  step(m, 1 / 120);
  assert.ok(!m.flight.lock && !m.power[0] && m.players[0].y > 1.4);
});

test("Без кнопки остаются пас и мягкая атака, приём нельзя зафиксировать", () => {
  for (const touches of [0, 1, 2]) {
    const m = pass(0, touches);
    if (!touches) input(m, 0, { type: "hold", id: 1, strong: true });
    for (let n = 0; n < 25; n++) step(m, 1 / 120);
    assert.equal(m.last, 0);
    assert.equal(m.touches, (touches + 1) % 3);
    assert.ok(!m.flight.strong && !m.power[0]);
  }
});
