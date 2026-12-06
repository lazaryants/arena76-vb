import { attacking } from "./physics.mjs";
// Animation time is relative to contact. Negative values are preparation.
export function smooth(u) {
  u = Math.min(1, Math.max(0, u));
  return u * u * (3 - 2 * u);
}
export function stroke(m, f, incoming) {
  if (!incoming && f.serve) return "serve";
  const n = m.touches;
  if (incoming) return n === 0 ? "dig" : attacking(m, f) ? "attack" : "set";
  return n === 1 ? "dig" : n === 2 ? "set" : "attack";
}
// Shoulder, wrist and leg timing are visual only. At t=0 the palm stays
// at the original contact anchor, including the softer tip's lower reach.
function spikePose(t, right, strong) {
  const load = smooth((t + 0.43) / 0.14);
  const rise = smooth((t + 0.29) / 0.17);
  const swing = smooth((t + 0.125) / 0.125);
  const follow = smooth(t / (strong ? 0.16 : 0.22));
  const settle = smooth((t - 0.26) / 0.17);
  const mix = load * (1 - settle);
  const airborne = Math.max(0, 1 - (t / 0.26) ** 2);
  const extra = (strong ? 6 : 4) * airborne;
  const jump = airborne * (strong ? 30 : 21) + extra;
  const bend =
    12 * load * (1 - smooth((t + 0.29) / 0.085)) +
    9 * smooth((t - 0.22) / 0.075) * (1 - smooth((t - 0.295) / 0.135));
  const wind = rise * (1 - swing);
  const lean = right * mix * (6 * wind - 4 * swing - (strong ? 4 : 1) * follow);
  const twist = right * mix * (0.18 * wind - (strong ? 0.19 : 0.07) * follow);
  const arms = [];
  for (const d of [-1, 1]) {
    const hitting = d === right;
    // Both arms sweep back at take-off. The guide hand reaches first,
    // then drops as the hitting elbow leads the wrist over the shoulder.
    const ex = hitting
      ? 29 + 8 * rise - 16 * swing + 5 * follow
      : 27 - 3 * rise + 5 * swing;
    const ey = hitting
      ? -43 -
        31 * rise -
        11 * swing +
        (strong ? 29 : 16) * follow +
        extra * 0.55
      : -43 - 34 * rise + 27 * swing;
    const hx = hitting
      ? 38 - 12 * rise - 9 * swing - (strong ? 26 : -10) * follow
      : 36 - 23 * rise + 13 * swing;
    const hy = hitting
      ? -32 -
        (strong ? 28 : 47) * rise -
        (strong ? 49 : 30) * swing +
        (strong ? 70 : 37) * follow +
        extra
      : -32 - 69 * rise + 66 * swing;
    arms.push([
      d * 11 + twist * 22,
      -60,
      d * (21 + (ex - 21) * mix),
      -44 + (ey + 44) * mix,
      d * (24 + (hx - 24) * mix),
      -33 + (hy + 33) * mix,
    ]);
  }
  return {
    kind: "attack",
    mix,
    jump,
    bend,
    lean,
    shift: bend - jump,
    arms,
    twist,
    right,
    tuck: jump / 36,
    front: t > 0 && t < 0.34,
  };
}

export function pose(kind, t, right, side, strong = false) {
  if (kind === "attack") return spikePose(t, right, strong);
  const mix = smooth((t + 0.42) / 0.29) * smooth((0.42 - t) / 0.28);
  const jump = 0;
  const bend =
    kind === "dig"
      ? 15 * mix
      : kind === "set"
        ? 6 * mix * smooth(-t / 0.18)
        : 0;
  const follow = smooth(t / 0.22),
    swing = smooth((t + 0.16) / 0.16);
  const lean =
    mix * (kind === "dig" ? side * 7 : kind === "set" ? 0 : -right * 4);
  const shift = bend - jump;
  const arms = [];
  for (const d of [-1, 1]) {
    let ex = 21 * d,
      ey = -44,
      hx = 24 * d,
      hy = -33;
    if (kind === "dig") {
      ex = side * 16 + d * 9;
      ey = -51 + d * side * 2;
      hx = side * 31 + d * 3;
      hy = -43 - 11 * swing - 12 * follow;
    } else if (kind === "set") {
      ex = d * 26;
      ey = -78 - 6 * follow;
      hx = d * 9;
      hy = -97 - 10 * follow;
    } else if (kind === "serve") {
      if (d === right) {
        ex = d * (33 - 12 * swing + 8 * follow);
        ey = -76 - 9 * swing + 14 * follow;
        hx = d * (23 - 6 * swing + 18 * follow);
        hy = -61 - 48 * swing + 65 * follow;
      } else {
        ex = d * 29;
        ey = -74 + 24 * swing;
        hx = d * 26;
        hy = -95 + 60 * swing;
      }
    }
    arms.push([
      d * 11,
      -60,
      21 * d + (ex - 21 * d) * mix,
      -44 + (ey + 44) * mix,
      24 * d + (hx - 24 * d) * mix,
      -33 + (hy + 33) * mix,
    ]);
  }
  return { kind, mix, bend, jump, lean, shift, arms };
}
export function hand(kind, right, side, strong) {
  const p = pose(kind, 0, right, side, strong);
  const a = p.arms[0],
    b = p.arms[1],
    single = kind === "serve" || kind === "attack";
  const palm = right === 1 ? b : a;
  return [
    p.lean + (single ? palm[4] : (a[4] + b[4]) / 2),
    p.shift + (single ? palm[5] : (a[5] + b[5]) / 2) - 9,
  ];
}

