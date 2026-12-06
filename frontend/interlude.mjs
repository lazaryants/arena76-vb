import { outside } from "./physics.mjs";
import { pose, smooth, hand } from "./motion.mjs";
export const clapAt = 0.96,
  returnAt = 1.25,
  finishAt = 2.18,
  serveAt = 0.88;
const blend = (a, b, k) => a + (b - a) * k;
function arm(p, d, coords, amount) {
  const a = p.arms[d === 1 ? 1 : 0];
  coords.forEach((v, k) => (a[k + 2] = blend(a[k + 2], v, amount)));
}
// All positions are relative to the server's feet, in sprite units.
export function service(right, t) {
  const p = pose("idle", 0, right, right);
  const lift = smooth(t / 0.22),
    wind = smooth((t - 0.16) / 0.4),
    swing = smooth((t - 0.61) / 0.27);
  p.mix = 0.05 + lift * 0.95;
  p.lean = -4 * right * swing;
  p.bend = 5 * Math.sin(Math.PI * lift) + 4 * Math.sin(Math.PI * wind);
  p.shift = p.bend;
  arm(
    p,
    -right,
    [-right * 20, -42 - 22 * lift, -right * (32 - 5 * lift), -55 - 31 * lift],
    1,
  );
  arm(
    p,
    -right,
    [-29 * right, -50, -26 * right, -35],
    smooth((t - 0.24) / 0.58),
  );
  arm(p, right, [33 * right, -76, 23 * right, -61], wind);
  arm(p, right, [21 * right, -85, 17 * right, -109], swing);
  const end = hand("serve", right, right, false);
  const u = Math.max(0, Math.min(1, (t - 0.22) / (serveAt - 0.22)));
  const ball =
    t <= 0.22
      ? [-right * (32 - 5 * lift), p.shift - 64 - 31 * lift]
      : [
          blend(-right * 27, end[0], u),
          blend(-95, end[1], u) - 4 * 44 * u * (1 - u),
        ];
  return { p, ball };
}
export function celebration(scene, targets, s, t) {
  const { from, team, double } = scene;
  const first = from[team].x <= from[team + 2].x ? team : team + 2;
  const players = [],
    motions = [];
  for (let i = 0; i < 4; i++) {
    const start = from[i],
      goal = targets[i],
      winner = i % 2 === team;
    const p = pose("idle", 0, 1, 1);
    p.mix = 1;
    let run = 0,
      distance = 0,
      direction = 0,
      depth = 0;
    if (winner) {
      const side = i === first ? -1 : 1,
        dir = -side * s;
      const meet = { x: 0.65 * side, y: (team ? -1 : 1) * 4.3 };
      const arrival = smooth((t - 0.05) / 0.8),
        exit = smooth((t - returnAt) / (finishAt - returnAt));
      const a = t < returnAt ? start : meet,
        b = t < returnAt ? meet : goal,
        k = t < returnAt ? arrival : exit;
      distance = Math.hypot(b.x - a.x, b.y - a.y);
      direction = ((b.x - a.x) * s) / (distance || 1);
      depth = ((b.y - a.y) * s) / (distance || 1);
      run = 4 * k * (1 - k) * Math.min(1, distance);
      players.push({
        x: blend(a.x, b.x, k),
        y:
          blend(a.y, b.y, k) +
          side * (t >= returnAt && side * goal.x < 0 ? 1.25 : 0.38) * run,
      });
      const raise = smooth((t - 0.57) / 0.39) * smooth((1.36 - t) / 0.32);
      const reach = 32.5 * dir;
      const spring = smooth((t - 0.61) / 0.14) * smooth((0.87 - t) / 0.12);
      const land = smooth((t - 1.09) / 0.09) * smooth((1.32 - t) / 0.14);
      p.jump = (double ? 15 : 10) * Math.max(0, 1 - ((t - clapAt) / 0.19) ** 2);
      p.bend = 6 * spring + 5 * land;
      p.shift = p.bend - p.jump;
      arm(p, dir, [25 * dir, -77, reach, -96], raise);
      if (double) {
        arm(p, -dir, [8 * dir, -51, reach, -72], raise);
        p.front = true;
      } else arm(p, -dir, [-26 * dir, -52, -34 * dir, -60], raise);
      // Recoil, then a quick raised fist on the way back to position.
      const cheer = smooth((t - clapAt) / 0.17) * smooth((1.52 - t) / 0.28);
      arm(p, dir, [31 * dir, -70, 26 * dir, -94], cheer);
      if (double) arm(p, -dir, [-27 * dir, -68, -22 * dir, -89], cheer);
      p.cheer = cheer;
      p.clap = dir;
      p.double = double;
      p.flash = Math.max(0, 1 - Math.abs(t - clapAt) / 0.14);
    } else {
      const k = smooth((t - 0.81) / 1.24),
        sad = smooth((t - 0.08) / 0.33) * smooth((1.07 - t) / 0.37);
      players.push({
        x: blend(start.x, goal.x, k),
        y: blend(start.y, goal.y, k),
      });
      p.bend = 6 * sad;
      p.shift = p.bend;
      p.lean = 3 * sad;
      p.slump = sad;
      for (const d of [-1, 1]) arm(p, d, [16 * d, -43, 15 * d, -22], sad);
      const regret = smooth((t - 0.09) / 0.27) * smooth((1.02 - t) / 0.36);
      p.nod = regret * Math.sin((t - 0.1) * 9);
      if (i < 2) {
        arm(p, 1, [30, -63, 13, -83], regret);
        p.front = true;
      } else {
        for (const d of [-1, 1]) arm(p, d, [28 * d, -57, 34 * d, -67], regret);
      }
      distance = Math.hypot(goal.x - start.x, goal.y - start.y);
      direction = ((goal.x - start.x) * s) / (distance || 1);
      depth = ((goal.y - start.y) * s) / (distance || 1);
      run = Math.min(1, distance) * 4 * k * (1 - k);
    }
    const phase = t * Math.min(23, 10 + distance * 2.8) + i * Math.PI;
    p.stride = run * Math.sin(phase);
    p.lift = run * Math.cos(phase);
    p.runX = direction;
    p.runY = depth;
    p.shift -= Math.abs(p.stride) * 3;
    for (const d of [-1, 1])
      arm(
        p,
        d,
        [22 * d, -45, 26 * d, -48 + 14 * p.stride * d],
        run * (1 - (p.cheer ?? 0)),
      );
    motions.push(p);
  }
  return { players, motions };
}

// The same snapshot that awarded the point survives the reset for serve.
// A net fault ends in mid-air and has no mark on the sand.
export function sandMark(scene, side, t) {
  if (scene?.type !== "point" || !(scene.ball?.z <= 0) || t >= 1) return null;
  const { x, y } = scene.ball;
  return {
    x: x * side,
    y: y * side,
    out: outside(scene.ball),
    opacity: 1 - smooth((t - 0.78) / 0.22),
  };
}
