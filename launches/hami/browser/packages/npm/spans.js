import rules from "./rules.js";
import core from "./core.js";

const order = (a, b) => a.start - b.start || b.end - a.end;

// Gate supplies validated triples. Preserve original objects on the postal path.
export function merge(text, hits, postal = null, packs = false) {
  const gate = text === null;
  const rows = postal ? hits.concat(postal.sort(order)) : gate || packs ? hits : hits.sort(order);
  if (!rows.length) return [];
  const labels = ["PII"], base = 2 + 3 * rows.length;
  const data = new Uint32Array(2 * base);
  data[0] = packs ? 3 : postal ? 2 : Number(gate);
  data[1] = hits.length;
  rows.forEach((h, i) => {
    const [a, b, type] = gate ? h : [h.start, h.end, h.type];
    let id = packs ? 4 * (i + 1) + ["mask", "censor", "remove", "spoof"].indexOf(h.action)
      : gate ? labels.indexOf(type) : i + 1;
    if (id < 0) id = labels.push(type) - 1;
    data.set([a, b, id], 2 + 3 * i);
  });
  const end = base + core.context(data), result = [];
  for (let i = base; i < end; i += 3) {
    const start = data[i], stop = data[i+1], id = data[i+2];
    if (gate) result.push({ start, end: stop, type: labels[id] });
    else if (packs) {
      const source = id ? rows[(id >>> 2) - 1] : { type: "SECRETS", action: "mask" };
      result.push({ ...source, start, end: stop });
    } else result.push(id ? rows[id - 1] : { start, end: stop, type: "PII", text: text.slice(start, stop) });
  }
  return result;
}

export function render(text, hits, literal, trim = false) {
  if (!hits.length) return text;
  const values = hits.map(literal);
  const base = values.reduce((n, v) => n + 3 + v.length, 2 + text.length);
  const data = new Uint32Array(2 * base);
  let i = 0;
  data[i++] = text.length;
  data[i++] = +trim;
  function write(s) {
    for (let j = 0; j < s.length; j++) data[i++] = s.charCodeAt(j);
  }
  write(text);
  hits.forEach(({ start, end }, j) => {
    data[i++] = start;
    data[i++] = end;
    data[i++] = values[j].length;
    write(values[j]);
  });
  return readString(data, core(data));
}

export function readString(data, length) {
  const base = data.length / 2, end = base + length;
  let result = "";
  for (let i = base; i < end; i += 8192)
    result += String.fromCharCode.apply(null, data.subarray(i, Math.min(i + 8192, end)));
  return result;
}

export function parse(text, spans) {
  if (!Array.isArray(spans)) throw new Error();
  // Ordered, disjoint spans let us walk UTF-16 once, stopping at the last hit.
  let cursor = 0, unit = 0;
  function offset(target) {
    while (cursor < target) {
      if (unit >= text.length) throw new Error();
      unit += text.codePointAt(unit) > 0xffff ? 2 : 1;
      cursor++;
    }
    return unit;
  }
  return spans.map((row) => {
    if (!Array.isArray(row) || row.length !== 3) throw new Error();
    const [a, b, type] = row;
    if (
      !Number.isInteger(a) ||
      !Number.isInteger(b) ||
      a < cursor ||
      b <= a ||
      b > text.length ||
      !rules.types.includes(type)
    )
      throw new Error();
    const start = offset(a),
      end = offset(b);
    return { start, end, type, text: text.slice(start, end) };
  });
}