// A single quadratic in screen space. Bound the apex rather than clipping
// individual samples, which would introduce a horizontal shelf near the HUD.
export function arc(start, end, duration, lift, top) {
  const [x0, y0] = start,
    [x1, y1] = end;
  const maxBend =
    (Math.sqrt(Math.max(0, y0 - top)) + Math.sqrt(Math.max(0, y1 - top))) ** 2;
  const bend = Math.min(4 * lift, maxBend);
  return (t) => {
    const u = t / duration;
    return [x0 + (x1 - x0) * u, y0 + (y1 - y0) * u - bend * u * (1 - u)];
  };
}

// Join the descending branch to the sand without bouncing back up.
export function descent(start, end, velocity, q) {
  const delta = end - start;
  if (!delta) return start;
  const slope = Math.max(0, Math.min(2, velocity / delta));
  return start + delta * q * (slope + (1 - slope) * q);
}
export function blockPose(time) {
  const p = pose("idle", 0, 1, 1);
  const lift = smooth((time + 0.24) / 0.2) * smooth((0.26 - time) / 0.21);
  p.mix = lift;
  p.jump = Math.max(0, 1 - (time / 0.23) ** 2) * 32;
  p.bend =
    7 *
    (smooth((time + 0.34) / 0.1) * smooth((-time - 0.14) / 0.1) +
      smooth((time - 0.14) / 0.1) * smooth((0.35 - time) / 0.11));
  p.shift = p.bend - p.jump;
  for (const a of p.arms) {
    const d = Math.sign(a[0]);
    const up = [d * 17, -84, d * 16, -108];
    up.forEach((v, i) => (a[i + 2] += (v - a[i + 2]) * lift));
  }
  return p;
}

// Advance by metres travelled. Opponents arrive in snapshots, so a duplicate
// render of the same sample must not restart the gait or invent a new step.
export function strideAt(state, pos, now, side) {
  const dx = (pos.x - state.x) * side,
    dy = (pos.y - state.y) * side;
  const dist = Math.hypot(dx, dy);
  if (!Number.isFinite(dist) || dist > 1.6 || now - state.time > 250) {
    Object.assign(state, {
      x: pos.x,
      y: pos.y,
      time: now,
      phase: 0,
      dx: 0,
      dy: 0,
      gait: 0,
    });
    return 0;
  }
  if (dist > 0.0001) {
    const speed = (dist * 1000) / Math.max(1, now - state.time);
    state.phase = (state.phase + dist * 2.55) % (Math.PI * 2);
    state.dx = dx / dist;
    state.dy = dy / dist;
    state.gait = Math.min(1, speed / 3.2);
    state.time = now;
    state.x = pos.x;
    state.y = pos.y;
  }
  return state.gait * (1 - smooth((now - state.time - 42) / 85));
}

export function runPose(state, amount) {
  const p = pose("idle", 0, 1, 1);
  const stride = Math.sin(state.phase) * amount;
  p.stride = stride;
  p.lift = Math.cos(state.phase) * amount;
  p.runX = state.dx;
  p.runY = state.dy;
  p.lean = state.dx * amount * 4;
  p.shift = -Math.abs(stride) * 3;
  for (const a of p.arms) {
    const d = Math.sign(a[0]);
    a[2] -= stride * d * state.dx * 5;
    a[3] -= amount * 3;
    a[4] -= stride * d * state.dx * 10;
    a[5] -= amount * 12 + stride * d * 9;
  }
  return p;
}
