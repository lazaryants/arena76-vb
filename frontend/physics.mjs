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
  const out = Math.abs(f.x) > 4 || Math.abs(f.y) > 8;
  const mine = !out && f.receiver === seat && !m.bots[seat];
  return { mine, out, inside: mine && inZone(m.players[seat], f) };
}
