const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const sign = (i) => (i % 2 ? -1 : 1);
const spawn = (i) => ({ x: i < 2 ? -2 : 2, y: sign(i) * 5 });
export function newMatch() {
  const m = {
    phase: "ready",
    started: false,
    score: [0, 0],
    sets: [0, 0],
    server: 0,
    order: [0, 1],
    bots: [false, true, true, true],
    ready: [false, true, true, true],
    events: [],
    note: "",
    aim: [0, 0, 0, 0],
    power: [],
    changes: 0,
  };
  reset(m);
  return m;
}
function reset(m) {
  m.players = [0, 1, 2, 3].map(spawn);
  const p = m.players[m.server];
  p.y = 8.45 * sign(m.server);
  m.ball = { x: p.x, y: p.y, z: 1.4 };
  m.targets = structuredClone(m.players);
  m.ready = m.bots.slice();
  m.flight = null;
  m.touches = 0;
  m.power = [];
  m.last = null;
}
export function changeSeat(m, i, bot) {
  m.bots[i] = bot;
  m.ready[i] = bot;
  m.power[i] = 0;
  m.aim[i] = 0;
}
export function input(m, i, msg) {
  if (m.bots[i] || !msg) return;
  if (msg.type === "ready" && m.phase !== "live") {
    if (m.phase === "over") {
      const bots = m.bots.slice();
      Object.assign(m, newMatch(), { bots, ready: bots.slice() });
    }
    m.ready[i] = true;
    return;
  }
  if (msg.type === "move" && Number.isFinite(msg.x) && Number.isFinite(msg.y)) {
    m.aim[i] = clamp(msg.x, -4, 4);
    if (m.phase === "live")
      m.targets[i] = {
        x: clamp(msg.x, -5, 5),
        y: sign(i) * clamp(Math.abs(msg.y), 0.35, 9),
      };
  }
  if (msg.type === "power" && m.phase === "live") m.power[i] = 0.55;
}
export function point(m, team, reason) {
  m.score[team]++;
  m.phase = "ready";
  m.events.push("point");
  m.note = reason + " · Очко пары " + (team ? "Б" : "А");
  if (team !== m.server % 2) {
    m.order[team] ^= 2;
    m.server = m.order[team];
  }
  const third = m.sets[0] + m.sets[1] === 2;
  if (
    m.score[team] >= (third ? 15 : 21) &&
    m.score[team] - m.score[1 - team] >= 2
  ) {
    m.sets[team]++;
    m.note =
      "Партия за парой " + (team ? "Б" : "А") + " · " + m.score.join(" : ");
    if (m.sets[team] === 2) {
      m.phase = "over";
      m.note = "Матч выиграла пара " + (team ? "Б" : "А");
      return;
    }
    m.score = [0, 0];
    m.order = [0, 1];
    m.server = (m.sets[0] + m.sets[1]) % 2;
  } else if ((m.score[0] + m.score[1]) % (third ? 5 : 7) === 0) {
    m.changes++;
    m.note += " · Смена сторон";
  }
  reset(m);
}
function hit(m, i, serve = false) {
  const s = sign(i),
    mate = i ^ 2,
    p = m.players[mate];
  m.last = i;
  m.events.push("hit");
  let x, y, duration;
  if (serve || ++m.touches === 3) {
    const strong = m.power[i] > 0 && !serve;
    x = m.bots[i]
      ? Math.random() * 8.6 - 4.3
      : m.aim[i] * (strong ? 1.08 : 0.94);
    y = -s * (2 + Math.random() * 5.7);
    duration = serve ? 1.72 : strong ? 1.15 : 1.52;
    m.touches = 0;
  } else {
    x = clamp(p.x, -3.5, 3.5);
    y = s * (m.touches === 1 ? 2.5 : 1.4);
    duration = 1.32;
  }
  m.power[i] = 0;
  const b = m.ball;
  if (!serve) b.z = 1.95;
  const receiver =
    y * s > 0
      ? mate
      : [1 - (i % 2), 3 - (i % 2)].sort(
          (a, c) => dist(m.players[a], { x, y }) - dist(m.players[c], { x, y }),
        )[0];
  m.flight = { from: { ...b }, x, y, duration, t: 0, receiver, serve };
}
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export function step(m, dt) {
  if (m.phase !== "live") {
    if (m.phase === "ready" && m.ready.every(Boolean)) {
      m.phase = "live";
      m.started = true;
      m.note = "";
      m.ball.z = 2.55;
      hit(m, m.server, true);
    }
    return;
  }
  const f = m.flight,
    b = m.ball;
  m.players.forEach((p, i) => {
    const s = sign(i);
    let target = m.targets[i];
    if (m.bots[i]) {
      target =
        i === f.receiver
          ? f
          : { x: i < 2 ? -1.9 : 1.9, y: s * (s * f.y > 0 ? 2 : 4.6) };
    }
    const d = dist(p, target),
      k = Math.min(1, (dt * (m.bots[i] ? 4.25 : 6.5)) / (d || 1));
    p.x += (target.x - p.x) * k;
    p.y += (target.y - p.y) * k;
    m.power[i] = Math.max(0, (m.power[i] || 0) - dt);
  });
  f.t += dt;
  const u = f.t / f.duration,
    prev = b.y;
  b.x = f.from.x + (f.x - f.from.x) * u;
  b.y = f.from.y + (f.y - f.from.y) * u;
  b.z = f.from.z + (1.95 - f.from.z) * u + 4.905 * f.t * (f.duration - f.t);
  if (prev * b.y <= 0 && (b.z < 2.43 || Math.abs(b.x) > 4))
    return point(m, 1 - (m.last % 2), "Сетка");
  if (
    u >= 1 &&
    b.z > 0 &&
    Math.abs(b.x) <= 4 &&
    Math.abs(b.y) <= 8 &&
    b.y * f.y > 0
  ) {
    const candidates = [b.y > 0 ? 0 : 1, b.y > 0 ? 2 : 3].filter(
      (i) => i !== m.last && dist(m.players[i], b) < 1.12,
    );
    if (candidates.length)
      return hit(
        m,
        candidates.includes(f.receiver) ? f.receiver : candidates[0],
      );
  }
  if (b.z <= 0) {
    const out = Math.abs(b.x) > 4 || Math.abs(b.y) > 8;
    point(
      m,
      out ? 1 - (m.last % 2) : Number(b.y > 0),
      out ? "Аут" : "Мяч на песке",
    );
  }
}
