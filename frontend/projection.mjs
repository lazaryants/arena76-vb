// Court depth is positive towards the viewer. Keep the portrait composition
// and ease into a higher view without moving the near baseline (86.2%).
export function projection(width, height) {
  const across = Math.min(width / 12.7, height / 9.8);
  const wide = Math.min(1, Math.max(0, (width / height - 0.76) / 0.44));
  const centre = 0.51 + 0.04 * wide;
  const slope = 0.036 + 0.001 * wide;
  const curve = 0.001 - 0.00075 * wide;
  const Y = (y) => height * (centre + slope * y + curve * y * y);
  // Reserve about 8% of the canvas between the far baseline and the tape.
  // All vertical objects share this scale, including ball, hands and blocks.
  const unit = Math.min(across, (Y(0) - Y(-8) - 0.078 * height) / 2.43);
  const scale = (y) => unit * (1 + 0.038 * y);
  const horizontal = (y) => across * (1 + 0.038 * y);
  const X = (x, y) => width / 2 + x * horizontal(y);
  function depth(py) {
    const d = py / height - centre;
    return 2 * d / (slope + Math.sqrt(Math.max(0, slope * slope + 4 * curve * d)));
  }
  const lateral = (px, y) => (px - width / 2) / horizontal(y);
  return { unit, X, Y, scale, depth, lateral };
}
