import { profile, attack } from "./bots.mjs";
import { clapAt, returnAt, finishAt, serveAt } from "../frontend/interlude.mjs";
import {
  move,
  crossing,
  blocker,
  landing,
  attackTarget,
  speed,
  destination,
  flightAt,
  inZone,
} from "../frontend/physics.mjs";
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const sign = (i) => (i % 2 ? -1 : 1);
const spawn = (i) => ({ x: i < 2 ? -2 : 2, y: sign(i) * 5 });
export function newMatch(easy = false, level = 0, blocks = false) {
  const m = {
    easy,
    level: easy ? 0 : level,
    blocks,
    scene: null,
    girls: [false, true, true, false],
    free: [false, false, false, false],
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
  m.free[i] = false;
  if (m.flight?.receiver === i) delete m.flight.lock;
  m.ready[i] = bot;
  m.power[i] = 0;
  m.aim[i] = 0;
}
export function input(m, i, msg) {
  if (m.bots[i] || !msg || m.scene?.type === "toss") return;
  if (msg.type === "kit") {
    const j = msg.seat;
    if (
      m.phase !== "live" &&
      Number.isInteger(j) &&
      j >= 0 &&
      j < 4 &&
      (i === j || m.bots[j]) &&
      typeof msg.girl === "boolean"
    )
      m.girls[j] = msg.girl;
    return;
  }
  if (msg.type === "ready" && m.phase !== "live") {
    if (m.phase === "over") {
      const bots = m.bots.slice();
      Object.assign(m, newMatch(m.easy, m.level, m.blocks), {
        bots,
        girls: m.girls,
        ready: bots.slice(),
      });
    }
    m.free[i] = msg.free === true;
    m.ready[i] = true;
    return;
  }
  const f = m.flight;
  if (msg.type === "free") {
    m.free[i] = msg.enabled === true;
    if (!m.free[i] && f?.receiver === i) delete f.lock;
    return;
  }
  if (
    msg.type === "aim" &&
    m.phase === "live" &&
    f?.receiver === i &&
    f.lock &&
    Number.isFinite(msg.x) &&
    Number.isFinite(msg.y)
  )
    f.lock = landing(msg.x, msg.y, i);
  if (f?.receiver === i && f.lock && msg.type === "move") return;
  if (msg.type === "move" && Number.isFinite(msg.x) && Number.isFinite(msg.y)) {
    m.aim[i] = clamp(msg.x, -4, 4);
    if (m.phase === "live") m.targets[i] = destination(msg, i);
  }
  if (msg.type === "power" && m.phase === "live") arm(m, i);
}
export function point(m, team, reason) {
  m.scene = {
    type: "point",
    t: 0,
    team,
    double: team === m.server % 2,
    from: m.players.map((p) => ({ ...p })),
    ball: { ...m.ball },
  };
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
      reset(m);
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
    spike(m, i, m.ball, f.contact);
    return;
  }
  if (
    f.y * sign(i) > 0 &&
    (f.receiver === i || (m.touches === 1 && m.last === i))
  )
    m.power[i] = true;
}
// Choose the parabola by its landing point, then solve for the descending
// contact so the defence still gets the usual marker and reach check.
function placed(m, i, contact, strong) {
  const from = { ...m.ball },
    endZ = strong ? 0.72 : 1.95;
  const target = contact.landing;
  const u = from.y / (from.y - target.y);
  const minTime = Math.sqrt(
    Math.max(0, 2.53 - from.z * (1 - u)) / (4.905 * u * (1 - u)),
  );
  // Vary the ordinary bot shot between a lob and a flatter, blockable arc.
  let time = strong ? (m.easy ? 1.32 : 1.12) : 1.76;
  if (!strong && m.blocks && m.bots[i] && Math.random() < 0.46) {
    const height = 2.92 + Math.random() * 0.18;
    time = Math.min(
      time,
      Math.sqrt((height - from.z * (1 - u)) / (4.905 * u * (1 - u))),
    );
  }
  const total = Math.max(time, minTime);
  const v = 4.905 * total - from.z / total;
  const duration = (v + Math.sqrt(v * v + 19.62 * (from.z - endZ))) / 9.81;
  const fraction = duration / total;
  m.touches = 0;
  m.power = [];
  m.events.push(strong ? "spike" : "hit");
  launch(m, i, {
    from,
    x: from.x + (target.x - from.x) * fraction,
    y: from.y + (target.y - from.y) * fraction,
    duration,
    endZ,
    serve: false,
    strong,
    attackable: true,
    contact,
    total,
  });
}
function spike(m, i, b, contact) {
  if (contact?.landing) return placed(m, i, contact, true);
  const { x, y } = attackTarget(contact, m.targets[i].x, true);
  const from = { ...b },
    endZ = 0.72;
  // Preserve the height at contact. Give a late strike enough arc to clear the tape.
  const u = Math.abs(from.y) / (Math.abs(from.y) + Math.abs(y));
  const rise = 2.51 - (from.z * (1 - u) + endZ * u);
  const required = Math.sqrt(Math.max(0, rise) / (4.905 * u * (1 - u)));
  const duration = Math.max(m.easy ? 1.2 : 1.0, Math.min(1.38, required));
  m.touches = 0;
  m.power = [];
  m.events.push("spike");
  launch(m, i, { from, x, y, duration, endZ, strong: true, serve: false });
}
function launch(m, i, f) {
  const s = sign(i);
  let receiver =
    f.y * s > 0
      ? i ^ 2
      : [1 - (i % 2), 3 - (i % 2)].sort(
          (a, b) => dist(m.players[a], f) - dist(m.players[b], f),
        )[0];
  // The back player covers lobs and shots past the block.
  if (
    m.blocks &&
    !f.serve &&
    !f.block &&
    f.y * s < 0 &&
    Math.abs(m.players[receiver].y) <= 1.05 &&
    Math.abs(m.players[receiver ^ 2].y) > 1.05 &&
    Math.abs(f.y) > 2.2
  )
    receiver ^= 2;
  const lastFlight = m.flight;
  const visualOrigin =
    lastFlight &&
    lastFlight.t >= lastFlight.duration &&
    lastFlight.t - lastFlight.duration < 0.035
      ? { x: lastFlight.x, y: lastFlight.y }
      : f.from;
  m.flight = { ...f, t: 0, receiver, visualOrigin };
  if (m.blocks) {
    m.flight.net = crossing(f);
    if (m.touches === 2 && f.y * s > 0) {
      const defenders = [1 - (i % 2), 3 - (i % 2)];
      const front = defenders.sort(
        (a, b) =>
          dist(m.players[a], { x: f.x, y: 0 }) -
          dist(m.players[b], { x: f.x, y: 0 }),
      )[0];
      if (m.bots[front]) {
        const skill = profile(m, front);
        const attempt = m.easy
          ? 0.18
          : skill.spike === 0
            ? 0.38
            : skill.spike < 0.7
              ? 0.57
              : 0.72;
        if (Math.random() < attempt) {
          m.flight.front = front;
          // Pick line or diagonal before the opponent aims. No tracking in midair.
          m.flight.cover = clamp(
            f.x * 0.79 + (Math.random() - 0.5) * 2.1,
            -3.7,
            3.7,
          );
        }
      }
    }
  }
  if (!m.easy && m.bots[receiver] && f.y * s < 0) {
    const skill = profile(m, receiver);
    const reaction = f.strong
      ? 0.49 + Math.random() * 0.34
      : 0.12 + Math.random() * 0.26;
    const error = (f.strong ? 2.35 : 1.55) * Math.random() ** 2 * skill.spread;
    const angle = Math.random() * Math.PI * 2;
    m.flight.defense = {
      reaction: reaction * skill.delay,
      x: f.x + error * Math.cos(angle),
      y: f.y + error * Math.sin(angle),
    };
  }
}
function block(m, i, f) {
  const s = sign(i),
    net = f.net;
  // A centred block goes over. An edge touch stays on the defenders' side.
  const back = Math.abs(m.players[i].x - net.x) < 0.43;
  const y = (back ? -s : s) * (1.6 + Math.random() * 1.5);
  const x = clamp(net.x + (Math.random() - 0.5) * 2.6, -3.75, 3.75);
  m.last = i;
  m.touches = back ? 0 : 1;
  m.power = [];
  m.events.push("block");
  const from = { x: net.x, y: (back ? -s : s) * 0.001, z: net.z };
  m.ball = { ...from };
  launch(m, i, {
    from,
    x,
    y,
    duration: back ? 0.64 : 1.03,
    endZ: back ? 0.76 : 1.75,
    block: true,
    serve: false,
  });
  // The blocker is allowed to take the second touch.
  if (!back && dist(m.players[i], m.flight) < dist(m.players[i ^ 2], m.flight))
    m.flight.receiver = i;
}
function hit(m, i, serve = false) {
  const s = sign(i),
    p = m.players[i ^ 2];
  m.last = i;
  const attackable = !serve && m.touches >= 1;
  const contact = attackable ? { x: m.flight.x, y: m.flight.y } : undefined;
  if (attackable && m.flight.receiver === i && m.flight.lock) {
    contact.landing = m.flight.lock;
    return placed(m, i, contact, !!m.power[i]);
  }
  if (attackable && m.power[i]) return spike(m, i, m.ball, contact);
  const skill = profile(m, i);
  if (!serve && m.touches === 2 && m.bots[i] && skill.spike) {
    const strong = Math.random() < skill.spike;
    const target = attack(m, i, skill);
    if (Math.random() < skill.miss) target.x = Math.sign(target.x || 1) * 4.45;
    return placed(m, i, { ...contact, landing: target }, strong);
  }
  m.events.push("hit");
  let x, y, duration;
  if (serve || ++m.touches === 3) {
    if (!serve && !m.bots[i]) {
      ({ x, y } = attackTarget(contact, m.targets[i].x, false));
    } else {
      x = m.bots[i]
        ? (Math.random() - 0.5) * (m.easy || serve ? 8.6 : 9.15)
        : m.aim[i] * 0.94;
      y = -s * (2 + Math.random() * 5.7);
      if (serve && m.bots[i] && skill.spike) x *= 0.91;
    }
    if (m.blocks && !serve && m.bots[i] && !m.easy && Math.random() < 0.46) {
      // Keep the original reception point and solve the height at the tape.
      const u = m.ball.y / (m.ball.y - y);
      duration = Math.sqrt((3.02 - 1.95) / (4.905 * u * (1 - u)));
    } else duration = serve ? 1.72 : 1.52;
    m.touches = 0;
    m.power = [];
  } else {
    x = clamp(p.x, -3.5, 3.5);
    y = s * (m.touches === 1 ? 2.5 : 1.4);
    duration = m.touches === 2 && m.free[i ^ 2] ? 1.55 : 1.32;
  }
  if (!serve) m.ball.z = 1.95;
  launch(m, i, {
    from: { ...m.ball },
    x,
    y,
    duration,
    serve,
    attackable,
    contact,
  });
}
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export function step(m, dt) {
  if (m.scene) {
    const scene = m.scene,
      prev = scene.t;
    scene.t += dt;
    const crossed = (t) => prev < t && scene.t >= t;
    if (scene.type === "point") {
      if (crossed(0.13)) m.events.push("steps");
      if (crossed(0.39)) m.events.push("sigh");
      if (crossed(clapAt)) m.events.push(scene.double ? "doubleClap" : "clap");
      if (crossed(returnAt + 0.08)) m.events.push("steps");
      if (scene.t >= finishAt) m.scene = null;
    } else {
      if (crossed(0.22)) m.events.push("toss");
      if (scene.t >= serveAt) {
        m.scene = null;
        m.phase = "live";
        m.ball.z = 2.55;
        hit(m, m.server, true);
      }
    }
    return;
  }
  if (m.phase !== "live") {
    if (m.phase === "ready" && m.ready.every(Boolean)) {
      m.started = true;
      m.note = "";
      m.scene = { type: "toss", t: 0 };
    }
    return;
  }
  const f = m.flight,
    b = m.ball;
  m.players.forEach((p, i) => {
    const s = sign(i);
    let target = m.targets[i];
    if (m.bots[i]) {
      if (
        m.blocks &&
        m.touches === 2 &&
        f.y * s < 0 &&
        !m.bots[i ^ 2] &&
        Math.abs(m.players[i ^ 2].y) <= 1.05
      )
        target = { x: -m.players[i ^ 2].x * 0.22, y: s * 4.4 };
      else if (i === f.front) target = { x: f.cover, y: s * 0.52 };
      else if (
        f.net &&
        f.t < f.net.time &&
        f.y * s > 0 &&
        Math.abs(p.y) <= 1.05
      )
        target = p;
      else
        target =
          i === f.receiver
            ? f.defense
              ? f.t < f.defense.reaction
                ? p
                : f.defense
              : f
            : { x: i < 2 ? -1.9 : 1.9, y: s * (s * f.y > 0 ? 2 : 4.6) };
    }
    move(p, target, dt, m.bots[i] ? profile(m, i).speed : speed);
  });
  const r = f.receiver;
  if (
    !f.lock &&
    m.free[r] &&
    !m.bots[r] &&
    (m.touches === 2 || (m.touches === 1 && m.power[r])) &&
    inZone(m.players[r], f)
  ) {
    m.targets[r] = { ...m.players[r] };
    f.lock = landing(f.x, 5, r);
  }
  f.t += dt;
  const u = f.t / f.duration,
    prev = b.y;
  Object.assign(b, flightAt(f, f.total ? Math.min(f.total, f.t) : f.t));
  if (f.total && f.t >= f.total) b.z = 0;
  if (prev * b.y <= 0 && prev !== b.y) {
    const net = flightAt(f, (f.duration * f.from.y) / (f.from.y - f.y));
    if (net.z < 2.43 || Math.abs(net.x) > 4)
      return point(m, 1 - (m.last % 2), "Сетка");
    const defender = blocker(m, f);
    if (defender >= 0) return block(m, defender, f);
  }
  if (
    u >= 1 &&
    b.z > 0 &&
    Math.abs(b.x) <= 4 &&
    Math.abs(b.y) <= 8 &&
    b.y * f.y > 0
  ) {
    const candidates = [b.y > 0 ? 0 : 1, b.y > 0 ? 2 : 3].filter(
      (i) =>
        (i !== m.last || f.block) &&
        inZone(m.players[i], f.lock && i === f.receiver ? f : b),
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
