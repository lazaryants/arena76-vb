import test from "node:test";
import assert from "node:assert/strict";
import { assistAim, netX, blockWidth, outside } from "../frontend/physics.mjs";
for (const seat of [0, 1]) {
  const s = seat ? -1 : 1;
  const players = Array.from({ length: 4 }, () => ({ x: 0, y: 4 }));
  players[1 - seat] = { x: 1.8 * s, y: -0.55 * s };
  const m = { flight: { x: 2 * s, y: 1.4 * s }, blocks: true, players };
  test(
    "Прицел у ленты сохраняет точные удары и допускает явный аут, камера " + s,
    () => {
      for (const p of [
        { x: 4 * s, y: -8 * s },
        { x: 3.8 * s, y: -2 * s },
        { x: 5 * s, y: -3 * s },
        { x: 0, y: -9 * s },
      ]) {
        assert.deepEqual(assistAim(p, m, seat), p);
      }
      const corner = assistAim(
        { x: -4.35 * s, y: -8.4 * s },
        { ...m, blocks: false },
        seat,
      );
      assert.deepEqual(corner, { x: -3.94 * s, y: -7.94 * s });
      assert.ok(!outside(corner));
    },
  );
  test(
    "При небольшом перелёте курсора выбирается открытый участок той же линии, камера " +
      s,
    () => {
      const raw = { x: 4.3 * s, y: -4 * s };
      const aim = assistAim(raw, m, seat);
      assert.equal(aim.x, 3.94 * s);
      assert.ok(!outside(aim));
      const p = players[1 - seat];
      assert.ok(Math.abs(netX(m.flight, aim) - p.x) > blockWidth);
      assert.ok(Math.abs(aim.y - raw.y) <= 1.6);
      assert.equal(assistAim(raw, { ...m, blocks: false }, seat).y, raw.y);
    },
  );
}
