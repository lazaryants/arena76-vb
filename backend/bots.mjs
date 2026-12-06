// The original game remains the baseline. In solo play only the opposing
// pair gets the difficulty boost, leaving the player's partner familiar.
const profiles = [
  { speed: 4.25, delay: 1, spread: 1, spike: 0, miss: 0.125, options: 1 },
  {
    speed: 5.05,
    delay: 0.78,
    spread: 0.81,
    spike: 0.48,
    miss: 0.075,
    options: 3,
  },
  {
    speed: 5.6,
    delay: 0.66,
    spread: 0.72,
    spike: 0.72,
    miss: 0.035,
    options: 6,
  },
];
export function profile(m, i) {
  if (!m.level || m.easy) return profiles[0];
  const soloMate = !m.bots[i ^ 2] && m.bots[1 - (i % 2)] && m.bots[3 - (i % 2)];
  return profiles[soloMate ? 0 : m.level];
}
// A solo partner retains the usual pace, but uses the room's shot accuracy.
export function attackMiss(m) {
  return profiles[m.level].miss;
}
export function attack(m, i, skill) {
  const side = i % 2 ? 1 : -1,
    opponents = [m.players[1 - (i % 2)], m.players[3 - (i % 2)]];
  let best = -Infinity,
    target;
  for (let k = 0; k < skill.options; k++) {
    const x = Math.random() * 7.5 - 3.75,
      y = side * (1.4 + Math.random() * 6.25);
    const room = Math.min(
      ...opponents.map((p) => Math.hypot(x - p.x, y - p.y)),
    );
    const score = room + Math.random() * 0.75;
    if (score > best) {
      best = score;
      target = { x, y };
    }
  }
  return target;
}
