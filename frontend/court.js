import { descent, arc, pose, hand, stroke, smooth } from "./motion.mjs";
import { attackTarget, guide, reach, flightAt } from "./physics.mjs";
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
function player(x, y, i, me, back, motion, active) {
  c.save();
  c.translate(X(x, y), Y(y));
  const size = scale(y) / 50;
  c.scale(size, size);
  c.lineCap = "round";
  c.lineJoin = "round";
  const shirt = i % 2 ? "#ff5038" : "#0874f9",
    dark = i % 2 ? "#ba2925" : "#003ea8",
    skin = i < 2 ? "#ce7946" : "#995035",
    light = i < 2 ? "#ffb572" : "#d5824e",
    hair = i < 2 ? "#412637" : "#242133";
  oval(13, 1, 32, 6, "#8f55254a", 0.1);
  if (me || active) {
    c.beginPath();
    c.ellipse(0, 0, 27, 9, 0, 0, Math.PI * 2);
    c.strokeStyle = me ? "white" : "#ffb600";
    c.lineWidth = 3;
    c.stroke();
  }
  c.translate(motion.stepX ?? 0, motion.stepY ?? 0);
  for (const d of [-1, 1]) {
    const spread = 17 + motion.bend * 0.48,
      foot = -3 - motion.jump;
    const thigh = d * (14 + motion.bend * 0.72),
      knee = -20 + motion.bend * 0.38 - motion.jump;
    const hip = d * 7 + motion.lean,
      waist = -35 + motion.shift;
    line(
      [hip, waist, thigh, knee, d * spread, foot, d * (spread + 4), foot + 1],
      skin,
      9,
    );
    line([hip, waist, thigh, knee - 1, d * spread, foot - 2], light, 5);
    line(
      [hip, -40 + motion.shift, hip * 0.52 + thigh * 0.48, -29 + motion.shift],
      "#122f54",
      15,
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
  const frontArms = !back && motion.kind === "dig" && motion.mix > 0.1;
  if (!frontArms) arms();
  line([-15, -38, -16, -62, -7, -67, 7, -67, 16, -62, 15, -38], dark, 1, true);
  line([-12, -42, -14, -63, -6, -67, 6, -67, 13, -62, 10, -41], shirt, 1, true);
  oval(0, -67, 7, 5, skin);
  oval(0, -77, 14, 14, light);
  oval(-1, -84, 15, back ? 10 : 6, hair);
  if (back) {
    oval(0, -78, 14, 11, hair);
    oval(-4, -87, 7, 3, "#ffffff21");
  } else {
    for (let a of [-5, 5]) oval(a, -76, 1.5, 2, "#291c24");
    line([-3, -70, 2, -70], "#823930", 1.4);
  }
  c.textAlign = "center";
  c.fillStyle = "white";
  c.font = "bold 17px Arial";
  c.fillText(i < 2 ? "1" : "2", 0, -46);
  if (frontArms) arms();
  if (me && !active && motion.mix < 0.1) {
    c.fillStyle = "#075ad7";
    c.beginPath();
    c.roundRect(-22, -123, 44, 21, 9);
    c.fill();
    c.font = "bold 13px Arial";
    c.fillStyle = "white";
    c.fillText("Вы", 0, -108);
    line([-5, -103, 5, -103, 0, -97], "#075ad7", 1, true);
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
function animation(m, f, s, ps) {
  const motions = Array(4).fill(rest);
  if (!f || m.phase !== "live") return { motions };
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
      X(point.x * s, y) + dx * size * (kind === "dig" ? 0.65 : 1),
      Y(y) + dy * size,
    ];
    ends.push(anchor);
    if (time < -0.43 || time > 0.43 || distance > 1.85) continue;
    const motion = pose(kind, time, right, right, strong);
    const weight =
      smooth(1 - Math.abs(time) / 0.31) * smooth((1.6 - distance) / 0.48);
    const py = p.y * s,
      k = scale(py) / 50;
    const shiftX = (anchor[0] - X(p.x * s, py)) / k - dx,
      shiftY = (anchor[1] - Y(py)) / k - dy;
    motion.stepX = Math.max(-38, Math.min(38, shiftX)) * weight;
    motion.stepY = Math.max(-18, Math.min(18, shiftY)) * weight;
    motions[i] = motion;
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
    if (t <= f.duration) return curve(t);
    // A missed ball continues down to its true point on the sand.
    const v = ((f.endZ ?? 1.95) - f.from.z) / f.duration - 4.905 * f.duration;
    const fall =
      (2 * (f.endZ ?? 1.95)) /
      (Math.sqrt(v * v + 19.62 * (f.endZ ?? 1.95)) - v);
    const q = Math.min(1, (t - f.duration) / fall);
    const ground = flightAt(f, f.duration + fall);
    const gy = ground.y * s;
    const prev = curve(f.duration - 0.001);
    return [
      descent(b[0], X(ground.x * s, gy), (b[0] - prev[0]) * fall * 1000, q),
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
  const x = f.x * s,
    y = f.y * s,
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
function ball(x, y, z, visual) {
  const r = scale(y) * 0.175,
    [px, py] = visual ?? projected({ x, y, z }, 1);
  oval(px, Y(y), r * 0.92, r * 0.36, "#71451766");
  c.save();
  c.translate(px, py);
  c.rotate(x + y);
  oval(0, 0, r, r, "white");
  c.clip();
  for (let j = 0; j < 3; j++) {
    c.rotate((2 * Math.PI) / 3);
    c.beginPath();
    c.moveTo(0, 0);
    c.quadraticCurveTo(r * 0.9, -r * 0.2, r, -r);
    c.lineTo(r, r);
    c.quadraticCurveTo(r * 0.4, 0, 0, 0);
    c.fillStyle = j === 1 ? "#075cbe" : "#ffbd00";
    c.fill();
  }
  c.restore();
}
function aimMarker(f, s, cursor, strong, selected, playerPos, motion) {
  const aim = selected ?? attackTarget(f, cursor, strong);
  const x = X(aim.x * s, aim.y * s),
    y = Y(aim.y * s),
    r = Math.max(12, scale(aim.y * s) * 0.42);
  const startX = X(f.x * s, f.y * s),
    startY = Y(f.y * s);
  const color = strong ? "#d84008" : "#005acc";
  c.save();
  const py = playerPos.y * s,
    k = scale(py) / 50;
  const headX = X(playerPos.x * s, py) + motion.lean * k,
    headY = Y(py) + (motion.shift - 78) * k;
  const separation = Math.hypot(x - headX, y - headY);
  c.globalAlpha = 0.33 + 0.67 * smooth((separation - r - 12 * k) / (20 * k));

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
  const g = guide(m, seat);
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
  const players = ps.map((p, i) => (i === seat && local ? local : p));
  const { motions, screen } = animation(m, f, s, players);
  for (let near of [false, true]) {
    if (near) c.drawImage(net, 0, 0, w, h);
    if (near && g) target(f, s, g, screen);
    players
      .map((p, i) => ({ ...p, i }))
      .sort((a, b) => s * (a.y - b.y))
      .forEach(({ x, y, i }) => {
        if (y * s > 0 === near)
          player(
            x * s,
            y * s,
            i,
            seat === i,
            near,
            motions[i],
            f?.receiver === i,
          );
      });
  }
  if (g?.mine && (m.touches === 2 || (m.touches === 1 && m.power[seat])))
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
    trajectory(f, screen);
  if (m?.phase === "live" && f?.strong) {
    for (let j = 10; j >= 1; j--) {
      const t = f.t - j * 0.014;
      if (t < 0) continue;
      const pos = screen(t),
        r = scale(b.y * s) * 0.19 * (1 - j / 12);
      oval(...pos, r, r, "rgba(255,91,18," + (1 - j / 12) + ")");
    }
  }
  ball(b.x * s, b.y * s, b.z, m?.phase === "live" ? screen(f.t) : null);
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

export function aimPosition(e, seat) {
  const rect = canvas.getBoundingClientRect();
  const v = (e.clientY - rect.top) / h;
  if (v > 0.51) return null;
  const y = Math.max(-8, Math.sqrt(Math.max(0, 324 + 1000 * (v - 0.51))) - 18);
  const s = seat % 2 ? -1 : 1;
  return {
    type: "aim",
    x: ((e.clientX - rect.left - w / 2) / scale(y)) * s,
    y: y * s,
  };
}
