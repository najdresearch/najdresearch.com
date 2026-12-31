// 04B. Illustrative loss surface, independent of measured model results.
const green = '#76c9a2',
  dark = '#f2efda',
  rust = '#ffab6d',
  pale = 'var(--ink, #0e1c17)'
const rep = (n, fn) =>
  Array.from({ length: n }, (_, i) => fn(i / (n - 1), i)).join('')
const path = (d, stroke = green, w = 1.55, fill = 'none') =>
  `<path d="${d}" stroke="${stroke}" stroke-width="${w}" fill="${fill}"/>`
const dot = (x, y, r, c, outline = pale, w = 0) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" stroke="${outline}" stroke-width="${w}"/>`
const { sin, exp } = Math
const line = (n, fn) =>
  'M' +
  Array.from({ length: n }, (_, i) =>
    fn(i / (n - 1))
      .map((a) => a.toFixed(2))
      .join(' '),
  ).join('L')
const hill = (x, y, u, v, rx, ry) =>
  exp(-(((x - u) / rx) ** 2 + ((y - v) / ry) ** 2))
const plateau = (x, y) =>
  0.24 * (y - 0.4) ** 2 +
  0.14 * x * x +
  (1.15 / (1 + exp(12 * (x - 0.04 + 0.4 * sin(y * 3))))) *
    exp(-((y + 0.4) ** 2)) +
  0.14 * sin(6 * x + 1.3 * y) +
  0.55 * hill(x, y, 0.85, -0.53, 0.42, 0.4)
function descent(fn, x, y, project) {
  let pts = [],
    h = 0.00001
  for (let i = 0; i < 2500; i++) {
    const z = fn(x, y),
      q = project(x, y)
    pts.push([...q, z])
    const dx = (fn(x + h, y) - fn(x - h, y)) / (2 * h),
      dy = (fn(x, y + h) - fn(x, y - h)) / (2 * h)
    if (Math.hypot(dx, dy) < 0.002) break
    x -= dx * 0.02
    y -= dy * 0.02
    if (fn(x, y) > z + 0.000001) throw Error('increasing loss')
  }
  return pts
}
function project(fn, opt) {
  return (x, y) => [
    286 + opt.sx * x + (opt.skew || 0) * y,
    opt.base + opt.sy * y - opt.scale * fn(x, y),
  ]
}
function surface(fn, opt) {
  const p = project(fn, opt)
  let s = ''
  for (let i = 0; i <= opt.n; i++) {
    const y = opt.back + ((opt.front - opt.back) * i) / opt.n
    const d = line(121, (t) => p((572*t - 286 - opt.skew*y) / opt.sx, y))
    s +=
      path(d + 'L572 675H0Z', 'none', 0, pale) +
      path(d, i % 8 === 0 ? dark : green, i % 8 === 0 ? 1.8 : 1.38)
  }
  return s
}
function trail(pts, c = rust, r = 12, dots = 7) {
  let length = 0
  const lens = pts.map(([x, y], i) =>
    i ? (length += Math.hypot(x - pts[i - 1][0], y - pts[i - 1][1])) : 0,
  )
  const d =
    'M' + pts.map(([x, y]) => x.toFixed(1) + ' ' + y.toFixed(1)).join('L')
  return (
    path(d, pale, 9) +
    path(d, c, 3.8) +
    rep(dots, (t, i) => {
      const [x, y] = pts[lens.findIndex((l) => l >= t * length)]
      return dot(
        x,
        y,
        i === dots - 1 ? r : i === 0 ? 7 : 4.9,
        i === 0 ? pale : c,
        i === 0 ? c : pale,
        3,
      )
    })
  )
}
const projection = {
  sx: 270,
  sy: 158,
  base: 443,
  scale: 115,
  n: 67,
  back: -0.86,
  front: 1.36,
  skew: -27,
}

export function escarpment() {
  const steps = descent(plateau, -0.66, -0.27, project(plateau, projection))
  const at = steps.findIndex((v) => v[1] > 365)
  const [x, y] = steps[at]
  // Conceptual follow-up studies, not additional measured optimization runs.
  const branches = [
    [-92, 134, 'c-21 61 -81 67 -92 134'],
    [39, 175, 'c27 48 6 115 39 175'],
    [217, 113, 'c62 96 139 49 217 113'],
  ].map(([dx,dy,curve]) => {
    const d = 'M' + x + ' ' + y + curve
    return '<g data-branch="">' + path(d,pale,10) +
      path(d,rust,4.3).replace('<path','<path pathLength="1"') +
      dot(x+dx,y+dy,10,pale) + dot(x+dx,y+dy,6.8,rust) + '</g>'
  }).join('')
  return (
    surface(plateau, projection) +
    '<g data-first-run="">' +
    trail(steps.slice(0, at + 1), dark, 7, 4) +
    '</g>' +
    branches +
    `<g transform="translate(${x} ${y})" data-contribution="">
    <path d="M15 0H46" stroke="${pale}" stroke-width="7"/>
    <path d="M15 0H47" stroke="${dark}" stroke-width="1.6"/>
    <rect x="44" y="-33" width="314" height="66" fill="${pale}"/>
    <text x="57" y="-5" font-size="20" font-weight="600" font-family="Jet,monospace" fill="${dark}">Shared contribution</text>
    <text x="57" y="19" font-size="18" font-family="News,Georgia,serif" fill="${green}">One discovery enables another.</text>
    ${dot(0, 0, 14, pale, dark, 2)}${dot(0, 0, 8, rust)}
  </g>`
  )
}
