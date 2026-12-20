import test from "node:test";
import assert from "node:assert/strict";
import { projection } from "../frontend/projection.mjs";

const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-8, a + " ≠ " + b);

test("Портретный ракурс сохраняет размеры и положение площадки", () => {
  const { unit, X, Y, scale } = projection(600, 795);
  close(unit, 600 / 12.7);
  for (const y of [-8, 0, 8]) {
    close(Y(y), 795 * (0.51 + 0.036 * y + 0.001 * y * y));
    close(scale(y), unit * (1 + 0.038 * y));
    close(X(4, y), 300 + 4 * scale(y));
  }
});

test("Дальние углы видны над сеткой, ближняя линия остаётся на месте", () => {
  for (const [w, h] of [[1197, 994], [1440, 900], [1920, 1080], [900, 900]]) {
    const { unit, Y } = projection(w, h);
    assert.ok(Y(0) - 2.43 * unit - Y(-8) >= 0.07799 * h);
    close(Y(8), 0.862 * h);
  }
});

test("Курсор возвращает исходную точку на обеих половинах поля", () => {
  for (const w of [600, 760, 960, 1200, 1800]) {
    const { X, Y, depth, lateral } = projection(w, 1000);
    for (let y = -9; y <= 9; y += 0.25) {
      const d = depth(Y(y));
      close(d, y);
      for (const x of [-4, -1, 0, 2, 4]) close(lateral(X(x, y), d), x);
    }
  }
});
