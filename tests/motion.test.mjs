import test from "node:test";
import assert from "node:assert/strict";
import { pose, hand, stroke } from "../frontend/motion.mjs";
test("Первое касание снизу, второе сверху, третье в прыжке", () => {
  const m = { power: [] },
    f = { receiver: 2 };
  for (const [i, kind] of ["dig", "set", "attack"].entries()) {
    m.touches = i;
    assert.equal(stroke(m, f, true), kind);
    m.touches = (i + 1) % 3;
    assert.equal(stroke(m, f, false), kind);
  }
  m.touches = 1;
  m.power[2] = true;
  assert.equal(stroke(m, f, true), "attack");
  assert.equal(stroke(m, { serve: true }, false), "serve");
});
test("Высота контакта, присед и приземление", () => {
  const dig = pose("dig", 0, 1, 1),
    set = pose("set", 0, 1, 1);
  assert.ok(dig.bend > 0 && Math.abs(dig.arms[0][4] - dig.arms[1][4]) <= 6);
  assert.ok(set.arms.every((a) => a[5] < -93));
  assert.ok(pose("attack", 0, 1, 1, true).jump > pose("attack", 0, 1, 1).jump);
  for (const t of [-0.45, 0.45]) {
    const p = pose("attack", t, 1, 1, true);
    assert.equal(p.jump, 0);
    assert.equal(p.bend, 0);
    assert.equal(p.mix, 0);
  }
});
test("Встреча с мячом зеркальна с обеих сторон сетки", () => {
  for (const kind of ["dig", "set", "attack", "serve"]) {
    const [x, y] = hand(kind, 1, 1, true),
      [rx, ry] = hand(kind, -1, -1, true);
    assert.ok(Math.abs(x + rx) < 0.001);
    assert.equal(y, ry);
  }
});
import { arc, descent } from "../frontend/motion.mjs";
test("Диагональ, приём, короткий удар и передача без крючков и плоских вершин", () => {
  for (const [a, b, time, lift] of [
    [[160, 440], [720, 180], 1.52, 330],
    [[700, 160], [350, 420], 1.72, 325],
    [[370, 195], [360, 242], 1.02, 94],
    [[300, 310], [650, 250], 1.55, 200],
    [[469, 170], [469, 130], 1.8, 480],
  ]) {
    const sample = arc(a, b, time, lift, 86);
    assert.deepEqual(sample(0), a);
    assert.deepEqual(sample(time), b);
    let prev = a,
      dy = -Infinity;
    for (let i = 1; i <= 120; i++) {
      const p = sample((time * i) / 120);
      assert.ok(Math.abs(p[0] - prev[0] - (b[0] - a[0]) / 120) < 1e-8);
      assert.ok(p[1] >= 86 - 1e-8);
      const change = p[1] - prev[1];
      assert.ok(change > dy);
      dy = change;
      prev = p;
    }
  }
});
test("После промаха мяч опускается до песка без отскока", () => {
  for (const speed of [-120, 0, 30, 80, 310]) {
    let y = 200;
    for (let i = 1; i <= 100; i++) {
      const next = descent(200, 270, speed, i / 100);
      assert.ok(next >= y);
      y = next;
    }
    assert.equal(y, 270);
  }
});

import { strideAt, runPose } from "../frontend/motion.mjs";
test("Бег зависит от расстояния и не меняет координаты игрока", () => {
  const states = [];
  for (const fps of [20, 40, 60, 120]) {
    const state = {};
    for (let j = 0; j <= fps; j++) {
      const pos = { x: (j * 5) / fps, y: 3 };
      const gait = strideAt(state, pos, (1000 * j) / fps, 1);
      assert.equal(pos.x, (j * 5) / fps);
      if (j === fps) assert.ok(gait > 0.9);
    }
    states.push(state.phase);
    const phase = state.phase;
    assert.equal(strideAt(state, { x: 5, y: 3 }, 1160, 1), 0);
    assert.equal(state.phase, phase);
    assert.equal(strideAt(state, { x: -4, y: 6 }, 1200, 1), 0);
  }
  assert.ok(Math.max(...states) - Math.min(...states) < 1e-8);
});
test("При смене камеры шаг зеркален, ноги чередуются", () => {
  for (const side of [1, -1]) {
    const state = {};
    strideAt(state, { x: 0, y: 0 }, 0, side);
    strideAt(state, { x: 0.2, y: 0 }, 30, side);
    const a = runPose(state, 1);
    assert.equal(a.runX, side);
    state.phase += Math.PI;
    const b = runPose(state, 1);
    assert.ok(a.lift * b.lift < 0 && a.stride * b.stride < 0);
  }
});

test("Атака сохраняет прежнюю точку контакта и зеркальный замах", () => {
  for (const right of [-1, 1]) {
    for (const strong of [false, true]) {
      const at = (t) => pose("attack", t, right, right, strong);
      const palm = (p) => p.arms[right === 1 ? 1 : 0];
      const guide = (p) => p.arms[right === 1 ? 0 : 1];
      assert.deepEqual(hand("attack", right, right, strong), [
        13 * right,
        strong ? -148 : -139,
      ]);
      assert.ok(at(-0.29).bend > 10 && at(-0.29).jump === 0);
      assert.ok(guide(at(-0.13))[5] < palm(at(-0.13))[5]);
      assert.ok(palm(at(0))[5] < guide(at(0))[5]);
      assert.equal(at(0).jump, strong ? 36 : 25);
      assert.ok(at(0).tuck > 0 && at(0).twist === 0);
      assert.ok(at(0.29).bend > 8 && at(0.29).jump === 0);
      assert.equal(at(0.43).tuck, 0);
      assert.equal(at(0.43).mix, 0);
      assert.ok(
        strong ? palm(at(0.22))[4] * right < 0 : palm(at(0.22))[4] * right > 0,
      );
    }
  }
});
