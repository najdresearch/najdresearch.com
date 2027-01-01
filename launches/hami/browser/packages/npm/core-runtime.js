import bytes from "./core-bytes.js";

export const { memory, __heap_base, runs, spans, kind, render, merge, context, alias } =
  new WebAssembly.Instance(new WebAssembly.Module(bytes)).exports;
