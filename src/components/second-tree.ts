// One 14-second generation hands the scene to the next tree. The two
// tree shapes alternate so the geometry and wind repeat after 28 seconds.
const generation = 14;
export const duration = 2 * generation;
type Point = { x: number; y: number; px: number; py: number };
type Branch = Point & {
  parent: Point;
  depth: number;
  thick: number;
  start: number;
  end: number;
  bend: number;
  color: string;
};
type Leaf = [
  dx: number,
  dy: number,
  radius: number,
  color: string,
  opacity: number,
];
type Root = {
  x: number;
  y: number;
  X: number;
  Y: number;
  birth: number;
  depth: number;
};
const { PI, sin, cos, abs, max, min, atan2, pow, floor } = Math;
const tau = 2 * PI,
  ink = "#0e1c17",
  paper = "#ecebd3",
  mint = "#a2dfbc",
  gold = "#ffc284",
  fern = "#699f86";
const clamp = (x: number) => min(1, max(0, x));
const mix = (x: number, y: number, t: number) => x + (y - x) * t;
const mod = (n: number, x: number) => n - x * floor(n / x);
const ease = (t: number) => t * t * (3 - 2 * t);
const smoothStep = (a: number, b: number, t: number) =>
  ease(clamp((t - a) / (b - a)));
