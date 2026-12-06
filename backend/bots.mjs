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
const kids = {
  speed: 3.55,
  delay: 1.24,
  spread: 1.25,
  spike: 0,
  miss: 0.18,
  options: 1,
};
// A human's partner is reliable in defence but leaves the main attacking
// role to the player. Even a perfect read still requires running to the ball.
const partners = [
  { speed: 5.05, delay: 0.77, spike: 0, options: 1 },
  { speed: 5.45, delay: 0.66, spike: 0.08, options: 1 },
  { speed: 5.85, delay: 0.58, spike: 0.22, options: 2 },
  { speed: 6.15, delay: 0.52, spike: 0.32, options: 3 },
].map((p) => ({ ...p, partner: true, spread: 0, miss: 0 }));

export function profile(m, i) {
  if (m.bots[i] && !m.bots[i ^ 2]) return partners[m.easy ? 0 : m.level + 1];
  return m.easy ? kids : profiles[m.level];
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

// Take an occasional second ball only if a deep corner is open. A partner
// gives priority to a human waiting for a set.
export function quickAttack(m, i, f) {
  if (m.easy || !m.bots[i] || m.power[i ^ 2] || Math.abs(f.y) > 2.6)
    return null;
  const skill = profile(m, i);
  const p = m.players[i];
  if (Math.hypot(f.x - p.x, f.y - p.y) > skill.speed * (f.duration - 0.18))
    return null;
  const chance = [0.07, 0.15, 0.22][m.level] * (skill.partner ? 0.45 : 1);
  if (Math.random() >= chance) return null;
  const j = 1 - (i % 2),
    y = i % 2 ? 7.2 : -7.2;
  let gap = 2.8,
    target = null;
  for (const x of [-3.35, 3.35]) {
    const space = Math.min(
      ...[j, j + 2].map((k) =>
        Math.hypot(m.players[k].x - x, m.players[k].y - y),
      ),
    );
    if (space > gap) {
      gap = space;
      target = { x, y };
    }
  }
  return target;
}
