import { celebration, service, serveAt, sandMark } from "./interlude.mjs";
import { kit, skinFor } from "./kit.mjs";
import {
  blockPose,
  strideAt,
  runPose,
  descent,
  arc,
  pose,
  hand,
  stroke,
  smooth,
} from "./motion.mjs";
import {
  outside,
  attackLanding,
  blockTop,
  blockDepth,
  attacking,
  blockWidth,
  netX,
  blocker,
  attackTarget,
  guide,
  reach,
  flightAt,
} from "./physics.mjs";
const canvas = document.querySelector("canvas"),
  ctx = canvas.getContext("2d"),
  bg = document.createElement("canvas"),
  net = document.createElement("canvas");
let c, w, h, unit, Y, X, seed;
function random() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 4294967296;
}
function oval(x, y, a, b, color, angle = 0) {
  c.beginPath();
  c.ellipse(x, y, a, b, angle, 0, Math.PI * 2);
  c.fillStyle = color;
  c.fill();
}
function line(points, color, width = 1, fill = false) {
  c.beginPath();
  for (let i = 0; i < points.length; i += 2) c.lineTo(points[i], points[i + 1]);
  if (fill) {
    c.fillStyle = color;
    c.fill();
  } else {
    c.strokeStyle = color;
    c.lineWidth = width;
    c.stroke();
  }
}
function sky(y, end, ...colors) {
  let g = c.createLinearGradient(0, y, 0, end);
  colors.forEach((v, i) => g.addColorStop(i / (colors.length - 1), v));
  c.fillStyle = g;
  c.fillRect(0, y, w, end - y);
}
const scale = (y) => unit * (1 + 0.038 * y);
function surface(el) {
  el.width = canvas.width;
  el.height = canvas.height;
  c = el.getContext("2d");
  c.scale(el.width / w, el.height / h);
}
function landscape() {
  seed = 76;
  surface(bg);
  sky(0, h * 0.15, "#55baf1", "#b7edff", "#fff6d9");
  for (let j = 0; j < 10; j++) {
    let x = random() * w,
      y = random() * h * 0.08 + h * 0.035;
    for (let k = 0; k < 8; k++)
      oval(x + random() * 90, y, random() * 34, random() * 10, "#ffffff55");
  }
  sky(0.15 * h, h * 0.235, "#128eb8", "#2bd2d0", "#91eee1", "#ffffed");
  for (let side of [0, 1]) {
    c.save();
    c.translate(side * w, 0);
    c.scale(side ? -1 : 1, 1);
    for (let j = 0; j < 2; j++) {
      let pts = [0, h * 0.156];
      for (let i = 0; i <= 35; i++) {
        let u = i / 35;
        pts.push(
          w * u * (j ? 0.22 : 0.34),
          h *
            (0.155 -
              (1 - u) *
                (0.058 + 0.011 * Math.sin(11 * u + j * 6) + 0.004 * random()) +
              j * 0.009),
        );
      }
      line(pts, j ? "#308797" : "#6cb5c1", 1, true);
    }
    c.restore();
  }
  for (let i = 0; i < 350; i++)
    oval(
      random() * w,
      h * (0.16 + 0.07 * random()),
      1 + random() * 15,
      0.6,
      "#ffffff85",
    );
  for (let x of [0.285 * w, 0.76 * w]) {
    const y = 0.18 * h;
    line([x, y, x, y - 23, x - 12, y - 1], "#ffffff", 1, true);
    line([x + 2, y, x + 2, y - 15, x + 10, y], "#fff7df", 1, true);
    line([x - 12, y + 2, x + 11, y + 2], "#146286", 2);
  }
  sky(0.23 * h, h, "#ffeabd", "#ffda94", "#ffdf9f", "#f9c279");
  for (let i = 0; i < 17000; i++) {
    let y = random(),
      x = random() * w;
    oval(
      x,
      h * (0.23 + 0.77 * y),
      (0.3 + random() ** 5 * 4) * (0.6 + y),
      0.3 + 0.6 * y,
      random() < 0.55 ? "#bd712624" : "#fff7d365",
      -0.12,
    );
  }
  // The surf, sand ripples and footprints are baked into the background.
  for (let j = 0; j < 3; j++) {
    const pts = [];
    for (let x = 0; x <= w + 3; x += 3)
      pts.push(
        x,
        h *
          (0.222 +
            j * 0.004 +
            0.002 * Math.sin(x / 33) +
            0.0018 * Math.sin(x / 12 + j)) +
          random() * 1.5,
      );
    line(pts, j === 2 ? "#ffffffdb" : "#ffffff8a", 1.4 + j * 0.65);
  }
  for (let j = 0; j < 670; j++) {
    let x = random() * w,
      y = (0.245 + 0.75 * random()) * h;
    const length = 3 + random() * random() * 32;
    c.beginPath();
    c.moveTo(x, y);
    c.quadraticCurveTo(x + length * 0.5, y + 2, x + length, y - 1);
    c.strokeStyle = j % 2 ? "#fff5d749" : "#c7803020";
    c.lineWidth = 0.6 + random();
    c.stroke();
  }
  for (let side of [-1, 1]) {
    for (let j = 0; j < 17; j++) {
      const t = j / 17;
      c.save();
      c.translate(
        w * (0.5 + side * (0.36 + 0.067 * t + 0.02 * Math.sin(6 * t))) +
          (j % 2 ? 6 : -6),
        h * (0.4 + 0.58 * t),
      );
      const k = 0.45 + t * 0.65;
      c.scale(k, k);
      c.rotate(side * 0.29 + (j % 2 ? 0.15 : -0.15));
      oval(0, 4, 3.6, 4.7, "#b16c2e33");
      oval(0, -3, 4.6, 4.5, "#b16c2e30");
      for (let n = 0; n < 5; n++)
        oval(-4 + n * 2, -8 + Math.abs(2 - n) * 0.55, 1, 1.15, "#af632b40");
      oval(-0.4, 6, 2.8, 1, "#ffefc760");
      c.restore();
    }
  }
  for (let side of [0, 1]) {
    c.save();
    c.translate(side * w, 0);
    c.scale(side ? -1 : 1, 1);
    c.translate(0.07 * w, 0.29 * h);
    c.scale(Math.min(1, w / 800), Math.min(1, h / 600));
    oval(8, 1, 63, 7, "#b87a3a55");
    line([0, 0, -6, -47], "#785343", 3);
    for (let i = 0; i < 6; i++) {
      let x = -62 + i * 19;
      line(
        [
          -6,
          -61,
          x,
          -32 + Math.abs(i - 3) * 2,
          x + 19,
          -32 + Math.abs(i - 2) * 2,
        ],
        i % 2 ? "#fffdfa" : side ? "#028bd4" : "#ff6536",
        1,
        true,
      );
    }
    // A pair of striped beach chairs under the canopy.
    for (const cx of [-29, 23]) {
      c.save();
      c.translate(cx, 3);
      oval(5, 1, 18, 2.5, "#91470c30");
      line(
        [-10, -17, -6, -5, 9, -5, 6, -17],
        side ? "#077fbd" : "#e95b39",
        1,
        true,
      );
      for (let k = 0; k < 4; k++)
        line([-8 + k * 4, -17, -5 + k * 4, -5], "#fff5d8", 1.9);
      line([-11, -18, -6, -5, 13, -4], "#fff9ec", 2);
      line([6, -18, 10, -5, 6, 1], "#ae723a", 1.6);
      line([-6, -5, -10, 1], "#ae723a", 1.6);
      c.restore();
    }
    for (let i = 0; i < 6; i++)
      oval(
        -52.5 + 19 * i,
        -32 + Math.abs(i - 2.5) * 2,
        9.6,
        3.5,
        i % 2 ? "#fff8e4" : side ? "#076aaa" : "#df4b25",
      );
    c.restore();
  }
  for (let side of [0, 1]) {
    c.save();
    c.translate(side * w, 0);
    c.scale(side ? -1 : 1, 1);
    for (let j = 0; j < 7; j++) {
      let len = w * (0.075 + 0.095 * random()),
        dy = h * (j * 0.027 - 0.043);
      for (let k = 0; k < 42; k++) {
        let t = k / 42,
          x = len * t,
          y = dy * t * t + 4;
        line(
          [
            x,
            y,
            x + len * 0.045,
            y + dy * 0.07,
            x + len * 0.085,
            y + (0.22 + Math.sin(t * 3)) * h * 0.042,
          ],
          j % 2 ? "#146756" : "#268055",
          1,
          true,
        );
      }
    }
    c.restore();
  }
  let edge = [
    X(-4, -8),
    Y(-8),
    X(4, -8),
    Y(-8),
    X(4, 8),
    Y(8),
    X(-4, 8),
    Y(8),
    X(-4, -8),
    Y(-8),
  ];
  line(edge, "#ffefbb28", 1, true);
  line(edge, "#bb78394a", 6);
  line(edge, "#0967c7", Math.max(3, unit * 0.052));
  for (let i of [-4.65, 4.65])
    line(
      [X(i, 0), Y(0), X(i + 0.68, 0), Y(0) + 0.043 * h],
      "#a9654040",
      unit * 0.15,
    );
  line(edge, "#50b6ff", Math.max(0.65, unit * 0.012));
  for (const x of [-4, 4])
    for (const y of [-8, 8]) {
      const radius = scale(y) * 0.046;
      oval(X(x, y), Y(y), radius, radius * 0.75, "#06449b");
      oval(X(x, y), Y(y), radius * 0.48, radius * 0.39, "#dbeaf7");
    }
  for (let k = 0; k < 3; k++)
    line(
      [
        X(-4.5, 0) + k * 3,
        Y(0) + unit * 0.44 + k * 3,
        X(4.5, 0) + k * 3,
        Y(0) + unit * 0.44 + k * 3,
      ],
      "#a6671e12",
      2,
    );
  surface(net);
  const y = Y(0),
    top = y - unit * 2.43,
    left = X(-4.65, 0),
    right = X(4.65, 0);
  for (let i = -44; i <= 44; i++) {
    let x = X(i / 10, 0);
    line([x, top, x, top + unit], "#18395299", 0.85);
  }
  for (let j = 0; j <= 10; j++)
    line(
      [X(-4.4, 0), top + (j * unit) / 10, X(4.4, 0), top + (j * unit) / 10],
      "#18395299",
      0.85,
    );
  for (let z of [top, top + unit])
    line([left, z, right, z], "#fff", unit * 0.075);
  for (let i of [-1, 1]) {
    let x = X(4.65 * i, 0);
    line([x, y, x, top - unit * 0.14], "#0a488b", unit * 0.16);
    line([x - 1, y - 2, x - 1, top - unit * 0.14], "#097bce", unit * 0.1);
    const pad = unit * 0.24;
    const shade = c.createLinearGradient(x - pad / 2, 0, x + pad / 2, 0);
    shade.addColorStop(0, "#0357a4");
    shade.addColorStop(0.33, "#168bd9");
    shade.addColorStop(1, "#063e85");
    c.fillStyle = shade;
    c.beginPath();
    c.roundRect(x - pad / 2, top + 0.4 * unit, pad, y - top - 0.4 * unit, 3);
    c.fill();
    for (const dy of [0.53, 2.26])
      line(
        [x - pad / 2, top + unit * dy, x + pad / 2, top + unit * dy],
        "#6ccfff",
        1.5,
      );
    if (unit >= 40) {
      c.save();
      c.translate(x, top + unit * 1.41);
      c.rotate(-Math.PI / 2);
      c.fillStyle = "#ffffff";
      c.textAlign = "center";
      c.font = "italic 900 " + unit * 0.145 + "px Arial";
      c.fillText("АРЕНА76", 0, unit * 0.05);
      c.restore();
    }
    oval(x, y, pad * 0.9, pad * 0.19, "#ce8d4766");
    for (let k = 0; k < 8; k++)
      line(
        [
          X(i * 4, 0),
          top - (unit * k) / 10,
          X(i * 4, 0),
          top - (unit * (k + 1)) / 10,
        ],
        k % 2 ? "white" : "#eb463a",
        3,
      );
  }
}
const stills = new Map();
// Keep at most two 12-frame cycles per player. Reverse the phase for
// opposite travel while keeping the same foot lifted.
const cycles = [];
const frames = 12;
function running(state) {
  const across = Math.abs(state.dx) > Math.abs(state.dy);
  const sign = Math.sign(across ? state.dx : state.dy);
  const frame = Math.round((sign * state.phase * frames) / (2 * Math.PI));
  return {
    cycle: ((frame + frames) % frames) + (across ? 0 : frames),
    mix: 1,
  };
}
function sprite(i, girl, back, cycle) {
  const id = i * 4 + Number(girl) * 2 + Number(back);
  const run = cycle != null;
  if (run && cycles[i]?.id !== id) cycles[i] = { id, images: new Map() };
  const cache = run ? cycles[i].images : stills;
  const key = run ? cycle : id;
  if (!cache.has(key)) {
    const layer = document.createElement("canvas");
    layer.width = run ? 160 : 192;
    layer.height = run ? 228 : 342;
    const previous = c;
    try {
      c = layer.getContext("2d");
      const ratio = run ? 2 : 3;
      c.scale(ratio, ratio);
      c.translate(run ? 40 : 32, 106);
      c.lineCap = c.lineJoin = "round";
      const p = run
        ? runPose(
            {
              phase: ((cycle % frames) * 2 * Math.PI) / frames,
              dx: Number(cycle < frames),
              dy: Number(cycle >= frames),
            },
            1,
          )
        : rest;
      if (run) p.lean = 0;
      body(i, girl, back, p);
      cache.set(key, layer);
    } finally {
      c = previous;
    }
  }
  return cache.get(key);
}
function body(i, girl, back, motion) {
  const [skin, light] = skinFor(i);
  const accent = i % 2 ? "#ffbe76" : "#68e7ff";
  c.translate(motion.stepX ?? 0, motion.stepY ?? 0);
  for (const d of [-1, 1]) {
    const step = (motion.stride ?? 0) * d;
    const lift = Math.max(0, (motion.lift ?? motion.stride ?? 0) * d);
    const lateral = (motion.runX ?? 0) * step;
    const tuck = (motion.tuck ?? 0) * (motion.right === d ? 1 : 0.55);
    const footX = d * (17 + motion.bend * 0.48 - 10 * tuck) + lateral * 12;
    const foot =
      -3 - motion.jump - tuck * 12 - lift * 11 + step * (motion.runY ?? 0) * 5;
    const thigh = d * (14 + motion.bend * 0.72) + lateral * 6;
    const knee = -20 + motion.bend * 0.38 - motion.jump - tuck * 4 - lift * 6;
    const hip = d * 7 + motion.lean,
      waist = -35 + motion.shift;
    line(
      [hip, waist, thigh, knee, footX, foot, footX + d * 4, foot + 1],
      skin,
      9,
    );
    line([hip, waist, thigh, knee - 1, footX, foot - 2], light, 5);
    line(
      [hip, -40 + motion.shift, hip * 0.52 + thigh * 0.48, -29 + motion.shift],
      girl ? (i % 2 ? "#a71a3c" : "#06489c") : "#112d51",
      girl ? 13 : 15,
    );
  }
  for (const d of [-1, 1]) {
    const x = d * 7 + motion.lean,
      tip =
        x * 0.52 +
        d *
          (14 +
            motion.bend * 0.72 +
            (motion.runX ?? 0) * (motion.stride ?? 0) * 6) *
          0.48;
    line(
      [x + d * 5, -39 + motion.shift, tip + d * 5, -29 + motion.shift],
      accent,
      1.6,
    );
    if (girl)
      line(
        [tip - d * 4, -25 + motion.shift, tip + d * 5, -28 + motion.shift],
        "#fff",
        1.7,
      );
  }
  c.translate(motion.lean, motion.shift);
  function arms() {
    for (const a of motion.arms) {
      line(a, skin, 9);
      line(
        a.map((v, k) => (k % 2 ? v - 1 : v)),
        light,
        6,
      );
      oval(a[4], a[5], 5, 5.6, light);
    }
  }
  const frontArms =
    (!back && motion.front) ||
    (!back && motion.kind === "dig" && motion.mix > 0.1);
  if (!frontArms) arms();
  c.save();
  if (motion.twist) {
    c.translate(0, -38);
    c.transform(1, 0, -motion.twist, 1, 0, 0);
    c.translate(0, 38);
  }
  if (motion.slump) {
    c.translate(0, -38);
    c.rotate(motion.slump * 0.14 + (motion.nod ?? 0) * 0.1);
    c.scale(1, 1 - 0.08 * motion.slump);
    c.translate(0, 38);
  }
  c.drawImage(kit(i, girl, back), -32, -110, 64, 80);
  c.restore();
  if (frontArms) arms();
  if (motion.flash > 0 && motion.clap === 1) {
    c.save();
    c.globalAlpha = motion.flash;
    for (const y of motion.double ? [-96, -72] : [-96]) {
      for (const a of [-2.45, -1.57, -0.69, 0.55, 2.59]) {
        const dx = Math.cos(a),
          dy = Math.sin(a);
        line(
          [32.5 + dx * 8, y + dy * 8, 32.5 + dx * 14, y + dy * 14],
          "#fff",
          3,
        );
        line(
          [32.5 + dx * 8, y + dy * 8, 32.5 + dx * 14, y + dy * 14],
          "#ffae00",
          1.5,
        );
      }
    }
    c.restore();
  }
}
function player(x, y, i, me, back, motion, active, girl, label, arrow, pulse) {
  c.save();
  c.translate(X(x, y), Y(y));
  const size = scale(y) / 50;
  c.scale(size, size);
  c.lineCap = "round";
  c.lineJoin = "round";
  const shade = 1 - (motion.tuck ?? 0) * 0.28;
  oval(13, 1, 32 * shade, 6 * shade, "#8f55254a", 0.1);
  if (me || active) {
    c.beginPath();
    c.ellipse(0, 0, 27, 9, 0, 0, Math.PI * 2);
    if (me) {
      c.strokeStyle = "#064bb4";
      c.lineWidth = 6;
      c.stroke();
    }
    c.strokeStyle = me ? "white" : "#ffb600";
    c.lineWidth = 3;
    c.stroke();
  }
  if (motion === rest) c.drawImage(sprite(i, girl, back), -32, -106, 64, 114);
  else if (motion.cycle != null) {
    c.drawImage(sprite(i, girl, back, motion.cycle), -40, -106, 80, 114);
  } else body(i, girl, back, motion);
  if (me && label) {
    const zoom = Math.max(1, 0.89 / size) * (1.08 - 0.08 * Math.cos(pulse * Math.PI / 300));
    c.translate(0, -97);
    c.scale(zoom, zoom);
    c.translate(0, 97);
    c.fillStyle = "#075ad7";
    c.beginPath();
    c.roundRect(-22, -123, 44, 21, 9);
    c.fill();
    c.font = "bold 13px Arial";
    c.fillStyle = "white";
    c.textAlign = "center";
    c.fillText("Вы", 0, -108);
    line([-5, -103, 5, -103, 0, -97], "#075ad7", 1, true);
  } else if (me && arrow) {
    c.translate(0, -100 - (motion.jump ?? 0));
    const zoom = Math.max(1, 0.85 / size);
    c.scale(zoom, zoom);
    line([-12, -12, 12, -12, 0, 2], "white", 1, true);
    line([-8, -10, 8, -10, 0, -1], "#064bb4", 1, true);
  }
  c.restore();
}
function projected(b, s) {
  const y = b.y * s;
  return [
    X(b.x * s, y),
    Math.max(
      Math.min(86, h * 0.18),
      Y(y) - scale(y) * (Math.min(b.z, 2.43) + Math.max(0, b.z - 2.43) * 0.35),
    ),
  ];
}
const rest = pose("idle", 0, 1, 1);
const gaitStates = Array.from({ length: 4 }, () => ({}));
// A block creates a new flight before the attacker has landed. Retain
// only the pose clock, never a position or a movement target.
let landingAfterBlock = null;
function animation(m, f, s, ps) {
  const motions = Array(4).fill(rest);
  if (!f || m.phase !== "live") {
    landingAfterBlock = null;
    return { motions };
  }
  if (!f.block) {
    landingAfterBlock =
      f.net && stroke(m, f, false) === "attack"
        ? { seat: m.last, time: f.net.time, strong: !!f.strong }
        : null;
  }
  const ends = [];
  for (const incoming of [false, true]) {
    const i = incoming ? f.receiver : m.last;
    const p = ps[i],
      time = incoming ? f.t - f.duration : f.t;
    const point = incoming ? f : (f.visualOrigin ?? f.from);
    const distance = Math.hypot(p.x - point.x, p.y - point.y);
    const kind = stroke(m, f, incoming),
      right = i % 2 === 0 ? s : -s;
    const strong = incoming ? !!m.power[i] : !!f.strong;
    const [dx, dy] = hand(kind, right, right, strong);
    const y = point.y * s,
      size = scale(y) / 50;
    // Anchor to the pass, never to the running receiver. Keep the dig to the
    // side of the torso but limit its lateral offset over the sand.
    const anchor = [
      X(point.x * s, y) +
        dx * size * (f.total && incoming ? 0 : kind === "dig" ? 0.65 : 1),
      Y(y) + dy * size,
    ];
    ends.push(anchor);
    if (time < -0.43 || time > 0.43 || distance > 1.85) continue;
    const motion = pose(kind, time, right, right, strong);
    const weight =
      smooth(1 - Math.abs(time) / (incoming ? 0.31 : 0.085)) *
      smooth((1.6 - distance) / 0.48);
    const py = p.y * s,
      k = scale(py) / 50;
    const shiftX = (anchor[0] - X(p.x * s, py)) / k - dx,
      shiftY = (anchor[1] - Y(py)) / k - dy;
    motion.stepX = Math.max(-38, Math.min(38, shiftX)) * weight;
    motion.stepY = Math.max(-18, Math.min(18, shiftY)) * weight;
    motions[i] = motion;
  }
  const defend = blocker(m, f);
  if (f.block) {
    ends[0] = [X(f.from.x * s, 0), Y(0) - unit * 2.8];
    motions[m.last] = f.t < 0.35 ? blockPose(f.t) : rest;
    if (landingAfterBlock) {
      const { seat, time, strong } = landingAfterBlock;
      const right = seat % 2 ? -s : s;
      if (time + f.t < 0.43 && motions[seat] === rest)
        motions[seat] = pose("attack", time + f.t, right, right, strong);
    }
  }
  if (defend >= 0 && f.t <= f.net.time) {
    const dt = f.t - f.net.time;
    if (dt > -0.35) motions[defend] = blockPose(dt);
    const touch = [X(f.net.x * s, 0), Y(0) - unit * 2.8];
    const curve = arc(
      ends[0],
      touch,
      f.net.time,
      0.24 * unit,
      Math.min(86, h * 0.18),
    );
    return {
      motions,
      screen: (time) => curve(Math.min(time, f.net.time)),
      stop: f.net.time,
    };
  }
  const [a, b] = ends;
  const top = Math.min(86, h * 0.18);
  // Keep the ball above the tape when crossing it in either view.
  const u = f.from.y / (f.from.y - f.y);
  let lift = unit * 1.22625 * f.duration ** 2 * 0.62;
  if (u > 0 && u < 1 && flightAt(f, u * f.duration).z >= 2.43) {
    const tape = Y(0) - unit * 2.58;
    lift = Math.max(
      lift,
      (a[1] * (1 - u) + b[1] * u - tape) / (4 * u * (1 - u)),
    );
  }
  const curve = arc(a, b, f.duration, lift, top);
  function screen(t) {
    if (t <= f.duration) {
      const pos = curve(t);
      if (f.total) {
        const world = flightAt(f, t);
        const offset = a[0] - X(f.from.x * s, f.from.y * s);
        pos[0] =
          X(world.x * s, world.y * s) + offset * (1 - smooth(t / f.duration));
      }
      return pos;
    }
    // A missed ball continues down to its true point on the sand.
    const v = ((f.endZ ?? 1.95) - f.from.z) / f.duration - 4.905 * f.duration;
    const fall =
      (2 * (f.endZ ?? 1.95)) /
      (Math.sqrt(v * v + 19.62 * (f.endZ ?? 1.95)) - v);
    const q = Math.min(1, (t - f.duration) / fall);
    const ground = flightAt(f, f.duration + fall);
    const gy = ground.y * s;
    const bWorld = f.total && flightAt(f, Math.min(t, f.total));
    const prev = curve(f.duration - 0.001);
    return [
      f.total
        ? X(bWorld.x * s, bWorld.y * s)
        : descent(b[0], X(ground.x * s, gy), (b[0] - prev[0]) * fall * 1000, q),
      descent(b[1], Y(gy), (b[1] - prev[1]) * fall * 1000, q),
    ];
  }
  return { motions, screen };
}
function trajectory(f, screen) {
  const points = [];
  for (let i = 0; i <= 40; i++) {
    const t = f.t + ((f.duration - f.t) * i) / 40;
    points.push(...screen(t));
  }
  c.save();
  c.lineCap = "round";
  c.setLineDash([4, 8]);
  line(points, "#143357bb", 5);
  line(points, f.strong ? "#ffb220" : "white", 2.5);
  c.restore();
}
function target(f, s, g, screen) {
  // If no reception is possible, mark the actual out rather than the
  // earlier point where an in-bounds serve would have been playable.
  const mark = g.out && f.serve ? (f.contact?.landing ?? f) : f;
  const x = mark.x * s,
    y = mark.y * s,
    px = X(x, y),
    py = Y(y);
  const color = g.out
    ? "#ba3030"
    : g.inside
      ? "#00804b"
      : g.mine
        ? "#ce5200"
        : "#185198";
  c.save();
  c.beginPath();
  for (let i = 0; i <= 64; i++) {
    const a = (i * Math.PI) / 32,
      r = g.mine ? reach : 0.49,
      yy = y + r * Math.sin(a);
    c.lineTo(X(x + r * Math.cos(a), yy), Y(yy));
  }
  c.closePath();
  c.fillStyle = g.inside ? "#00cf7460" : g.mine ? "#ff931755" : color + "22";
  c.fill();
  c.lineWidth = 5;
  c.strokeStyle = "white";
  c.stroke();
  c.strokeStyle = color;
  c.lineWidth = 3;
  c.stroke();
  const end = screen(f.duration);
  c.setLineDash([3, 5]);
  line([...end, px, py], color, 2);
  c.setLineDash([]);
  oval(...end, 5, 5, color);
  for (const width of [5, 2.5]) {
    line([px - 9, py, px + 9, py], width === 5 ? "white" : color, width);
    line([px, py - 9, px, py + 9], width === 5 ? "white" : color, width);
  }
  c.restore();
}
// The rotating panels and stationary highlight are separate cached layers.
function ballLayer(light) {
  const layer = document.createElement("canvas");
  layer.width = layer.height = 160;
  const g = layer.getContext("2d");
  g.translate(80, 80);
  const disc = (r, color) => {
    g.beginPath();
    g.arc(0, 0, r, 0, 2 * Math.PI);
    g.fillStyle = color;
    g.fill();
  };
  if (light) {
    const shade = g.createRadialGradient(-26, -32, 1, -13, -14, 85);
    shade.addColorStop(0, "#ffffffd4");
    shade.addColorStop(0.34, "#ffffff20");
    shade.addColorStop(0.62, "#ffffff00");
    shade.addColorStop(1, "#031c548f");
    disc(65, shade);
  } else {
    disc(79, "#ffffff");
    disc(73, "#102744");
    disc(65, "#fffefa");
    g.clip();
    for (let i = 0; i < 3; i++) {
      g.rotate((Math.PI * 2) / 3);
      const panel = new Path2D(
        "M0 0 Q-12 -45 2 -69 Q56 -64 68 -12 Q31 -26 0 0Z",
      );
      g.fillStyle = i === 1 ? "#0454ce" : "#ffbe00";
      g.fill(panel);
      g.strokeStyle = "#10315a";
      g.lineWidth = 2.1;
      g.stroke(panel);
      g.strokeStyle = "#10315a99";
      g.stroke(new Path2D("M0 0 Q16 -41 39 -57"));
    }
  }
  return layer;
}
const panels = ballLayer(false),
  sheen = ballLayer(true);
