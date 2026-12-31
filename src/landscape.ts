export type Point = [number, number];
const { exp, sin, cos, hypot, min, max } = Math;
const clamp = (v: number) => min(1, max(-1, v));

// A synthetic objective, with saddles and multiple basins inside [-1,1]².
export function loss(x: number, y: number) {
  const peak = (a: number, b: number, w: number, d: number) =>
    exp(-((x - a) ** 2 / w + (y - b) ** 2 / d));
  return (
    0.34 * (x * x + y * y) +
    0.87 * peak(-0.62, -0.37, 0.144, 0.19) +
    0.94 * peak(0.48, -0.58, 0.135, 0.14) +
    0.62 * peak(0.79, 0.37, 0.08, 0.13) +
    0.31 * peak(-0.36, 0.54, 0.1, 0.14) -
    0.39 * peak(0.17, 0.24, 0.15, 0.2) -
    0.24 * peak(-0.77, 0.33, 0.12, 0.105) +
    0.075 * sin(5 * x + 3 * y) +
    0.036 * cos(9 * x - 6 * y)
  );
}
export function project(x: number, y: number): Point {
  return [320 + 218 * x - 77 * y, 273 + 46 * x + 91 * y - 128 * loss(x, y)];
}

// Resolve overlap from the front of the mesh. At a fixed screen X, only y
// is unknown. A point outside the surface snaps to the nearest visible edge.
export function pick(u: number, v: number): Point {
  let best = Infinity,
    point: Point = [0, 0];
  for (let i = 0; i <= 800; i++) {
    const y = 1 - i / 400,
      x = clamp((u - 320 + 77 * y) / 218);
    const [a, b] = project(x, y),
      distance = hypot(a - u, b - v);
    if (distance < 0.75) return [x, y];
    if (distance < best) {
      best = distance;
      point = [x, y];
    }
  }
  return point;
}

export function descend(x: number, y: number): Point[] {
  const path: Point[] = [[x, y]],
    h = 0.0001;
  for (let i = 0; i < 400; i++) {
    const dx = (loss(x + h, y) - loss(x - h, y)) / (2 * h);
    const dy = (loss(x, y + h) - loss(x, y - h)) / (2 * h);
    let step = min(0.04, 0.009 / (hypot(dx, dy) + 1e-10));
    // Backtrack near sharp features so every displayed step reduces loss.
    const before = loss(x, y);
    let a = clamp(x - step * dx),
      b = clamp(y - step * dy);
    while (loss(a, b) > before && step > 1e-7) {
      step /= 2;
      a = clamp(x - step * dx);
      b = clamp(y - step * dy);
    }
    if (hypot(a - x, b - y) < 1e-6 || loss(a, b) >= before) break;
    path.push([a, b]);
    x = a;
    y = b;
  }
  return path;
}
