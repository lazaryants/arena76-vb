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

// More experienced servers aim deeper and hit faster. Even reliable
// partners have a small chance of missing a line on a risky serve.
export function botServe(m, i) {
  const partner = profile(m, i).partner;
  const tier = m.easy ? 0 : m.level + 1;
  const power = partner ? 0.12 + tier * 0.1 : [0.05, 0.24, 0.54, 0.78][tier];
  const radius = partner ? 0.45 : [0.75, 1.05, 0.83, 0.65][tier];
  const risk = partner ? 0.11 : [0.17, 0.46, 0.36, 0.29][tier];
  // With two robot pairs, vary the serve between a safe zone and a deep corner.
  if (m.watch && Math.random() < [0.28, 0.29, 0.4, 0.69][tier]) {
    const side = Math.random() < 0.5 ? -1 : 1;
    const depth = 7.6 - radius * 0.55;
    return {
      x: side * (3.75 - radius * 0.6),
      y: i % 2 ? depth : -depth,
      radius,
      power,
    };
  }
  let x = (Math.random() - 0.5) * 5.6,
    depth = 4 + Math.random() * 2.6;
  if (Math.random() < risk) {
    if (Math.random() < 0.5) x = Math.sign(x || 1) * (4 - radius * 0.55);
    else depth = 8 - radius * 0.55;
  }
  return { x, y: i % 2 ? depth : -depth, radius, power };
}