function ballRadius(y) {
  return Math.max(11, scale(y) * 0.205);
}
function ball(x, y, z, visual) {
  const r = ballRadius(y),
    [px, py] = visual ?? projected({ x, y, z }, 1);
  oval(px, Y(y), r * 0.85, r * 0.31, "#593b247a");
  c.save();
  c.translate(px, py);
  c.rotate(x + y);
  c.drawImage(panels, -r, -r, 2 * r, 2 * r);
  c.restore();
  c.drawImage(sheen, px - r, py - r, 2 * r, 2 * r);
}

function serveDisc(aim, s) {
  const x = aim.x * s,
    y = aim.y * s,
    r = aim.radius;
  const risk = Math.abs(x) + r > 4.000001 || Math.abs(y) + r > 8.000001;
  const color = risk ? "#c92335" : "#0057ba";
  c.save();
  c.beginPath();
  for (let j = 0; j <= 64; j++) {
    const a = (j * Math.PI) / 32,
      depth = y + r * Math.sin(a);
    c.lineTo(X(x + r * Math.cos(a), depth), Y(depth));
  }
  c.closePath();
  c.fillStyle = risk ? "#ed253438" : "#0275e338";
  c.fill();
  c.lineWidth = 5;
  c.strokeStyle = "white";
  c.stroke();
  c.lineWidth = 2.5;
  c.strokeStyle = color;
  c.stroke();
  const px = X(x, y),
    py = Y(y);
  oval(px, py, 6, 6, "white");
  oval(px, py, 3.8, 3.8, color);
  for (const d of [-1, 1]) {
    line([px + d * 6, py, px + d * 13, py], color, 2);
    line([px, py + d * 6, px, py + d * 13], color, 2);
  }
  c.restore();
}

