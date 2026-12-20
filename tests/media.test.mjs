import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile, symlink } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createGameServer } from "../backend/server.mjs";

test("Эфир обновляет новости и баннеры, отдаёт только разрешённые файлы", async t => {
  const dir = await mkdtemp(join(tmpdir(), "vb-tv-"));
  const server = createGameServer(undefined, dir);
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  t.after(async () => {
    server.close();
    await rm(dir, { recursive: true, force: true });
  });
  const get = name => fetch("http://127.0.0.1:" + server.address().port + "/tv-media/" + name);
  const playlist = async () => (await get("playlist")).json();
  const initial = await playlist();
  assert.deepEqual(initial.images, []);
  assert.equal(initial.news.length, 8);
  assert.ok(initial.news.every(line => !line.includes("Пример")));
  await writeFile(join(dir, "news.txt"), " Результаты \r\n\nАнонс");
  await writeFile(join(dir, "02.JPG"), "sample");
  await writeFile(join(dir, "01.webp"), "sample");
  await symlink(join(dir, "news.txt"), join(dir, "link.png"));
  const { news, images } = await playlist();
  const demo = await (await get("examples")).json();
  assert.deepEqual(demo.images, []);
  assert.equal(demo.news.length, 10);
  assert.ok(demo.news.some(line => line.startsWith("Пример анонса")));
  assert.ok(!demo.news.includes("Анонс"));
  assert.deepEqual(news, ["Результаты", "Анонс"]);
  assert.deepEqual(images.map(x => x.split("?")[0]), ["/tv-media/01.webp", "/tv-media/02.JPG"]);
  assert.equal((await get("02.JPG")).headers.get("content-type"), "image/jpeg");
  for (const name of ["news.txt", "link.png", "a/b.jpg", "x.svg", "%2e%2e%2ftest.jpg"])
    assert.equal((await get(name)).status, 404);
  await writeFile(join(dir, "news.txt"), "");
  assert.deepEqual((await playlist()).news, []);
});
