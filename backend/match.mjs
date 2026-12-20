import { serveAim, scatter, serveFlight } from "../frontend/serve.mjs";
import { profile, attack, quickAttack, botServe } from "./bots.mjs";
import { clapAt, returnAt, finishAt, serveAt } from "../frontend/interlude.mjs";
import {
  move,
  crossing,
  outside,
  blockTop,
  blockDepth,
  attacking,
  blocker,
  landing,
  attackTarget,
  attackLanding,
  speed,
  destination,
  flightAt,
  inZone,
} from "../frontend/physics.mjs";
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const sign = (i) => (i % 2 ? -1 : 1);
const home = (m, i) => (i < 2 ? -1 : 1) * m.flank[i % 2];
function drawFlanks() {
  return [0, 1].map(() => (Math.random() < 0.5 ? -1 : 1));
}
export function newMatch(
  easy = false,
  level = 0,
  blocks = false,
  bots = [false, true, true, true],
) {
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
    single: 0,
    server: 0,
    order: [0, 1],
    bots: bots.slice(),
    events: [],
    note: "",
    power: [],
    changes: 0,
    flank: drawFlanks(),
  };
  reset(m);
  return m;
}
export function exhibition(easy, level, blocks) {
  const m = newMatch(easy, level, blocks, [true, true, true, true]);
  m.watch = true;
  m.paused = false;
  m.first = Math.random() < 0.5 ? 0 : 1;
  m.server = m.first;
  m.stats = {
    rallies: 0, holds: 0, blocks: 0,
    teams: Array.from({ length: 2 }, () => ({
      points: 0, serves: 0, holds: 0, aces: 0, faults: 0, blocks: 0, kills: 0,
    })),
  };
  reset(m);
  return m;
}
// Never serialize a pending serve in the shared WebSocket snapshot.
const serves = new WeakMap();
// Sample once per rally. Two independent draws keep most starts near
// the usual position, with occasional larger gaps for a tactical serve.
function startPosition(m, i) {
  const spread = () => Math.random() - Math.random();
  const x = 2 * home(m, i) + (m.bots[i] ? 0.85 * spread() : 0);
  const depth = i === m.server ? 8.45 : 5 + (m.bots[i] ? 1.05 * spread() : 0);
  return { x, y: sign(i) * depth };
}
function reset(m) {
  serves.delete(m);
  m.players = [0, 1, 2, 3].map((i) => startPosition(m, i));
  const p = m.players[m.server];
  m.ball = { x: p.x, y: p.y, z: 1.4 };
  m.targets = structuredClone(m.players);
  m.ready = m.bots.slice();
  m.flight = null;
  m.touches = 0;
  m.power = [];
  m.last = null;
}
export function changeSeat(m, i, bot) {
  if (m.flight?.receiver === i) delete m.flight.quick;
  if (i === m.server) serves.delete(m);
  const changed = m.bots[i] !== bot;
  m.bots[i] = bot;
  if (changed && m.phase === "ready" && m.scene?.type !== "toss") {
    const p = (m.players[i] = startPosition(m, i));
    m.targets[i] = { ...p };
    if (i === m.server) m.ball = { ...p, z: 1.4 };
  }
  m.free[i] = false;
  if (m.flight?.receiver === i) delete m.flight.lock;
  m.ready[i] = bot;
  m.power[i] = 0;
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
      Object.assign(m, newMatch(m.easy, m.level, m.blocks, m.bots), {
        girls: m.girls,
        single: m.single,
      });
    }
    if (msg.rematch && i === m.server && !msg.serve && !msg.auto) return;
    if (i === m.server && msg.serve) {
      const { x, y, power } = msg.serve;
      if (m.scene || m.ready[i] || ![x, y, power].every(Number.isFinite))
        return;
      serves.set(m, serveAim({ x, y }, i, clamp(power, 0, 1), m.easy));
    }
    if (
      i === m.server &&
      msg.auto === true &&
      !msg.serve &&
      !m.ready[i] &&
      !m.scene
    ) {
      // A regular, low-risk serve with variation in direction and depth.
      const target = {
        x: (Math.random() - 0.5) * 5.8,
        y: 3.8 + Math.random() * 3.2,
      };
      serves.set(m, serveAim(target, i, 0, m.easy));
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
    if (m.phase === "live") m.targets[i] = destination(msg, i);
  }
  if (
    msg.type === "lob" &&
    m.phase === "live" &&
    m.blocks &&
    f?.receiver === i &&
    f.lock &&
    m.power[i] &&
    !f.block &&
    m.touches > 0
  )
    m.power[i] = false;
  if (msg.type === "power" && m.phase === "live") arm(m, i);
}
export function point(m, team, reason) {
  if (m.watch) {
    m.stats.rallies++;
    // Credit the completed rally before service changes or a new set starts.
    const serving = m.server % 2;
    const server = m.stats.teams[serving];
    const winner = m.stats.teams[team];
    server.serves++;
    winner.points++;
    if (serving === team) {
      m.stats.holds++;
      server.holds++;
      if (m.flight?.serve) server.aces++;
    } else if (m.flight?.serve) server.faults++;
    if (m.flight?.block && m.last % 2 === team) winner.kills++;
  }
  m.scene = {
    type: "point",
    t: 0,
    team,
    double: team === m.server % 2,
    from: m.players.map((p) => ({ ...p })),
    ball: { ...m.ball },
  };
  m.score[team]++;
  // Save the result before a set resets the score and clears the last flight.
  m.scene.score = m.score.slice();
  m.scene.reason = reason;
  if (m.flight?.serve) m.scene.finish = m.scene.double ? "ace" : "fault";
  else if (m.flight?.block && m.last % 2 === team) m.scene.finish = "block";
  else if (m.flight?.strong && m.last % 2 === team) m.scene.finish = "spike";
  m.phase = "ready";
  m.events.push("point");
  m.note = reason + " · Очко пары " + (team ? "Б" : "А");
  if (team !== m.server % 2) {
    m.order[team] ^= 2;
    m.server = m.order[team];
  }
  const third = m.sets[0] + m.sets[1] === 2;
  const target = m.single || (third ? 15 : 21);
  const interval = target === 21 ? 7 : 5;
  if (
    m.score[team] >= target &&
    m.score[team] - m.score[1 - team] >= 2
  ) {
    m.sets[team]++;
    m.scene.setWon = true;
    m.note =
      "Партия за парой " + (team ? "Б" : "А") + " · " + m.score.join(" : ");
    if (m.single || m.sets[team] === 2) {
      m.phase = "over";
      reset(m);
      m.note = "Матч выиграла пара " + (team ? "Б" : "А");
      return;
    }
    m.flank = drawFlanks();
    m.score = [0, 0];
    m.order = [0, 1];
    m.server = ((m.first ?? 0) + m.sets[0] + m.sets[1]) % 2;
  } else if ((m.score[0] + m.score[1]) % interval === 0) {
    m.changes++;
    m.scene.switched = true;
    m.flank = m.flank.map((x) => -x);
    m.note += " · Смена сторон и позиций";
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
    const contact = f.contact;
    contact.landing =
      contact.powerTarget ??
      contact.landing ??
      attackTarget(contact, m.targets[i].x, true);
    placed(m, i, contact, true, true);
    return;
  }
  if (
    f.y * sign(i) > 0 &&
    (f.receiver === i || (m.touches === 1 && m.last === i))
  ) {
    m.power[i] = true;
    if (m.touches === 1 && m.last === i) delete f.quick;
    if (m.touches === 1 && f.receiver === i) prepareBlock(m, f);
  }
}
// Choose the parabola by its landing point, then solve for the descending
// contact so the defence still gets the usual marker and reach check.
function placed(m, i, contact, strong, late = false) {
  const from = { ...m.ball },
    endZ = strong ? 0.72 : 1.95;
  const human = !m.bots[i];
  const target = contact.landing;
  // A jump attack starts above the tape. A compensated late click must
  // continue at the current ball height rather than teleporting upwards.
  if (human && !late && !m.easy && strong) from.z = Math.max(from.z, 2.48);
  if (!late) m.ball.z = from.z;
  const clearance = human && !strong ? blockTop + 0.14 : 2.53;
  const u = from.y / (from.y - target.y);
  const minTime = Math.sqrt(
    Math.max(0, clearance - from.z * (1 - u)) / (4.905 * u * (1 - u)),
  );
  // Vary the ordinary bot shot between a lob and a flatter, blockable arc.
  let time = strong ? (m.easy ? 1.32 : human ? 0.94 : 1.12) : 1.76;
  if (!strong && m.blocks && !m.easy && m.bots[i] && Math.random() < 0.46) {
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
    attackable: human,
    contact,
    total,
  });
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
    Math.abs(m.players[receiver].y) <= blockDepth &&
    Math.abs(m.players[receiver ^ 2].y) > blockDepth &&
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
  if (m.touches === 1 && !f.block && f.y * s > 0) {
    const quick = quickAttack(m, receiver, f);
    if (quick) m.flight.quick = quick;
  }
  if (m.blocks) {
    m.flight.net = crossing(f);
    if (m.touches === 2 && f.y * s > 0) prepareBlock(m, m.flight);
  }
  if (f.serve && outside(f.contact.landing)) {
    m.flight.out = true;
    return;
  }
  if (m.bots[receiver] && f.y * s < 0) {
    const skill = profile(m, receiver);
    const reaction = f.strong
      ? 0.49 + Math.random() * 0.34
      : 0.12 + Math.random() * 0.26;
    // Let children start a rally before exposing gaps in the defence.
    let radius = f.serve
      ? m.easy
        ? 0.65
        : 1.25 + 0.9 * f.servePower
      : f.strong
        ? 2.35
        : 1.55;
    // Reading a fast, deep serve over the outside shoulder takes longer.
    // Only the real landing matters, never the server's intended target.
    let pressure = 0;
    if (f.serve && !skill.partner) {
      const landing = f.contact.landing;
      const corner =
        clamp((Math.abs(landing.x) - 2.2) / 1.35, 0, 1) *
        clamp((Math.abs(landing.y) - 6.1) / 1.45, 0, 1);
      radius += 2.5 * corner * (1 - f.servePower);
      pressure = 0.42 * f.servePower + corner * (0.48 + 0.45 * f.servePower);
    }
    const error = radius * Math.random() ** 2 * skill.spread;
    const angle = Math.random() * Math.PI * 2;
    // A spike into open sand forces a turn and a longer first step.
    // No random miss for a ball sent straight at the partner.
    const turn =
      skill.partner && f.strong
        ? clamp((dist(m.players[receiver], f) - 1.5) * 0.145, 0, 0.29)
        : 0;
    m.flight.defense = {
      reaction:
        skill.partner && !f.strong
          ? 0.08
          : (reaction + pressure) * skill.delay + turn,
      x: f.x + error * Math.cos(angle),
      y: f.y + error * Math.sin(angle),
    };
  }
}
// Commit once per pass, without tracking the attacker's cursor. A player
// may still block any low crossing by moving to the net manually.
function prepareBlock(m, f) {
  if (
    !m.blocks ||
    f.serve ||
    f.block ||
    f.front !== undefined ||
    Math.abs(f.y) > 2.6
  )
    return;
  f.front = -1;
  const j = 1 - (f.receiver % 2);
  const front = [j, j + 2].sort(
    (a, b) =>
      dist(m.players[a], { x: f.x, y: 0 }) -
      dist(m.players[b], { x: f.x, y: 0 }),
  )[0];
  if (!m.bots[front]) return;
  const attempt = m.easy ? 0.18 : [0.4, 0.62, 0.76][m.level];
  if (Math.random() >= attempt) return;
  f.front = front;
  f.cover = clamp(f.x * 0.79 + (Math.random() - 0.5) * 2.1, -3.7, 3.7);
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
  if (m.watch) {
    m.stats.blocks++;
    m.stats.teams[i % 2].blocks++;
  }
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
  const skill = profile(m, i);
  const locked = attackable && m.flight.receiver === i && m.flight.lock;
  if (attackable && !m.bots[i] && (m.touches === 2 || m.power[i] || locked)) {
    const strong = !!m.power[i];

    contact.landing = attackLanding(
      locked || attackTarget(contact, m.targets[i].x, strong),
      strong,
    );
    if (locked && outside(locked) && !strong) contact.powerTarget = locked;
    return placed(m, i, contact, strong);
  }
  const quick =
    attackable && m.touches === 1 && m.flight.receiver === i && m.flight.quick;
  if (!serve && (m.touches === 2 || quick) && m.bots[i]) {
    const strong = skill.spike > 0 && Math.random() < skill.spike;
    const target = quick || attack(m, i, skill);
    if (skill.miss && Math.random() < skill.miss)
      target.x = Math.sign(target.x || 1) * 4.45;
    return placed(m, i, { ...contact, landing: target }, strong);
  }
  m.events.push("hit");
  if (serve) {
    const aim = m.bots[i]
      ? botServe(m, i)
      : (serves.get(m) ?? serveAim({ x: 0, y: 6.45 }, i, 0, m.easy));
    serves.delete(m);
    m.touches = 0;
    m.power = [];
    return launch(m, i, serveFlight({ ...m.ball }, scatter(aim), aim.power));
  }
  m.touches++;
  const x = clamp(p.x, -3.5, 3.5);
  const y = s * (m.touches === 1 ? 2.5 : 1.4);
  const duration = m.touches === 2 && m.free[i ^ 2] ? 1.55 : 1.32;
  m.ball.z = 1.95;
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
// Time from the point to the next toss, including the normal celebration.
const watchBreak = 3.5;
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export function step(m, dt) {
  if (m.paused) return;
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
      if (scene.t >= finishAt) {
        m.scene = null;
        if (m.watch && m.phase === "ready")
          m.serveDelay = Math.max(0, watchBreak - scene.t);
      }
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
    if (m.serveDelay > 0) {
      m.serveDelay = Math.max(0, m.serveDelay - dt);
      if (m.serveDelay > 0) return;
    }
    if (m.phase === "ready" && m.ready.every(Boolean)) {
      m.started = true;
      m.note = "";
      m.scene = { type: "toss", t: 0 };
    }
    return;
  }
  const f = m.flight,
    b = m.ball;
  if (f.quick && f.t >= 0.5 && f.front === undefined && m.blocks)
    prepareBlock(m, f);
  m.players.forEach((p, i) => {
    const s = sign(i);
    let target = m.targets[i];
    if (m.bots[i]) {
      if (
        m.blocks &&
        attacking(m, f) &&
        f.y * s < 0 &&
        !m.bots[i ^ 2] &&
        Math.abs(m.players[i ^ 2].y) <= blockDepth
      )
        target = { x: -m.players[i ^ 2].x * 0.22, y: s * 4.4 };
      else if (i === f.front) target = { x: f.cover, y: s * 0.52 };
      else if (
        f.net &&
        f.t < f.net.time &&
        f.y * s > 0 &&
        Math.abs(p.y) <= blockDepth
      )
        target = p;
      else
        target =
          i === f.receiver && !f.out
            ? f.defense
              ? f.t < f.defense.reaction
                ? p
                : f.defense
              : f
            : { x: home(m, i) * 1.9, y: s * (s * f.y > 0 ? 2 : 4.6) };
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
    !(f.contact?.landing && outside(f.contact.landing)) &&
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
    const out = outside(b);
    point(
      m,
      out ? 1 - (m.last % 2) : Number(b.y > 0),
      out ? "Аут" : "Мяч на песке",
    );
  }
}
