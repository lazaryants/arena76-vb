// Cache a high-resolution portrait and jersey for each uniform and viewing angle.
const cache = new Map();
const palette = [
  ["#43241c", "#784126", "#bc7744", "#ce7946", "#ffb572"],
  ["#642b17", "#b05626", "#ee9350", "#c77141", "#ffb477"],
  ["#633719", "#c47b2c", "#ffd472", "#a65630", "#e59458"],
  ["#171321", "#372331", "#70484a", "#914626", "#d48252"],
];
export const skinFor = (i) => palette[i].slice(3);
export function kit(i, girl, back) {
  const key = i * 4 + Number(girl) * 2 + Number(back);
  if (cache.has(key)) return cache.get(key);
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 320;
  const g = canvas.getContext("2d");
  g.scale(4, 4);
  g.translate(32, 110);
  const [hair, mid, shine, skin, light] = palette[i];
  const blue = i % 2 === 0,
    base = blue ? "#126ee6" : "#f23c32",
    dark = blue ? "#063d9b" : "#ae1934",
    bright = blue ? "#40bdff" : "#ff8851",
    trim = blue ? "#a5f7ff" : "#ffebad";
  function path(d, color, width = 0) {
    const p = new Path2D(d);
    if (width) {
      g.lineJoin = g.lineCap = "round";
      g.strokeStyle = color;
      g.lineWidth = width;
      g.stroke(p);
    } else {
      g.fillStyle = color;
      g.fill(p);
    }
  }
  function dot(x, y, w, h, col, angle = 0) {
    g.fillStyle = col;
    g.beginPath();
    g.ellipse(x, y, w, h, angle, 0, Math.PI * 2);
    g.fill();
  }
  function gradient(x, y, u, v, ...cols) {
    const a = g.createLinearGradient(x, y, u, v);
    cols.forEach((col, j) => a.addColorStop(j / (cols.length - 1), col));
    return a;
  }
  const jersey = gradient(-16, -65, 14, -42, bright, base, base, dark);
  path("M-7 -73 L7 -73 L7 -61 Q0 -56 -7 -61Z", skin);
  if (girl) {
    path(
      "M-10 -66 L-5 -67 Q0 -60 5 -67 L10 -66 Q9 -58 14 -55 L13 -39 Q0 -36 -13 -39 L-14 -55 Q-9 -58 -10 -66",
      jersey,
    );
    path(
      "M-10 -65 Q-10 -56 -14 -55 M10 -65 Q10 -56 14 -55 M-6 -66 Q0 -60 6 -66",
      trim,
      1.7,
    );
    path("M-13 -43 Q0 -40 13 -43 L13 -39 Q0 -36 -13 -39Z", dark);
    path("M-13 -42 Q0 -39 13 -42", trim, 1.4);
  } else {
    path(
      "M-6 -67 L-15 -64 L-21 -54 L-14 -51 L-14 -38 Q0 -36 14 -38 L14 -51 L21 -54 L15 -64 L6 -67 Q0 -62 -6 -67",
      jersey,
    );
    path("M-20 -54 L-15 -52 M20 -54 L15 -52 M-6 -66 Q0 -60 6 -66", trim, 1.7);
    path("M-13 -52 L-11 -44 L-6 -40 L-14 -41Z M13 -58 L9 -44 L14 -48Z", dark);
    path("M-14 -62 L-9 -64 M14 -62 L9 -64", "#fff", 1.4);
  }
  path("M-12 -55 L-10 -45 M12 -55 L10 -45", trim, 1.1);
  // Fabric seams, shaded side panels and crest are baked into the portrait.
  for (const d of [-1, 1]) {
    g.save();
    g.scale(d, 1);
    path("M13 -53 L12 -43 L8 -43 Q11 -47 10 -55Z", "#061f5538");
    path("M7 -62 L12 -59 M8 -61 L12 -58", trim, 0.85);
    path("M12 -48 L8 -45 M13 -45 L10 -43", "#ffffff66", 0.65);
    g.restore();
  }
  path("M-9 -59 Q0 -54 9 -59 L8 -61 Q0 -57 -8 -61Z", "#0b224424");
  path("M-8 -44 Q-3 -42 3 -43 L9 -44", "#ffffff62", 0.8);
  if (!back) {
    path("M6 -57 L10 -57 L10 -54 Q8 -51 6 -54Z", trim);
    path("M7 -56 L9 -56 L8 -54Z", dark);
  }
  g.textAlign = "center";
  g.fillStyle = "#fff";
  g.font = "900 16px Arial";
  g.strokeStyle = dark;
  g.lineWidth = 1.6;
  g.strokeText(i < 2 ? "1" : "2", 0, -45);
  g.fillText(i < 2 ? "1" : "2", 0, -45);
  for (const d of [-1, 1]) {
    dot(13 * d, -77, 2.7, 3.6, skin);
    dot(13 * d, -77, 1.8, 2.5, light);
  }
  dot(0, -78, 13.6, 13.9, gradient(-5, -88, 8, -66, "#ffcf97", light, skin));
  if (!back) {
    for (const d of [-1, 1]) {
      dot(5.2 * d, -77, 1.9, 2.6, "#32202a");
      dot(5.2 * d - 0.45, -78, 0.63, 0.76, "white");
      dot(8 * d, -73, 2.4, 1.1, "#e65b4c59");
      path(
        "M" + 3 * d + " -81 q" + 2 * d + " -1.2 " + 4.5 * d + " -.2",
        hair,
        1.15,
      );
    }
    path("M-2.7 -70.9 Q0 -68.8 2.7 -71", "#833f34", 1.2);
    path("M0 -75 l-.6 1.8 1.4 .2", skin, 0.8);
  }
  const locks = gradient(-10, -97, 6, -68, shine, mid, hair, hair);
  if (girl) {
    if (!back) {
      path(
        "M-14 -75 Q-19 -88 -10 -93 Q0 -101 11 -92 Q18 -87 14 -74 L11 -80 Q5 -82 2 -89 Q-2 -83 -11 -82Z",
        locks,
      );
      path("M-11 -83 Q0 -84 3 -92 M5 -91 Q8 -85 12 -84", shine, 1.15);
    } else {
      path(
        "M-13 -74 Q-19 -87 -9 -93 Q1 -100 12 -91 Q18 -83 12 -72 Q7 -66 0 -66 Q-9 -66 -13 -74",
        locks,
      );
      path(
        "M-11 -76 Q-6 -73 2 -70 M12 -81 Q8 -75 2 -73 M-12 -83 Q-4 -88 3 -90",
        mid,
        1.4,
      );
    }
    const side = back ? -1 : 1;
    g.save();
    g.scale(side, 1);
    path(
      "M6 -90 Q11 -103 20 -95 Q26 -90 23 -79 Q22 -73 27 -70 Q14 -69 15 -82 Q15 -90 6 -90Z",
      gradient(13, -98, 24, -72, mid, hair, mid),
    );
    path("M11 -94 Q20 -97 19 -85 Q18 -76 23 -74", shine, 1.5);
    path("M7 -95 L13 -89", trim, 3.5);
    g.restore();
  } else {
    path(
      back
        ? "M-14 -75 L-16 -86 L-12 -85 L-16 -91 L-8 -91 L-9 -97 L-3 -94 Q5 -100 12 -96 L9 -93 Q16 -91 16 -84 L14 -74 L11 -76 L10 -70 L6 -71 L3 -68 L-3 -69 L-8 -68 L-11 -75Z"
        : "M-13 -75 L-16 -86 L-13 -85 L-16 -91 L-9 -91 L-9 -96 L-4 -94 Q5 -100 13 -96 L9 -93 Q19 -91 14 -75 L10 -84 L8 -86 Q3 -80 -4 -81 L0 -86 Q-5 -82 -11 -82Z",
      locks,
    );
    path("M-12 -90 Q-5 -86 4 -94 L-1 -89 Q6 -92 10 -91 Q2 -84 -10 -86Z", mid);
    path("M-8 -92 Q-4 -90 2 -94 M4 -92 L8 -94 M-12 -87 L-8 -86", shine, 1.45);
    if (back)
      path(
        "M-12 -82 Q-8 -78 -4 -80 M-6 -75 L-2 -73 M3 -80 Q8 -80 11 -84",
        mid,
        1.3,
      );
  }
  if (girl) {
    path("M-12 -86 Q-8 -94 2 -94 M-10 -88 Q-5 -93 2 -93", "#ffffff55", 0.85);
    if (back) path("M-11 -78 Q-4 -71 8 -74 M-6 -71 Q1 -68 8 -72", mid, 0.8);
  } else {
    path("M-10 -90 Q-4 -89 1 -95 M3 -90 Q9 -94 12 -91", "#ffffff55", 0.85);
    if (back)
      path("M-10 -80 L-6 -76 L-5 -78 M2 -73 L6 -78 L7 -76 L11 -81", mid, 1);
  }
  cache.set(key, canvas);
  return canvas;
}
