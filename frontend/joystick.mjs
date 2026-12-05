// Use the same physical limit for drawing and input in both orientations.
export const stickRadius = (width) => width * 0.3;
export function stickInput(x, y, width) {
  const distance = Math.hypot(x, y);
  const travel = stickRadius(width);
  const tilt = Math.min(1, Math.max(0, (distance - 2) / (travel - 2)));
  const gain = (tilt * (0.48 + 0.52 * tilt)) / (distance || 1);
  return { x: x * gain, y: y * gain };
}

// Average the filtered velocity across the frame, so a low refresh rate
// doesn't make the initial step longer. Returning to centre stops immediately.
export function stickStep(velocity, target, dt) {
  if (!target.x && !target.y) {
    velocity.x = velocity.y = 0;
    return { x: 0, y: 0 };
  }
  const tau = 0.024;
  const mix = -Math.expm1(-dt / tau);
  const dx = (target.x - velocity.x) * mix;
  const dy = (target.y - velocity.y) * mix;
  velocity.x += dx;
  velocity.y += dy;
  return { x: target.x * dt - dx * tau, y: target.y * dt - dy * tau };
}

// Finger travel shifts the last destination, even when the runner is still
// catching up. Both camera views use screen right and up as seen by the player.
export function slideTarget(origin, dx, dy, seat, aiming) {
  const side = seat % 2 ? -1 : 1;
  const depth = aiming ? -side : side;
  const xLimit = aiming ? 3.94 : 5;
  const y = depth * origin.y + (aiming ? -dy : dy) / 12;
  return {
    x: Math.max(-xLimit, Math.min(xLimit, origin.x + (side * dx) / 14)),
    y: depth * Math.max(aiming ? 0.65 : 0.35, Math.min(aiming ? 7.94 : 9, y)),
  };
}

// Once a swipe leaves the tolerance circle it stays a swipe, even on return.
export function isPadTap(start, event) {
  return (
    !!start &&
    event.timeStamp - start.timeStamp <= 240 &&
    Math.hypot(event.clientX - start.clientX, event.clientY - start.clientY) <=
      4
  );
}
