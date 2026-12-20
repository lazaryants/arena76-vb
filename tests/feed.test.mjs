import test from "node:test";
import assert from "node:assert/strict";
import { parseFeed } from "../frontend/admin-feed.mjs";
import { trainingList } from "../frontend/training.mjs";

test("Каталог партнёра принимает только текст и HTTPS-адреса баннеров", () => {
  const images = ["https://example.org/banner.webp"];
  assert.deepEqual(parseFeed({images,news:[" Матч "]}), {images,news:["Матч"]});
  assert.deepEqual(parseFeed({news:["Матч"]}), {images:[],news:["Матч"]});
  for (const url of ["http://example.org", "data:image/png,xx", "https://user:password@example.org", "/admin"])
    assert.throws(() => parseFeed({images:[url]}));
});
test("Пустой, повреждённый или слишком большой каталог отклоняется", () => {
  for (const data of [{}, {news:"text"}, {news:[" "]}, {news:["x".repeat(301)]},
    {images:[null]}, {news:Array(11).fill("x")}]) assert.throws(() => parseFeed(data));
});
test("В учебном матче собственные объявления имеют приоритет", () => {
  const list = trainingList({own:true,banners:true,text:true});
  assert.equal(list.builtins,true);
  assert.equal(list.images.length,0);
  assert.match(list.news[0],/Арена76/);
});