function drawSandMark(mark, t) {
  const { x, y, out, opacity } = mark;
  const px = X(x, y),
    py = Y(y);
  const r = Math.max(12, scale(y) * 0.32);
  const color = out ? "#ce1634" : "#007650";
  c.save();
  c.globalAlpha = opacity;
  if (px < 0 || px > w || py < 0 || py > h) {
    // A deep corner can fall beyond a narrow canvas. Indicate the
    // direction at its edge instead of inventing an in-frame landing.
    const cx = Math.max(15, Math.min(w - 15, px));
    const cy = Math.max(15, Math.min(h - 15, py));
    c.translate(cx, cy);
    c.rotate(Math.atan2(py - cy, px - cx));
    line([-10, -11, 13, 0, -10, 11], "white", 1, true);
    line([-7, -7, 9, 0, -7, 7], color, 1, true);
  } else {
    const size = r * (1 + 0.42 * (1 - smooth(t / 0.22)));
    c.beginPath();
    c.ellipse(px, py, size, size * 0.58, 0, 0, 2 * Math.PI);
    c.lineWidth = 5;
    c.strokeStyle = "#fffcf2";
    c.stroke();
    c.lineWidth = 2.8;
    c.strokeStyle = color;
    c.stroke();
    oval(px, py, r * 0.43, r * 0.26, "#fff7df");
    oval(px, py, r * 0.31, r * 0.18, color);
  }
  c.restore();
}

