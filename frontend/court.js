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
function player(x, y, i, me, back, bot, active) {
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
  for (let d of [-1, 1]) {
    line([d * 7, -35, d * 14, -20, d * 17, -4, d * 20, -2], skin, 9);
    line([d * 8, -32, d * 15, -21, d * 18, -6], light, 5);
    line([d * 11, -60, d * 21, -44, d * 24, -33], skin, 9);
    line([d * 11, -61, d * 21, -45, d * 24, -35], light, 6);
    line([d * 6, -40, d * 10, -30], "#122f54", 15);
  }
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
  if (me && !active) {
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
function ball(x, y, z) {
  const r = scale(y) * 0.175,
    px = X(x, y),
    py =
      Y(y) -
      Math.min(z, 2.43) * scale(y) -
      Math.max(0, z - 2.43) * scale(y) * 0.35;
  oval(px, Y(y), r * 0.92, r * 0.36, "#71451766");
  c.save();
  c.translate(px, Math.max(py, Math.min(86, h * 0.18)));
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
export function draw(m, seat) {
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
    f = m?.flight;
  if (f && f.y * s > 0) {
    c.setLineDash([5, 4]);
    c.beginPath();
    c.ellipse(
      X(f.x * s, f.y * s),
      Y(f.y * s),
      unit * 0.5,
      unit * 0.19,
      0,
      0,
      7,
    );
    c.strokeStyle = "#185198";
    c.lineWidth = 3;
    c.stroke();
    c.setLineDash([]);
  }
  const ps = m?.players || [
    { x: -1.9, y: 5.9 },
    { x: -1.85, y: -5.2 },
    { x: 1.95, y: 3.7 },
    { x: 1.8, y: -3.6 },
  ];
  const b = m?.ball || { x: -2.45, y: 5.9, z: 1.07 };
  for (let near of [false, true]) {
    if (near) c.drawImage(net, 0, 0, w, h);
    ps.map((p, i) => ({ ...p, i }))
      .sort((a, b) => s * (a.y - b.y))
      .forEach(({ x, y, i }) => {
        if (y * s > 0 === near)
          player(
            x * s,
            y * s,
            i,
            seat === i,
            near,
            m?.bots[i],
            f?.receiver === i,
          );
      });
  }
  ball(b.x * s, b.y * s, b.z);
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
