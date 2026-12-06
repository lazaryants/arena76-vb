import test from "node:test";
import assert from "node:assert/strict";
import { newMatch, input, step, point } from "../backend/match.mjs";
import {
  service,
  sandMark,
  celebration,
  clapAt,
  finishAt,
  serveAt,
} from "../frontend/interlude.mjs";
import { hand } from "../frontend/motion.mjs";
for (const team of [0, 1])
  for (const camera of [1, -1]) {
    test("Ладони встречаются, команда " + team + ", камера " + camera, () => {
      const m = newMatch();
      m.players[team].x = 2.7;
      m.players[team + 2].x = -3;
      point(m, team, "Песок");
      const scene = m.scene;
      assert.equal(scene.double, team === 0);
      const { players, motions } = celebration(
        scene,
        m.players,
        camera,
        clapAt,
      );
      for (const j of [team, team + 2]) {
        const p = motions[j];
        const palms = p.arms.filter(
          (a) => Math.abs(players[j].x * camera * 50 + a[4]) < 0.001,
        );
        assert.equal(palms.length, team === 0 ? 2 : 1);
        assert.equal(players[j].y, team === 0 ? 4.3 : -4.3);
      }
      const after = celebration(scene, m.players, camera, clapAt + 0.2).motions;
      assert.ok(after[team].cheer > 0.95 && after[team + 2].cheer > 0.95);
      const sad = celebration(scene, m.players, camera, 0.5).motions;
      assert.notDeepEqual(sad[1 - team].arms, sad[3 - team].arms);
      const end = celebration(scene, m.players, camera, finishAt);
      end.players.forEach((p, i) =>
        assert.ok(
          Math.hypot(p.x - m.players[i].x, p.y - m.players[i].y) < 1e-7,
        ),
      );
      assert.ok(
        celebration(scene, m.players, camera, 0.5).motions[1 - team].slump >
          0.9,
      );
      for (let n = 0; n < 270; n++) step(m, 1 / 120);
      assert.equal(m.scene, null);
      assert.deepEqual(m.events, [
        "point",
        "steps",
        "sigh",
        team === 0 ? "doubleClap" : "clap",
        "steps",
      ]);
    });
  }
test("Мяч на левой ладони, подброс и касание правой", () => {
  for (const r of [-1, 1]) {
    const start = service(r, 0),
      arm = start.p.arms[r === 1 ? 0 : 1];
    assert.deepEqual(start.ball, [arm[4], arm[5] - 9]);
    const end = service(r, serveAt).ball;
    assert.ok(service(r, 0.58).ball[1] < end[1] - 20);
    assert.deepEqual(end, hand("serve", r, r, false));
  }
});
test("Подброс после готовности, удар и звуки без повторов", () => {
  const m = newMatch();
  input(m, 0, { type: "ready" });
  step(m, 0.01);
  assert.equal(m.scene.type, "toss");
  assert.equal(m.flight, null);
  for (let n = 0; n < 110; n++) step(m, 1 / 120);
  assert.ok(m.flight.serve);
  assert.equal(m.scene, null);
  assert.deepEqual(m.events, ["toss", "hit"]);
  m.score = [20, 10];
  m.sets = [1, 0];
  point(m, 0, "");
  assert.equal(m.phase, "over");
  assert.equal(m.scene.type, "point");
  for (let n = 0; n < 270; n++) step(m, 1 / 120);
  assert.equal(m.scene, null);
  assert.equal(m.phase, "over");
  assert.equal(m.flight, null);
});

test("Метка падения на линии и в ауте видна секунду с обеих сторон", () => {
  for (const side of [-1, 1]) {
    for (const [x, y, out] of [
      [0, 4, false],
      [4, 8, false],
      [-4.01, 3, true],
      [1, -8.1, true],
    ]) {
      const scene = { type: "point", ball: { x, y, z: -0.01 } };
      const mark = sandMark(scene, side, 0);
      assert.deepEqual(mark, { x: x * side, y: y * side, out, opacity: 1 });
      assert.equal(sandMark(scene, side, 0.75).opacity, 1);
      assert.ok(sandMark(scene, side, 0.9).opacity < 1);
      assert.equal(sandMark(scene, side, 1), null);
    }
    assert.equal(
      sandMark({ type: "point", ball: { x: 0, y: 0, z: 2 } }, side, 0.1),
      null,
    );
    assert.equal(
      sandMark({ type: "toss", ball: { x: 0, y: 0, z: 0 } }, side, 0),
      null,
    );
  }
});
