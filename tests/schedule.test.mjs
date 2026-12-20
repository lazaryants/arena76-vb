import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { active, select } from "../backend/schedule.mjs";
import { createGameServer } from "../backend/server.mjs";

const text = { enabled:true, from:"2026-12-20", until:"2026-12-22", kind:"text", partner:false, title:"Свои" };
test("Границы показа включены, пустые даты не ограничивают показ", () => {
  for (const [n, result] of [[19,false],[20,true],[21,true],[22,true],[23,false]])
    assert.equal(active(text, "2026-12-" + n), result);
  assert.ok(active({...text, from:"", until:""}, "2027-01-01"));
  assert.equal(active({...text, enabled:false}, text.until), false);
});
test("Текст и изображения имеют независимый резерв, приоритет у собственных объявлений", () => {
  const state = { text:"partner", banner:"off", items:[text,
    {...text, partner:true, title:"Другие", from:"", until:""},
    {...text, kind:"banner", file:"abc.webp", partner:true}] };
  const files = {images:[],news:null};
  const get = (day=text.from) => select(state,files,["Пример"],day);
  assert.deepEqual(get(), {images:[],news:["Свои"],builtins:false});
  assert.deepEqual(get("2027-01-01").news,["Другие"]);
  state.banner = "partner";
  assert.deepEqual(get().images,["/tv-media/spot/abc.webp"]);
  state.items.push({...text,kind:"banner",file:"xyz.webp"});
  assert.deepEqual(get().images,["/tv-media/spot/xyz.webp"]);
  state.text = "off";
  assert.deepEqual(get("2027-01-01").news,[]);
  files.news = ["Файл"];
  assert.deepEqual(get("2027-01-01").news,["Файл"]);
});
test("Панель требует пароль, проверяет источник, даты и версию расписания", async t => {
  const dir = await mkdtemp(join(tmpdir(), "vb-ads-"));
  await mkdir(join(dir, "schedule"));
  const origin = "https://vb.arena76.top";
  const server = createGameServer(origin,dir,{secret:"test-secret"});
  await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
  t.after(async()=>{server.close();await rm(dir,{recursive:true,force:true});});
  const base = "http://127.0.0.1:" + server.address().port;
  const headers = {authorization:"Basic "+Buffer.from("arena:test-secret").toString("base64"),origin,"content-type":"application/json"};
  const post = (body,h=headers)=>fetch(base+"/admin/api",{method:"POST",headers:h,body:JSON.stringify(body)});
  const playlist = async()=> (await fetch(base+"/tv-media/playlist")).json();
  for (const path of ["/admin","/admin/api","/admin/img/abc.webp"])
    assert.equal((await fetch(base+path)).status,401);
  const ad = {...text,from:"",until:"",action:"save",version:0};
  assert.equal((await post(ad,{...headers,origin:"https://example.org"})).status,403);
  assert.equal((await post({...ad,from:"2027-02-30"})).status,400);
  assert.equal((await post({...ad,from:text.until,until:text.from})).status,400);
  const saved = await (await post(ad)).json();
  assert.equal((await post(ad)).status,409);
  assert.deepEqual((await playlist()).news,["Свои"]);
  assert.equal((await post({version:1,action:"settings",text:"off",banner:"off"})).status,200);
  assert.equal((await post({version:2,action:"delete",id:saved.items[0].id})).status,200);
  assert.deepEqual(await playlist(),{images:[],builtins:false,news:[]});
});

test("Пустой резерв возвращает материалы Арены76, отключённый остаётся пустым", () => {
  const state = { text:"partner", banner:"partner", items:[] };
  const files = {images:[],news:null};
  const check = () => select(state,files,["Арена76"],"2026-12-25");
  assert.deepEqual(check(),{images:[],builtins:true,news:["Арена76"]});
  state.items = [{...text,partner:true},{...text,partner:true,kind:"banner",file:"expired.webp"}];
  assert.deepEqual(check(),{images:[],builtins:true,news:["Арена76"]});
  state.items[0].until = "";
  assert.deepEqual(check(),{images:[],builtins:true,news:["Свои"]});
  state.text = state.banner = "off";
  assert.deepEqual(check(),{images:[],builtins:false,news:[]});
});