function outAlert(x, y) {
  const small = w < 600 || h < 420;
  const bw = small ? 76 : 106,
    bh = small ? 30 : 40;
  const px = Math.max(bw / 2 + 4, Math.min(w - bw / 2 - 4, x));
  const py = Math.min(h - bh - 5, y + Math.max(23, unit * 0.5));
  c.save();
  c.globalAlpha = 1;
  c.beginPath();
  c.roundRect(px - bw / 2, py, bw, bh, 9);
  c.fillStyle = "#bb092c";
  c.fill();
  c.strokeStyle = "white";
  c.lineWidth = 2.5;
  c.stroke();
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.font = "900 " + (small ? 19 : 26) + "px Arial";
  c.fillStyle = "white";
  c.fillText("! АУТ", px, py + bh * 0.53);
  c.restore();
}
function aimMarker(f, s, cursor, strong, selected, playerPos, motion) {
  const aim = attackLanding(
    selected ?? attackTarget(f, cursor, strong),
    strong,
  );
  const x = X(aim.x * s, aim.y * s),
    y = Y(aim.y * s),
    r = Math.max(12, scale(aim.y * s) * 0.42);
  const startX = X(f.x * s, f.y * s),
    startY = Y(f.y * s);
  const out = outside(aim);
  const color = out ? "#bd1039" : strong ? "#d84008" : "#005acc";
  c.save();
  const py = playerPos.y * s,
    k = scale(py) / 50;
  const headX = X(playerPos.x * s, py) + motion.lean * k,
    headY = Y(py) + (motion.shift - 78) * k;
  const separation = Math.hypot(x - headX, y - headY);
  c.globalAlpha = out
    ? 1
    : 0.33 + 0.67 * smooth((separation - r - 12 * k) / (20 * k));

  c.setLineDash([6, 7]);
  line([startX, startY, x, y], "#ffffffbd", 4);
  line([startX, startY, x, y], color, 2);
  c.setLineDash([]);
  oval(x, y, r, r * 0.58, "#ffffffbc");
  c.beginPath();
  c.ellipse(x, y, r, r * 0.58, 0, 0, Math.PI * 2);
  c.strokeStyle = "white";
  c.lineWidth = 6;
  c.stroke();
  c.strokeStyle = color;
  c.lineWidth = 3;
  c.stroke();
  oval(x, y, r * 0.3, r * 0.2, color);
  for (const d of [-1, 1])
    line([x + d * r * 0.75, y, x + d * r * 1.35, y], color, 3);
  if (out) outAlert(X(playerPos.x * s, py), Y(py));
  c.restore();
}

