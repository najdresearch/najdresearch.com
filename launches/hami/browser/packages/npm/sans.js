import rules from "./rules.js";
import core from "./core.js";
import { isIP } from "./platform.js";
import { clean } from "./spoof.js";

function key(text) {
  if (typeof text !== "string") throw new TypeError("Expected a string");
  return text
    .normalize("NFKD")
    .toLowerCase()
    .replace(/ـ|[^\p{L}\p{N}]/gu, "");
}

const bank = new RegExp(rules.iban);
const tests = rules.tests.map(([field, pattern], i) =>
  [field, new RegExp(pattern, field === "prefix" ? "i" : "u"), 16 << i]);

function classify(item, text, places, iban) {
  const known = places.has(key(item.text)) ? 1 : item.type === "PERSON" ? 2 : 0;
  if (known) return rules.names[core(known, 0, 0)];
  const value = clean(item.text);
  const ip = isIP(value);
  const compact = value.replace(/[ \t-]/g, "").toUpperCase();
  let flags = 0;
  if (ip === 4 || (ip === 6 && text[item.start - 1] !== ":" && text[item.end] !== ":"))
    flags |= 4;
  if (compact.length === iban[compact.slice(0, 2)] && bank.test(compact)) flags |= 8;
  const digits = value.replace(/[^0-9]/g, "");
  const fields = { value, digits, prefix: text.slice(Math.max(0, item.start - 64), item.start) };
  for (const [field, test, bit] of tests)
    if (test.test(fields[field])) flags |= bit;
  return rules.names[core(flags, digits.length, Number(digits[0] ?? 0))];
}

// Both shapers return run-relative UTF-16 clusters and the original Sans glyph IDs.
export function sans(meta, shaper) {
  const codes = [], names = rules.names.slice(0, 4);
  const typed = !!meta.typed;
  const people = new Set(meta.person);
  for (const id of meta.ids) {
    if (typed) {
      const label = meta.typed[id];
      codes[id] = label ? names.push(label) - 1 : 3;
    } else codes[id] = people.has(id) ? 2 : 1;
  }
  const places = new Set(meta.places.map(key));

  return text => {
    if (!text.length) return [];
    const shape = shaper();
    const n = text.length;
    let words = new Uint32Array(7 * n);
    for (let i = 0; i < n; i++) words[i] = text.charCodeAt(i);
    const stop = 2 * n + core(words, n);
    let pos = 5 * n;
    for (let i = 2 * n; i < stop; i += 2) {
      const start = words[i];
      for (const { cluster, codepoint } of shape(text.slice(start, words[i + 1]))) {
        if (pos + 2 > words.length) {
          const grown = new Uint32Array(words.length * 2);
          grown.set(words);
          words = grown;
        }
        words[pos++] = start + cluster;
        words[pos++] = codes[codepoint] ?? 0;
      }
    }
    const endAt = 2 * n + core(words, n, pos - 5 * n, Number(typed));
    const spans = [];
    for (let i = 2 * n; i < endAt; i += 3) {
      const start = words[i], end = words[i + 1];
      const item = {
        start, end, type: names[words[i + 2]], text: text.slice(start, end),
      };
      if (!typed)
        item.type = classify(item, text, places, meta.iban);
      spans.push(item);
    }
    return spans;
  };
}
