// Browser and source demo. SDK staging replaces this module with Node-API.
import { memory, __heap_base, runs, spans, kind, render, merge, context, alias } from "./core-runtime.js";
const base = __heap_base.value;

export default function core(words, n, count, typed) {
  if (arguments.length === 3) return kind(words, n, count);
  return invoke(render, words, n, count, typed);
}
function invoke(op, words, n, count, typed) {
  const extra = base + words.byteLength - memory.buffer.byteLength;
  if (extra > 0) memory.grow(Math.ceil(extra / 65536));
  const view = new Uint32Array(memory.buffer, base, words.length);
  view.set(words);
  const size = n === undefined ? op(base, words.length) :
    count === undefined ? runs(base, n) : spans(base, n, count, typed);
  if (n === undefined) words.set(view.subarray(words.length / 2), words.length / 2);
  else if (size >= 0) words.set(view.subarray(n, 2 * n + size), n);
  view.fill(0);
  if (size < 0) throw new Error("Invalid span buffer");
  return size;
}
core.alias = words => invoke(alias, words);
core.context = (...args) => args.length === 1 ? invoke(merge, args[0]) : context(...args);
