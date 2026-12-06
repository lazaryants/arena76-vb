// The client draws this exact disc. Only the server samples it.
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
export function servePower(ms) {
  return clamp((ms - 200) / 800, 0, 1);
}
export function serveAim(target, seat, power, easy) {
  const radius = (0.65 + 0.8 * power) * (easy ? 0.6 : 1);
  const margin = easy ? radius : -0.45;
  const x = clamp(target.x, -4 + margin, 4 - margin);
  const depth = clamp(Math.abs(target.y), 2.8, 8 - margin);
  return { x, y: seat % 2 ? depth : -depth, power, radius };
}
export function scatter(aim) {
  const angle = Math.random() * 2 * Math.PI;
  const r = Math.sqrt(Math.random()) * aim.radius;
  return { x: aim.x + r * Math.cos(angle), y: aim.y + r * Math.sin(angle) };
}

// Solve the parabola backwards from the sand to the descending receive
// height. Short serves need a higher arc to clear the tape.
export function serveFlight(from, landing, power) {
  const u = from.y / (from.y - landing.y);
  const clearance = Math.sqrt(
    (2.55 - from.z * (1 - u)) / (4.905 * u * (1 - u)),
  );
  const total = Math.max(1.93 - 0.8 * power, clearance);
  const endZ = 1.95 - power;
  const v = 4.905 * total - from.z / total;
  const duration = (v + Math.sqrt(v * v + 19.62 * (from.z - endZ))) / 9.81;
  const k = duration / total;
  return {
    from,
    x: from.x + (landing.x - from.x) * k,
    y: from.y + (landing.y - from.y) * k,
    duration,
    total,
    endZ,
    serve: true,
    servePower: power,
    contact: { landing },
  };
}
