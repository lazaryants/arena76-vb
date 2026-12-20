import test from "node:test";
import assert from "node:assert/strict";
import { newMatch, point, input } from "../backend/match.mjs";
import { announcePoint } from "../frontend/commentary.mjs";

for (const single of [11, 15, 21]) {
  test("Одна партия до " + single + " с балансом и реваншем", () => {
    const m = newMatch();
    m.single = single;
    m.score = [single === 21 ? 6 : 4, 0];
    point(m, 0, "");
    assert.equal(m.changes, 1);
    assert.match(announcePoint(m, "full"), /Смена сторон/);
    m.score = [single - 1, single - 1];
    point(m, 1, "");
    assert.equal(m.phase, "ready");
    point(m, 1, "");
    assert.equal(m.phase, "over");
    assert.match(announcePoint(m, "full"), /Победили красные/);
    assert.deepEqual(m.sets, [0, 1]);
    m.scene = null;
    input(m, 0, { type: "ready", rematch: true });
    assert.equal(m.single, single);
    assert.deepEqual(m.score, [0, 0]);
    assert.equal(m.phase, "ready");
  });
}
test("Диктор сохраняет итог партии после обнуления табло", () => {
  const m = newMatch();
  m.score = [20, 19];
  point(m, 0, "");
  assert.deepEqual(m.score, [0, 0]);
  assert.equal(announcePoint(m, "score"), "21, 19");
  assert.match(announcePoint(m, "full"), /Партию выиграли синие/);
  assert.equal(announcePoint(m, "off"), "");
});
test("Диктор отличает эйс, ошибку, переход подачи и результативный блок", () => {
  const m = newMatch();
  m.flight = { serve: true };
  point(m, 0, "");
  assert.match(announcePoint(m, "full"), /Эйс/);
  m.flight = { serve: true };
  point(m, 1, "Аут");
  assert.match(announcePoint(m, "full"), /Ошибка подачи/);
  point(m, 0, "");
  assert.match(announcePoint(m, "full"), /Подают синие/);
  m.last = 3;
  m.flight = { block: true };
  point(m, 1, "");
  assert.match(announcePoint(m, "full"), /Отличный блок/);
});
