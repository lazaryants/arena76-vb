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
