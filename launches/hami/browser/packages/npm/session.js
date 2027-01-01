import { randomBytes, hex } from "./platform.js";
import { types } from "./spoof.js";
import core from "./core.js";

const token = /⟦[A-Z_0-9]+:[a-f0-9]{32}⟧/gu;
const ambiguous = "Ambiguous spoofed text. Use mask mode for this request.";
const left = /[\p{L}\p{N}\p{M}_@][.+-]?$/u;
const right = /^[.+-]?[\p{L}\p{N}\p{M}_@]/u;
const attached = (text, end) => left.test(text.slice(Math.max(0, end - 3), end));
const table = (id, length) => Uint8Array.from({length}, (_, f) => core.context(id, f, 0));
const policy = table(80, 64), register = table(81, 32);

class Request {
  #text;
  #entries = new Map();
  #pattern;
  #prefixes = new Set();

  constructor(parts, spans, masked) {
    this.#text = parts.join("");
    const expected = [];
    let pos = 0;
    for (const [i, item] of spans.entries()) {
      const alias = parts[2 * i + 1];
      const old = this.#entries.get(alias);
      pos += parts[2 * i].length;
      const conflict = !!old && (old.type !== item.type || old.text !== item.text);
      const prefix = this.#text[pos - 1];
      const name = item.type === "PERSON" || (item.type === "ACCOUNT" && item.text.startsWith("حساب-"));
      const arabic = /[بلو]/u.test(prefix);
      const joined = arabic && attached(this.#text, pos - 1);
      const action = register[+conflict + 2*masked + 4*name + 8*arabic + 16*joined];
      if (!action) throw new Error(ambiguous);
      this.#entries.set(alias, item);
      if (action === 1) continue;
      if (action === 3) this.#prefixes.add(prefix + alias);
      expected.push([pos, alias]);
      pos += alias.length;
    }
    if (masked) this.#pattern = token;
    else if (expected.length) {
      const keys = [...this.#entries.keys()].sort((a, b) => b.length - a.length);
      this.#pattern = new RegExp(keys.map(k => k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|"), "gu");
      let i = 0;
      this.#visit(this.text, null, (alias, pos) => {
        if (pos !== expected[i]?.[0] || alias !== expected[i]?.[1]) throw new Error(ambiguous);
        i++;
      });
      if (i !== expected.length) throw new Error(ambiguous);
    }
  }

  get text() { return this.#text; }

  #visit(text, allowed, visit) {
    if (!this.#pattern) return text;
    return text.replace(this.#pattern, (alias, start) => {
      const end = start + alias.length;
      let flags = 1;
      if (this.#pattern !== token) {
        flags = 2 * right.test(text.slice(end, end + 3)) + 4 * attached(text, start);
        if (this.#prefixes.size && this.#prefixes.has(text[start - 1] + alias) && !attached(text, start - 1)) flags |= 8;
      }
      const entry = this.#entries.get(alias);
      if (!allowed) flags += 48; // Range previews need no mapping.
      else if (entry) flags += allowed.has(entry.type) ? 48 : 16;
      const action = policy[flags];
      if (action > 1) throw new Error("Unknown mask reference");
      return action ? visit(alias, start, entry) ?? alias : alias;
    });
  }

  aliasRanges(text) {
    if (!this.#entries) throw new Error("Request closed");
    if (typeof text !== "string") throw new TypeError("Expected a string");
    const ranges = [];
    this.#visit(text, null, (alias, start) => { ranges.push({start, end: start + alias.length}); });
    return ranges;
  }

  restore(response, allow = null) {
    return this.#restore(response, allow, null);
  }

  restoreWithRanges(response, allow = null) {
    const ranges = [];
    return { text: this.#restore(response, allow, ranges), ranges };
  }

  #restore(response, allow, ranges) {
    if (!this.#entries) throw new Error("Request closed");
    if (typeof response !== "string") throw new TypeError("Expected a response string");
    if (allow !== null && (typeof allow === "string" || !allow[Symbol.iterator]))
      throw new TypeError("Expected a collection of types");
    const allowed = allow === null ? types : new Set(allow);
    for (const label of allowed) if (!types.has(label)) throw new Error("Unknown entity type");
    if (this.#pattern === token && /[⟦⟧]/u.test(response.replace(token, "")))
      throw new Error("Malformed mask reference");
    let shift = 0;
    return this.#visit(response, allowed, (alias, i, {text}) => {
      if (ranges && text !== alias) {
        const start = i + shift;
        ranges.push({ start, end: start + text.length });
        shift += text.length - alias.length;
      }
      return text;
    });
  }

  close() {
    this.#prefixes.clear();
    this.#entries = this.#pattern = null;
    this.#text = "";
  }

  toJSON() { throw new Error("Local request mappings cannot be serialized"); }
}

export function prepareSession(text, spans, mode, spoofer) {
  if (mode === "spoof")
    return spoofer.replace(text, spans, (parts, items) => new Request(parts, items, false));
  if (mode !== "mask") throw new Error("Expected mask or spoof");
  if (/[⟦⟧]/u.test(text)) throw new Error("Reserved mask delimiter");
  const parts = [], tokens = new Map();
  let pos = 0;
  for (const item of spans) {
    const id = item.type + ":" + item.text;
    if (!tokens.has(id)) tokens.set(id, "⟦" + item.type + ":" + hex(randomBytes(16)) + "⟧");
    parts.push(text.slice(pos, item.start), tokens.get(id));
    pos = item.end;
  }
  parts.push(text.slice(pos));
  return new Request(parts, spans, true);
}
