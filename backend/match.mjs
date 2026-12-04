import {
  move,
  speed,
  destination,
  flightAt,
  inZone,
} from "../frontend/physics.mjs";
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const sign = (i) => (i % 2 ? -1 : 1);
const spawn = (i) => ({ x: i < 2 ? -2 : 2, y: sign(i) * 5 });
export function newMatch(easy = false) {
  const m = {
    easy,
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
      Object.assign(m, newMatch(m.easy), { bots, ready: bots.slice() });
    }
    m.ready[i] = true;
    return;
  }
  if (msg.type === "move" && Number.isFinite(msg.x) && Number.isFinite(msg.y)) {
    m.aim[i] = clamp(msg.x, -4, 4);
    if (m.phase === "live") m.targets[i] = destination(msg, i);
  }
  if (msg.type === "power" && m.phase === "live") arm(m, i);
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
// Attack just before or just after the visible contact. Never change a serve.
function arm(m, i) {
  const f = m.flight;
  if (!f) return;
  if (m.last === i && !f.serve && !f.strong && f.t <= 0.16 && f.attackable) {
    if (Math.sign(m.ball.y) !== sign(i)) return;
    // Continue from the current location so the ball never jumps backwards.
    spike(m, i, m.ball);
    return;
  }
  if (
    f.y * sign(i) > 0 &&
    (f.receiver === i || (m.touches === 1 && m.last === i))
  )
    m.power[i] = true;
}
function spike(m, i, b) {
  const s = sign(i);
  // Aim across the court unless the player steers to one edge of the circle.
  const offset = m.aim[i] - b.x;
  const side = Math.abs(offset) > 0.38 ? Math.sign(offset) : b.x >= 0 ? -1 : 1;
  const duration = m.easy ? 1.04 : 0.74;
  const x = side * (2.58 + Math.random() * 0.32),
    y =
      -s *
      (Math.abs(b.y) < 2.1
        ? 2.15 + Math.random() * 1.05
        : 4.2 + Math.random() * 0.9);
  const from = { ...b, z: Math.max(b.z, 2.94) };
  // Flatten the shot while keeping the crossing above the tape.
  const u = Math.abs(from.y) / (Math.abs(from.y) + Math.abs(y));
  const endZ = 0.72;
  const clearance =
    from.z * (1 - u) + endZ * u + 4.905 * duration ** 2 * u * (1 - u);
  if (clearance < 2.54) from.z += (2.54 - clearance) / (1 - u);
  m.touches = 0;
  m.power = [];
  m.events.push("spike");
  launch(m, i, { from, x, y, duration, endZ, strong: true, serve: false });
}
function launch(m, i, f) {
  const s = sign(i);
  const receiver =
    f.y * s > 0
      ? i ^ 2
      : [1 - (i % 2), 3 - (i % 2)].sort(
          (a, b) => dist(m.players[a], f) - dist(m.players[b], f),
        )[0];
  m.flight = { ...f, t: 0, receiver };
  if (!m.easy && m.bots[receiver] && f.y * s < 0) {
    const reaction = f.strong
      ? 0.33 + Math.random() * 0.29
      : 0.12 + Math.random() * 0.26;
    const error = (f.strong ? 1.8 : 1.55) * Math.random() ** 2;
    const angle = Math.random() * Math.PI * 2;
    m.flight.defense = {
      reaction,
      x: f.x + error * Math.cos(angle),
      y: f.y + error * Math.sin(angle),
    };
  }
}
function hit(m, i, serve = false) {
  const s = sign(i),
    p = m.players[i ^ 2];
  m.last = i;
  const attackable = !serve && m.touches >= 1;
  if (attackable && m.power[i]) return spike(m, i, m.ball);
  m.events.push("hit");
  let x, y, duration;
  if (serve || ++m.touches === 3) {
    x = m.bots[i]
      ? (Math.random() - 0.5) * (m.easy || serve ? 8.6 : 9.15)
      : m.aim[i] * 0.94;
    y = -s * (2 + Math.random() * 5.7);
    duration = serve ? 1.72 : 1.52;
    m.touches = 0;
    m.power = [];
  } else {
    x = clamp(p.x, -3.5, 3.5);
    y = s * (m.touches === 1 ? 2.5 : 1.4);
    duration = 1.32;
  }
  if (!serve) m.ball.z = 1.95;
  launch(m, i, { from: { ...m.ball }, x, y, duration, serve, attackable });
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
          ? f.defense
            ? f.t < f.defense.reaction
              ? p
              : f.defense
            : f
          : { x: i < 2 ? -1.9 : 1.9, y: s * (s * f.y > 0 ? 2 : 4.6) };
    }
    move(p, target, dt, m.bots[i] ? 4.25 : speed);
  });
  f.t += dt;
  const u = f.t / f.duration,
    prev = b.y;
  Object.assign(b, flightAt(f, f.t));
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
      (i) => i !== m.last && inZone(m.players[i], b),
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