// Draw the same interval that the server tests at the plane of the net.
function blockBands(m, f, seat, players, s, selected, goal) {
  if (!m?.blocks || m.phase !== "live" || f.serve || f.block) return;
  const pass = attacking(m, f);
  const shot = m.touches === 0 && f.net && f.t < f.net.time;
  if (!pass && !shot) return;
  const team = pass ? 1 - (f.receiver % 2) : Number(f.y < 0);
  const ours = team === seat % 2;
  const aiming = !m.watch && pass && f.receiver === seat;
  const aim = aiming
    ? (selected ??
      f.lock ??
      attackTarget(f, goal?.x ?? m.targets[seat].x, m.power[seat]))
    : null;
  const cross = shot
    ? f.net.x
    : aim
      ? netX(f, attackLanding(aim, m.power[seat]))
      : null;
  const base = Y(0) - 2.43 * unit,
    top = base - (blockTop - 2.43) * unit;
  c.save();
  let visible = false,
    covered = false;
  for (const i of [team, team + 2]) {
    const p = players[i];
    if (Math.abs(p.y) > blockDepth) continue;
    const left = X(Math.max(-4, p.x * s - blockWidth), 0);
    const right = X(Math.min(4, p.x * s + blockWidth), 0);
    if (right <= left) continue;
    visible = true;
    const hit = cross !== null && Math.abs(cross - p.x) <= blockWidth;
    covered ||= hit;
    const color = ours ? (hit ? "#008950" : "#075acf") : "#cc2e17";
    c.fillStyle = color;
    c.globalAlpha = hit && ours ? 0.15 : 0.075;
    c.fillRect(left, top, right - left, base - top);
    c.globalAlpha = hit && ours ? 0.85 : 0.6;
    const bar = [left, base, left, top, right, top, right, base];
    line(bar, "#fff", 3.5);
    line(bar, color, 2);
    line([left, base, right, base], color, 2.5);
  }
  if (visible && cross !== null && Math.abs(cross) <= 4) {
    c.globalAlpha = 0.94;
    const x = X(cross * s, 0),
      y = base - 6;
    oval(x, y, 8, 8, "#fff");
    oval(
      x,
      y,
      6,
      6,
      ours
        ? covered
          ? "#00945b"
          : "#ff9200"
        : covered && m.power[seat]
          ? "#c31b21"
          : "#0960c8",
    );
  }
  c.restore();
}
export function draw(
  m,
  seat,
  trace = true,
  local = null,
  goal = null,
  elapsed = 0,
  selected = null,
  girls = m?.girls ?? [false, true, true, false],
  showDestination = false,
  serveTarget = null,
  pulse = 0,
  watching = false,
) {
  const width = canvas.clientWidth,
    height = canvas.clientHeight;
  if (width !== w || height !== h) {
    w = width;
    h = height;
    unit = Math.min(w / 12.7, h / 9.8);
    Y = (y) => h * (0.51 + 0.036 * y + 0.001 * y * y);
    X = (x, y) => w / 2 + x * scale(y);
    canvas.width = w * Math.min(2, devicePixelRatio);
    canvas.height = h * Math.min(2, devicePixelRatio);
    landscape();
  }
  c = ctx;
  c.setTransform(canvas.width / w, 0, 0, canvas.height / h, 0, 0);
  c.drawImage(bg, 0, 0, w, h);
  const s = seat % 2 ? -1 : 1,
    flight = m?.flight;
  const f =
    flight && m.phase === "live"
      ? { ...flight, t: flight.t + Math.min(0.025, elapsed) }
      : flight;
  const g = m?.watch ? null : guide(m, seat);
  const ps = m?.players || [
    { x: -1.9, y: 5.9 },
    { x: -1.85, y: -5.2 },
    { x: 1.95, y: 3.7 },
    { x: 1.8, y: -3.6 },
  ];
  const b =
    f && m.phase === "live"
      ? flightAt(f, f.t)
      : m?.ball || { x: -2.45, y: 5.9, z: 1.07 };
  let players = ps.map((p, i) => (i === seat && local ? local : p));
  let { motions, screen, stop } = animation(m, f, s, players);
  const scene = m?.scene,
    t = (scene?.t ?? 0) + Math.min(0.025, elapsed);
  const now = performance.now();
  for (let i = 0; i < 4; i++) {
    const state = gaitStates[i];
    if (m?.phase !== "live" || scene) {
      state.x = NaN;
      continue;
    }
    const gait = strideAt(state, players[i], now, s);
    if (gait < 0.025) continue;
    if (motions[i] === rest)
      motions[i] = gait > 0.85 ? running(state) : runPose(state, gait);
    else {
      const p = motions[i],
        amount = gait * (1 - p.mix);
      p.stride = Math.sin(state.phase) * amount;
      p.lift = Math.cos(state.phase) * amount;
      p.runX = state.dx;
      p.runY = state.dy;
    }
  }
  let held = null;
  if (scene?.type === "point") {
    ({ players, motions } = celebration(scene, ps, s, t));
  } else if (!m || m.phase === "ready") {
    const i = m?.server ?? 0,
      p = players[i],
      y = p.y * s;
    const setup = service(i % 2 ? -s : s, scene ? Math.min(serveAt, t) : 0);
    motions[i] = setup.p;
    held = [
      X(p.x * s, y) + (setup.ball[0] * scale(y)) / 50,
      Y(y) + (setup.ball[1] * scale(y)) / 50,
    ];
  }
  for (let near of [false, true]) {
    if (near) c.drawImage(net, 0, 0, w, h);
    if (near) blockBands(m, f, seat, players, s, selected, goal);
    if (near && g && !stop) target(f, s, g, screen);
    if (
      near &&
      showDestination &&
      local &&
      goal &&
      Math.hypot(goal.x - local.x, goal.y - local.y) > 0.22
    ) {
      const y = goal.y * s,
        px = X(goal.x * s, y),
        py = Y(y),
        r = Math.max(6, scale(y) * 0.23);
      oval(px, py, r + 2, r * 0.65 + 2, "white");
      oval(px, py, r, r * 0.65, "#0862dd");
      oval(px, py, r * 0.37, r * 0.25, "white");
    }
    players
      .map((p, i) => ({ ...p, i }))
      .sort((a, b) => s * (a.y - b.y))
      .forEach(({ x, y, i }) => {
        if (y * s > 0 === near)
          player(
            x * s,
            y * s,
            i,
            !watching && seat === i,
            near,
            motions[i],
            f?.receiver === i,
            girls[i],
            !m || (m.phase === "ready" && !scene),
            m?.easy && m.phase === "live",
            pulse,
          );
      });
  }
  if (serveTarget) serveDisc(serveTarget, s);
  if (g?.mine && attacking(m, m.flight))
    aimMarker(
      f,
      s,
      goal?.x ?? m.targets[seat].x,
      !!m.power[seat],
      selected ?? f.lock,
      players[seat],
      motions[seat],
    );
  if (trace && m?.phase === "live" && f && f.t < f.duration)
    trajectory(stop ? { ...f, duration: stop } : f, screen);
  if (m?.phase === "live" && f?.strong) {
    for (let j = 10; j >= 1; j--) {
      const t = f.t - j * 0.014;
      if (t < 0) continue;
      const pos = screen(t),
        r = ballRadius(b.y * s) * (1 - j / 12);
      oval(...pos, r, r, "rgba(255,91,18," + (1 - j / 12) + ")");
    }
  }
  if (scene?.type === "point") {
    const mark = sandMark(scene, s, t);
    if (mark) drawSandMark(mark, t);
    if (t < 0.45) {
      const last = scene.ball;
      c.save();
      c.globalAlpha = 1 - smooth((t - 0.14) / 0.31);
      ball(last.x * s, last.y * s, 0.17);
      c.restore();
    }
  } else if (held) {
    const p = players[m?.server ?? 0];
    ball((held[0] - w / 2) / scale(p.y * s), p.y * s, 1.4, held);
  } else if (m?.phase === "live") ball(b.x * s, b.y * s, b.z, screen(f.t));
}
export function position(e, seat) {
  const r = canvas.getBoundingClientRect(),
    y = Math.max(
      0.35,
      Math.sqrt(Math.max(0, 324 + 1000 * ((e.clientY - r.top) / h - 0.51))) -
        18,
    );
  return {
    type: "move",
    x: ((e.clientX - r.left - w / 2) / scale(y)) * (seat % 2 ? -1 : 1),
    y,
  };
}

export function aimPosition(e, seat, current) {
  const rect = canvas.getBoundingClientRect();
  const v = (e.clientY - rect.top) / h;
  if (v > 0.51) {
    // Returning to our half rescues a stray aim without disturbing a good one.
    return current && outside(current)
      ? { type: "aim", ...attackLanding(current, false) }
      : null;
  }
  const y = Math.max(-9, Math.sqrt(Math.max(0, 324 + 1000 * (v - 0.51))) - 18);
  const s = seat % 2 ? -1 : 1;
  return {
    type: "aim",
    x: ((e.clientX - rect.left - w / 2) / scale(y)) * s,
    y: y * s,
  };
}
