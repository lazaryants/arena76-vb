import test from "node:test";
import assert from "node:assert/strict";
import { createGameServer } from "../backend/server.mjs";
import { point, exhibition } from "../backend/match.mjs";
import { tvOptions, broadcastScore } from "../frontend/broadcast.mjs";

test("ТВ использует матч профи с блоком и разрешённые короткие форматы", () => {
  assert.equal(tvOptions("").request, "watch-pro-blocks");
  assert.equal(tvOptions("?to=5").single, 0);
  for (const to of [11, 15, 21])
    assert.equal(tvOptions("?to=" + to).request, "watch-pro-blocks-one" + to);
});

test("Табло удерживает результат партии до следующей подачи и помнит тай-брейк", () => {
  const m = exhibition(false, 2, true), results = [];
  for (const [number, team, score] of [[1, 0, [21, 13]], [2, 1, [21, 23]], [3, 0, [15, 10]]]) {
    const before = broadcastScore(m, results);
    assert.equal(before.number, number);
    assert.equal(before.target, number === 3 ? 15 : 21);
    assert.equal(before.serving, m.server % 2);
    m.score = score.slice();
    m.score[team]--;
    point(m, team, "Аут");
    for (let frame = 0; frame < 3; frame++) {
      const shown = broadcastScore(m, results);
      assert.deepEqual(shown.points, score);
      assert.equal(shown.number, number);
      assert.equal(shown.serving, -1);
    }
    m.scene = null;
  }
  assert.deepEqual(results, [[21, 13], [21, 23], [15, 10]]);
  assert.deepEqual(broadcastScore(m, results).points, [15, 10]);
});

test("ТВ и обычная игра обслуживаются раздельно", async (t) => {
  const server = createGameServer();
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  t.after(() => server.close());
  const base = "http://127.0.0.1:" + server.address().port;
  for (const path of ["/tv?to=11", "/tv/"])
    assert.match(await (await fetch(base + path)).text(), /src="\/tv.js"/);
  assert.match(await (await fetch(base)).text(), /game.js/);
  for (const path of ["/tv.css", "/tv.js", "/broadcast.mjs", "/sound.mjs"])
    assert.equal((await fetch(base + path)).status, 200);
});
