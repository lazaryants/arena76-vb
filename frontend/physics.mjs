export const reach = 1.12;
export const speed = 8.5;
export function move(p, target, dt, rate = speed) {
  const dx = target.x - p.x,
    dy = target.y - p.y;
  const k = Math.min(1, (dt * rate) / (Math.hypot(dx, dy) || 1));
  p.x += dx * k;
  p.y += dy * k;
}
export function destination(msg, i) {
  return {
    x: Math.min(5, Math.max(-5, msg.x)),
    y: (i % 2 ? -1 : 1) * Math.min(9, Math.max(0.35, Math.abs(msg.y))),
  };
}
export function flightAt(f, t) {
  const u = t / f.duration;
  return {
    x: f.from.x + (f.x - f.from.x) * u,
    y: f.from.y + (f.y - f.from.y) * u,
    z:
      f.from.z +
      ((f.endZ ?? 1.95) - f.from.z) * u +
      4.905 * t * (f.duration - t),
  };
}
export function inZone(p, b) {
  return Math.hypot(p.x - b.x, p.y - b.y) < reach;
}
export function guide(m, seat) {
  const f = m?.flight;
  if (
    !f ||
    m.phase !== "live" ||
    f.t > f.duration ||
    f.y * (seat % 2 ? -1 : 1) <= 0
  )
    return null;
  const out = outside(f.contact?.landing ?? f);
  const mine = !out && f.receiver === seat && !m.bots[seat];
  return { mine, out, inside: mine && inZone(m.players[seat], f) };
}

// Aim relative to the pass, in world coordinates for either camera.
export function attackTarget(contact, cursorX, strong) {
  const offset = cursorX - contact.x;
  const weight = Math.min(1, Math.max(0, (Math.abs(offset) - 0.14) / 0.72));
  const edge = Math.sign(offset) * (strong ? 2.95 : 3.05);
  return {
    x: contact.x + (edge - contact.x) * weight,
    y: -Math.sign(contact.y) * (strong ? 3.65 : 5.1),
  };
}

// Include a strip of sand beyond the tapes. Touching a line is in.
export const outside = (p) =>
  Math.abs(p.x) > 4 + 1e-9 || Math.abs(p.y) > 8 + 1e-9;
export function landing(x, y, seat) {
  return {
    x: Math.max(-5, Math.min(5, x)),
    y: (seat % 2 ? 1 : -1) * Math.max(0.65, Math.min(9, Math.abs(y))),
  };
}

// A lob aimed beyond a tape falls just inside it. Keep deliberate line
// shots intact, and retain the raw cursor for switching to a power shot.
export function attackLanding(target, strong) {
  if (strong || !outside(target)) return target;
  return {
    x: Math.abs(target.x) > 4 ? Math.sign(target.x) * 3.65 : target.x,
    y: Math.abs(target.y) > 8 ? Math.sign(target.y) * 7.6 : target.y,
  };
}

// The ball may be blocked only on its first crossing after an attack.
export function crossing(f) {
  if (!f || f.serve || f.block || f.from.y * f.y >= 0) return null;
  const time = (f.duration * f.from.y) / (f.from.y - f.y);
  const b = flightAt(f, time);
  return Math.abs(b.x) <= 4 && b.z >= 2.43 && b.z <= blockTop
    ? { time, x: b.x, z: b.z }
    : null;
}
export const blockWidth = 0.74;
export const blockDepth = 1.05;
export const blockTop = 3.16;
export function netX(from, to) {
  return from.x + ((to.x - from.x) * from.y) / (from.y - to.y);
}
export function blocker(m, f) {
  if (!m.blocks || !f?.net) return -1;
  const i = f.y > 0 ? 0 : 1;
  return (
    [i, i + 2]
      .filter(
        (j) =>
          Math.abs(m.players[j].y) <= blockDepth &&
          Math.abs(m.players[j].x - f.net.x) <= blockWidth,
      )
      .sort(
        (a, b) =>
          Math.abs(m.players[a].x - f.net.x) -
          Math.abs(m.players[b].x - f.net.x),
      )[0] ?? -1
  );
}

// Only assist an overshoot. A deliberate target on the sand stays exact.
export function assistAim(raw, match, seat) {
  const x = Math.abs(raw.x),
    y = Math.abs(raw.y);
  if (!outside(raw) || x > 4.85 || y > 8.85) return raw;
  const target = {
    x: x > 4 ? Math.sign(raw.x) * 3.94 : raw.x,
    y: y > 8 ? Math.sign(raw.y) * 7.94 : raw.y,
  };
  if (!match.blocks || !match.flight) return target;
  const from = match.flight;
  const team = 1 - (seat % 2);
  const defenders = [team, team + 2]
    .map((i) => match.players[i])
    .filter((p) => Math.abs(p.y) <= blockDepth);
  const clear = (p) =>
    defenders.every((d) => Math.abs(netX(from, p) - d.x) > blockWidth + 0.04);
  if (clear(target)) return target;
  // Search along the same tape, starting with the nearest gap.
  for (let k = 1; k <= 16; k++) {
    for (const offset of [-k * 0.1, k * 0.1]) {
      const p =
        x > 4
          ? { x: target.x, y: target.y + offset }
          : { x: target.x + offset, y: target.y };
      if (
        Math.abs(p.y) >= 0.65 &&
        Math.abs(p.y) <= 7.94 &&
        p.y * target.y > 0 &&
        Math.abs(p.x) <= 3.94 &&
        clear(p)
      )
        return p;
    }
  }
  return target;
}

export function attacking(m, f) {
  return (
    m.touches === 2 ||
    (m.touches === 1 && !!(m.power[f.receiver] || f.lock || f.quick))
  );
}