// Seeded geometry keeps the first frame stable across page loads.
function random(seed: number) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
export function createScene(c: CanvasRenderingContext2D) {
  const scale = c.canvas.width / 640;
  c.setTransform(scale, 0, 0, scale, 0, 0);
  c.lineJoin = "round";
  c.lineCap = "round";
  function clear() {
    c.globalAlpha = 1;
    c.fillStyle = ink;
    c.fillRect(0, 0, 640, 512);
  }
  function line(
    x: number,
    y: number,
    X: number,
    Y: number,
    color: string,
    w: number,
    opacity = 1
  ) {
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(X, Y);
    c.lineWidth = w;
    c.strokeStyle = color;
    c.globalAlpha = opacity;
    c.stroke();
  }
  function dot(x: number, y: number, r: number, color: string, opacity = 1) {
    if (r <= 0.01 || opacity <= 0) return;
    c.beginPath();
    c.arc(x, y, r, 0, tau);
    c.fillStyle = color;
    c.globalAlpha = opacity;
    c.fill();
  }
  function seedLight(x: number, y: number, r: number, opacity = 1) {
    if (opacity <= 0) return;
    dot(x, y, r * 2.4, gold, opacity * 0.044);
    dot(x, y, r * 1.4, gold, opacity * 0.12);
    dot(x, y, r, gold, opacity * 0.91);
    dot(x - 0.5, y - 0.55, r * 0.47, "#fff4cb", opacity * 0.7);
  }

  const mask = c.createLinearGradient(0, 0, 640, 0);
  mask.addColorStop(0, ink);
  mask.addColorStop(0.09, "rgba(14,28,23,0)");
  mask.addColorStop(0.91, "rgba(14,28,23,0)");
  mask.addColorStop(1, ink);
  function edges() {
    c.globalAlpha = 1;
    c.fillStyle = mask;
    c.fillRect(0, 0, 640, 512);
  }

  const ground = 372,
    spacing = 380,
    origin = 292,
    seeded = random(995);
  const fields = Array.from({ length: 290 }, () => [
    seeded() * spacing,
    seeded() ** 2 * 31,
    0.3 + 0.84 * seeded(),
    0.08 + 0.44 * seeded(),
  ]);
  const air = Array.from({ length: 28 }, () => [
    seeded(),
    60 + seeded() * 290,
    seeded() * tau,
    seeded() * 0.85 + 0.32,
  ]);
  // Branches grow in parent-first order. Normalize both canopies to the same field.
  function tree(seed: number, type: number) {
    const rnd = random(seed),
      wind = () => rnd() + rnd() - 1;
    const nodes: Branch[] = [],
      twigs: { node: Branch; leaves: Leaf[] }[] = [],
      roots: Root[] = [];
    function grow(
      base: Point,
      angle: number,
      len: number,
      depth: number,
      thick: number,
      start: number
    ) {
      const theta = angle + wind() * 0.24;
      const x = base.x + len * cos(theta),
        y = base.y + len * sin(theta);
      const life = (0.142 - depth * 0.008) * (0.96 + rnd() * 0.24);
      const node = {
        x,
        y,
        parent: base,
        px: 0,
        py: 0,
        depth,
        thick,
        start,
        end: start + life,
        bend: len * 0.17 * wind(),
        color: depth < 3 ? paper : rnd() < 0.58 ? "#c1dbbf" : mint,
      };
      nodes.push(node);
      if (depth >= 9) {
        const leaves: Leaf[] = [];
        for (let i = 0; i < 5; i++) {
          const a = rnd() * tau,
            R = 3 + 6 * rnd();
          leaves.push([
            cos(a) * R,
            sin(a) * R * 0.65,
            0.62 + 1.16 * rnd(),
            rnd() > 0.93 ? gold : rnd() > 0.45 ? mint : "#5fa57e",
            0.4 + rnd() * 0.58,
          ]);
        }
        twigs.push({ node, leaves });
        return;
      }
      const amount = [0, 2, 4].includes(depth) ? 3 : 2;
      for (let j = 0; j < amount; j++) {
        const sign = (j * 2) / (amount - 1) - 1;
        const offset = sign * (0.36 + 0.41 * rnd());
        let child = (theta + offset) * 0.875 - PI * 0.0625;
        if (depth > 4) child = child * 0.76 - (0.24 * PI) / 2;
        grow(
          node,
          child,
          len * (0.655 + rnd() * 0.208),
          depth + 1,
          thick * (0.604 + rnd() * 0.115),
          node.end - 0.018
        );
      }
    }
    const foot = { x: 0, y: 0, px: 0, py: 0 };
    grow(foot, -PI / 2 + (type ? 0.14 : -0.063), 84, 0, 8.7, 0.045);
    const tops = twigs.map(q => q.node);
    const width = max(...tops.map(q => abs(q.x)));
    const height = max(...tops.map(q => -q.y));
    const limit = max(...nodes.map(n => n.end));
    for (const n of nodes) {
      const normal = -n.y / height;
      n.x = (n.x / width) * (type ? 199 : 214);
      n.y =
        -(type ? 284 : 263) * (normal + 0.25 * normal * normal * (1 - normal)) +
        0.00048 * n.x * n.x;
      n.start = (n.start / limit) * 0.89;
      n.end = (n.end / limit) * 0.89;
    }
    function root(
      x: number,
      y: number,
      a: number,
      len: number,
      depth: number,
      birth: number
    ) {
      const dx = len * cos(a),
        dy = len * sin(a) * 0.58;
      const X = x + dx,
        Y = max(2, y + dy);
      const seg = { x, y, X, Y, birth, depth };
      roots.push(seg);
      if (depth > 4) return;
      for (const k of [-1, 1])
        root(
          X,
          Y,
          a + (0.2 + rnd() * 0.55) * k,
          len * (0.54 + 0.28 * rnd()),
          depth + 1,
          birth + 0.063
        );
    }
    for (let i = 0; i < 7; i++)
      root(0, 0, 0.13 + i * 0.475, 43 + rnd() * 15, 0, 0);
    const fruit =
      tops
        .filter(n => n.x > 60)
        .sort(
          (a, b) =>
            abs(a.x - 121) + abs(a.y + 172) - abs(b.x - 121) - abs(b.y + 172)
        )[0] || tops[0];
    return { nodes, twigs, roots, fruit };
  }
  const trees = [tree(2348, 0), tree(6241, 1)];
  function drawTree(
    model: ReturnType<typeof tree>,
    x0: number,
    growth: number,
    phase: number
  ) {
    if (growth <= 0) return;
    c.save();
    c.translate(x0, ground);
    for (const { x, y, X, Y, birth, depth } of model.roots) {
      const p = smoothStep(birth, birth + 0.079, growth);
      if (!p) continue;
      line(
        x,
        y,
        mix(x, X, p),
        mix(y, Y, p),
        depth < 2 ? "#c2ae86" : "#9a9e78",
        2.1 / (1 + depth * 0.53),
        0.57 - depth * 0.075
      );
    }
    const sway = sin(phase) * 1.15 + 0.32 * cos(phase * 2.5);
    for (const n of model.nodes) {
      if (growth < n.start) continue;
      const a = n.parent,
        stage = clamp((growth - n.start) / (n.end - n.start)),
        w = -n.y / 270;
      const x =
          n.x + w * w * (sway * 1.65 + 0.9 * sin(n.x * 0.023 + phase * 2)),
        y = n.y + 0.39 * w * sin(phase * 3 + n.x * 0.027);
      n.px = mix(a.px, x, stage);
      n.py = mix(a.py, y, stage);
      const thickness =
        n.thick * (0.28 + 0.72 * smoothStep(n.start, n.end + 0.32, growth));
      if (n.depth < 5) {
        c.beginPath();
        c.moveTo(a.px, a.py);
        c.quadraticCurveTo(
          (a.px + n.px) * 0.5 + n.bend * stage,
          (a.py + n.py) * 0.5,
          n.px,
          n.py
        );
        c.lineWidth = thickness;
        c.globalAlpha = 0.86;
        c.strokeStyle = n.color;
        c.stroke();
      } else line(a.px, a.py, n.px, n.py, n.color, max(0.57, thickness), 0.72);
      if (n.depth < 7 && growth < 0.79) {
        const bud =
          smoothStep(0.44, 1, stage) *
          (1 - smoothStep(n.end, n.end + 0.11, growth));
        if (bud > 0) {
          c.save();
          c.translate(n.px, n.py);
          c.rotate(atan2(n.py - a.py, n.px - a.px));
          c.beginPath();
          c.ellipse(bud * 3, 0, 4.3 * bud, 1.9 * bud, 0.46, 0, tau);
          c.fillStyle = n.depth < 2 ? gold : mint;
          c.globalAlpha = bud;
          c.fill();
          c.restore();
        }
      }
    }
    for (const { node, leaves } of model.twigs) {
      const p = smoothStep(node.end - 0.035, node.end + 0.095, growth);
      if (!p) continue;
      const lean = 0.53 * sin(phase * 3 + node.x * 0.046);
      for (const [dx, dy, r, col, o] of leaves)
        dot(node.px + p * (dx + lean), node.py + dy * p, r * p, col, o * p);
    }
    c.restore();
  }
  return (time: number) => {
    clear();
    const cycle = (time % duration) / generation,
      k = floor(cycle),
      progress = cycle - k;
    const current = trees[k % 2],
      next = trees[(k + 1) % 2];
    const phase = cycle * tau;
    // Follow the seed, keeping the old tree in frame until the new one takes root.
    const shift =
      spacing *
      (0.4 * smoothStep(0.085, 0.465, progress) +
        0.6 * smoothStep(0.337, 0.91, progress));
    const x0 = origin - shift,
      x1 = x0 + spacing;
    const growth = pow(smoothStep(0.366, 0.908, progress), 0.75);
    if (x0 > -84) {
      drawTree(current, x0, 1, phase);
      if (x0 < 24) {
        c.fillStyle = ink;
        c.globalAlpha = 1 - smoothStep(-84, 24, x0);
        c.fillRect(0, 0, 640, 512);
      }
    }
    for (const [x, y, a, r] of air) {
      const xx = mod(x * 640 + cycle * 320 + 12 * sin(a + phase), 640);
      dot(
        xx,
        y + 6 * cos(phase + a),
        r,
        paper,
        0.035 + 0.17 * (0.5 + 0.5 * sin(phase * 2 + a))
      );
    }
    for (let j = 0; j < 6; j++) {
      c.beginPath();
      for (let x = 0; x < 646; x += 3) {
        const t = ((x + shift) / spacing) * tau;
        const y =
          ground +
          2 +
          j * 5 +
          sin(t * 2 + j * 0.1) * 1.85 +
          sin(t * 5 + j * 0.78) * 0.97 +
          j * 0.53 * sin(1.5 * t + PI * k);
        c.lineTo(x, y);
      }
      c.lineWidth = j === 0 ? 1.3 : 0.7;
      c.strokeStyle = fern;
      c.globalAlpha = 0.59 - 0.075 * j;
      c.stroke();
    }
    for (const [x, y, r, o] of fields)
      for (let j = -1; j <= 2; j++)
        dot(x + spacing * j - shift, ground + y - 2, r, mint, o);
    drawTree(next, x1, growth, phase);
    const f = current.fruit;
    function point(v: number) {
      const p = clamp(v);
      const x =
        mix(f.px, spacing, 0.48 * p + 0.52 * ease(p)) +
        9 * sin(tau * p) * sin(PI * p);
      const y =
        f.py * (1 - p ** 1.52) -
        17 * sin(PI * p) +
        5 * sin(tau * p * 1.7) * sin(PI * p);
      return [x + x0, ground + y];
    }
    const t = (progress - 0.094) / 0.272;
    if (progress < 0.47) {
      for (let n = 1; n < 7; n++) {
        const v = t - 0.013 * n;
        if (v < 0 || v > 1) continue;
        const [x, y] = point(v);
        dot(x, y, 1.3 - 0.091 * n, gold, 0.42 * (1 - n / 7));
      }
      const [x, y] = point(t);
      seedLight(
        x,
        y,
        3.95 + 0.14 * cos(phase * 3),
        1 - smoothStep(0.369, 0.418, progress)
      );
    }
    if (progress > 0.875)
      seedLight(
        x1 + next.fruit.px,
        ground + next.fruit.py,
        3.95 + 0.14 * cos(phase * 3),
        smoothStep(0.875, 0.996, progress)
      );
    edges();
  };
}
