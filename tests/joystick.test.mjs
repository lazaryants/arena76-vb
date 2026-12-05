import test from "node:test";
import assert from "node:assert/strict";
import { stickInput, stickStep } from "../frontend/joystick.mjs";

test("Джойстик различает лёгкое отклонение и полный бег", () => {
  for (const width of [94, 118, 122]) {
    assert.equal(stickInput(1, 1, width).x, 0);
    const slow = stickInput(6, 0, width).x;
    const medium = stickInput(20, 0, width).x;
    assert.ok(slow > 0 && slow < 0.1 && medium > slow && medium < 0.5);
    const diagonal = stickInput(-90, 90, width);
    assert.ok(diagonal.x < 0 && diagonal.y > 0);
    assert.ok(Math.abs(Math.hypot(diagonal.x, diagonal.y) - 1) < 1e-10);
  }
});
test("Одинаковый плавный разгон на 20, 30, 60 и 120 кадрах в секунду", () => {
  for (const fps of [20, 30, 60, 120]) {
    const v = { x: 0, y: 0 },
      direction = stickInput(60, 0, 100);
    let distance = 0;
    for (let i = 0; i < fps; i++) {
      const d = stickStep(v, direction, 1 / fps);
      if (!i) assert.ok(d.x > 0 && d.x < 0.4 / fps);
      distance += d.x;
    }
    assert.ok(Math.abs(distance - 0.937) < 1e-6);
    assert.ok(v.x > 0.999);
  }
});
test("Поворот сглаживается, возврат в центр останавливает сразу", () => {
  const v = { x: 1, y: 0 };
  const opposite = { x: -1, y: 0 };
  const turn = stickStep(v, opposite, 1 / 60);
  assert.ok(turn.x > 0 && turn.x < 1 / 60);
  for (let n = 0; n < 6; n++) stickStep(v, opposite, 1 / 60);
  assert.ok(v.x < 0);
  assert.deepEqual(stickStep(v, stickInput(0, 0, 110), 1 / 60), { x: 0, y: 0 });
  assert.deepEqual(v, { x: 0, y: 0 });
});
