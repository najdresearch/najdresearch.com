import { readString } from "./spans.js";
import { isIP, mac, firstWord, hex, randomBytes } from "./platform.js";
import core from "./core.js";
import rules from "./rules.js";
export const types = new Set(rules.types);
const formatted = new Set(rules.formatted);
export const clean = (s) =>
  s
    .replace(/[\u200e\u200f\u061c]/gu, "")
    .replace(/[٠-٩۰-۹]/gu, (c) => String(c.charCodeAt(0) & 15));
function canonical(kind, raw) {
  const value = clean(raw).toLowerCase();
  if (kind === "PERSON" || kind === "LOCATION")
    return value.normalize("NFKD").replace(/ـ|[^\p{L}\p{N}]/gu, "");
  if (kind === "IP") {
    if (!isIP(value)) throw new Error("Invalid IP address");
    return isIP(value) === 6
      ? new URL("http://[" + value + "]/").hostname.slice(1, -1)
      : value;
  }
  if (kind === "EMAIL") return value.trim();
  if (!formatted.has(kind)) return value;
  if (kind === "IBAN") return value.replace(/[\s-]/g, "").toUpperCase();
  let digits = value.replace(/[^0-9]/g, "");
  if (kind === "DATE" && /^\d{2}[-/]/.test(value))
    return digits.slice(4) + digits.slice(2, 4) + digits.slice(0, 2);
  if (kind === "PHONE") {
    if (digits.startsWith("00")) digits = digits.slice(2);
    if (/^(?:9660?|0)[15]\d{8}$/.test(digits)) return "966" + digits.slice(-9);
    if (digits.length === 10 && !value.startsWith("+")) return "1" + digits;
  }
  return digits;
}

function alias(kind, source, payload) {
  const len = typeof payload === "string" ? payload.length : 0;
  const base = 40 + source.length + len;
  const data = new Uint32Array(2 * base);
  data.set([rules.names.indexOf(kind), source.length, len]);
  for (let i = 0; i < source.length; ++i) data[3+i] = source.charCodeAt(i);
  if (len) {
    for (let i = 0; i < len; ++i) data[3+source.length+i] = payload.charCodeAt(i);
  } else data.set(payload, 3+source.length);
  return readString(data, core.alias(data));
}

function checkMap(obj, allowed) {
  if (!obj || typeof obj !== "object" || Array.isArray(obj) ||
      Object.keys(obj).some(k => !allowed.has(k)))
    throw new Error("Invalid spoof settings");
}
function entries(values) {
  if (typeof values === "string") throw new TypeError("Expected a collection");
  const items = [...values];
  if (items.some((v) => typeof v !== "string" || !v.trim()))
    throw new Error("Invalid entry");
  return items;
}

export class Spoofer {
  constructor(meta, names, directory, config, addressCandidate) {
    this.addressCandidate = addressCandidate;
    checkMap(config, new Set(["seed", "preserve_format", "name_style", "pools", "equivalents"]));
    const { seed, preserve_format = true, name_style = "international", pools = {} } = config;
    if (seed !== undefined && (typeof seed !== "string" || !seed.length))
      throw new Error("Invalid seed");
    if (typeof preserve_format !== "boolean" || !["international", "saudi"].includes(name_style))
      throw new Error("Invalid spoof settings");
    this.seed = seed;
    this.preserve = preserve_format;
    const profile = name_style === "saudi" ? meta.saudi : meta.aliases;
    this.pools = {
      PERSON: profile.given.flatMap((g) =>
        profile.family.map((f) => g.map((v, i) => v + " " + f[i])),
      ),
      LOCATION: meta.saudi.locations,
    };
    this.links = { PERSON: new Map(), LOCATION: new Map() };
    const link = (kind, group) => {
      const values = entries(group).map((v) => canonical(kind, v));
      if (values.length < 2 || values.some((v) => !v))
        throw new Error("Invalid equivalent spellings");
      const table = this.links[kind];
      const roots = new Set(values.map((v) => table.get(v)).filter(Boolean));
      if (roots.size > 1) throw new Error("Conflicting equivalent spellings");
      const root = roots.values().next().value ?? values[0];
      for (const v of values) table.set(v, root);
    };
    for (const [kind, pairs] of Object.entries(this.pools))
      for (const pair of pairs) link(kind, pair);
    const groups = config.equivalents ?? {};
    checkMap(groups, new Set(["PERSON", "LOCATION"]));
    for (const [k, items] of Object.entries(groups)) {
      if (!Array.isArray(items)) throw new Error("Expected groups");
      for (const group of items) link(k, group);
    }
    checkMap(pools, types);
    checkMap(directory, types);
    for (const [k, values] of Object.entries(pools)) {
      this.pools[k] = entries(values).map((v) => [v]);
      if (!this.pools[k].length) throw new Error("Empty alias pool");
    }
    this.excluded = new Set(entries(names).map(v => this.identity("PERSON", v)));
    for (const [k, values] of Object.entries(directory))
      for (const v of entries(values)) this.excluded.add(this.identity(k, v));
    this.reset();
  }

  identity(kind, value) {
    const v = canonical(kind, value);
    return this.links[kind]?.get(v) ?? v;
  }

  tag(source) {
    return hex(mac(this.secret, "reserve|" + source));
  }

  reset() {
    this.secret = this.seed ?? randomBytes(32);
    this.mapping = new Map();
    this.reserved = new Set([...this.excluded, ""].map(v => this.tag(v)));
  }

  replace(text, spans, prepare) {
    const pending = new Map();
    const sources = spans.map(s => this.identity(s.type, s.text));
    const occupied = new Set(sources.map(v => this.tag(v)));
    const parts = [];
    let pos = 0;
    for (const [i, item] of spans.entries()) {
      const { type: kind, text: raw } = item;
      const source = sources[i];
      const digest = mac(this.secret, kind + "|" + source);
      const id = hex(digest);
      let pair = this.mapping.get(id) ?? pending.get(id);
      const pool = this.pools[kind];
      if (!pair) {
        const offset = pool ? firstWord(digest) : 0;
        for (let attempt = 0; attempt < (pool?.length ?? 1024); attempt++) {
          let proposal;
          if (pool) proposal = pool[(offset + attempt) % pool.length];
          else {
            const d = mac(digest, String(attempt));
            proposal = [kind === "ADDRESS" && this.addressCandidate
              ? this.addressCandidate(raw, d) : alias(kind, source, d)];
          }
          const keys = proposal.map(v => this.tag(this.identity(kind, v)));
          if (keys.every(k => !this.reserved.has(k) && !occupied.has(k))) {
            keys.forEach((k) => occupied.add(k));
            pending.set(id, proposal);
            pair = proposal;
            break;
          }
        }
        if (!pair) throw new Error("No unused " + kind + " alias");
      }
      let value = pair[pair.length > 1 && /[\u0600-\u06ff]/u.test(raw) ? 1 : 0];
      if (this.preserve && !pool && formatted.has(kind)) {
        if (kind === "DATE" && /^\d{2}[-/]/.test(clean(raw)))
          value = value.slice(6) + value.slice(4, 6) + value.slice(0, 4);
        value = alias(kind, raw, value);
      }
      parts.push(text.slice(pos, item.start), value);
      pos = item.end;
    }
    parts.push(text.slice(pos));
    // Validate reversibility before committing any new aliases.
    const result = prepare ? prepare(parts, spans) : parts.join("");
    for (const [id, pair] of pending) this.mapping.set(id, pair);
    for (const k of occupied) this.reserved.add(k);
    return result;
  }
}
