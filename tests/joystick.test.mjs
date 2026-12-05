import test from "node:test";
import assert from "node:assert/strict";
import {
  isPadTap,
  slideTarget,
  stickInput,
  stickStep,
  stickRadius,
} from "../frontend/joystick.mjs";

test("Джойстик различает лёгкое отклонение и полный бег", () => {
  for (const width of [94, 118, 122]) {
    assert.equal(stickInput(1, 1, width).x, 0);
    const slow = stickInput(6, 0, width).x;
    const medium = stickInput(20, 0, width).x;
    assert.ok(slow > 0 && slow < 0.1 && medium > slow && medium < 0.7);
    const edge = stickRadius(width);
    assert.ok(Math.abs(stickInput(edge, 0, width).x - 1) < 1e-9);
    assert.ok(Math.abs(stickInput(0, -edge, width).y + 1) < 1e-9);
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
      if (!i) assert.ok(d.x > 0 && d.x < 0.6 / fps);
      distance += d.x;
    }
    assert.ok(Math.abs(distance - 0.976) < 1e-6);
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
for (const seat of [0, 1]) {
  const s = seat === 0 ? 1 : -1;
  test(
    "Тачпад сдвигает цель бега и прицел относительно камеры, место " + seat,
    () => {
      const start = { x: 0, y: 5 * s };
      const goal = slideTarget(start, 28, -24, seat, false);
      assert.deepEqual(goal, { x: 2 * s, y: 3 * s });
      assert.deepEqual(slideTarget(goal, 0, 0, seat, false), goal);
      assert.deepEqual(slideTarget(goal, -28, 24, seat, false), start);
      assert.deepEqual(slideTarget({ x: 0, y: -4 * s }, 14, -12, seat, true), {
        x: s,
        y: -5 * s,
      });
    },
  );
  test(
    "Тачпад ограничивает движение у сетки и позволяет сразу отойти, место " +
      seat,
    () => {
      const net = slideTarget({ x: 0, y: 3 * s }, 0, -400, seat, false);
      assert.equal(net.y, 0.35 * s);
      assert.equal(slideTarget(net, 0, 12, seat, false).y, 1.35 * s);
      assert.deepEqual(slideTarget({ x: 0, y: -4 * s }, 800, 400, seat, true), {
        x: 3.94 * s,
        y: -0.65 * s,
      });
    },
  );
}

test("Короткое касание отличается от свайпа и удержания", () => {
  const start = { timeStamp: 100, clientX: 20, clientY: 40 };
  assert.ok(isPadTap(start, { ...start, timeStamp: 220, clientX: 22 }));
  assert.equal(isPadTap(start, { ...start, timeStamp: 400 }), false);
  assert.equal(isPadTap(start, { ...start, clientY: 45 }), false);
  assert.equal(isPadTap(null, start), false);
});
