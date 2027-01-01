import { createRequire } from "node:module";
import { createHash } from "node:crypto";
import { copyFileSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import assert from "node:assert/strict";

const root = resolve("launches/hami/browser");
const requireHami = createRequire(resolve(root, "package.json"));
const { build } = requireHami("esbuild");
const font = readFileSync("public/hami/HamiSans.woff2");
// Keep glyph indices paired with the exact font shipped on this page.
const coverage = resolve("launches/hami/browser/cover.json");
const meta = JSON.parse(readFileSync(coverage));
assert.equal(createHash("sha256").update(font).digest("hex"), meta.sha256);
const ttf = await requireHami("wawoff2").decompress(font);
const hb = resolve(root, "node_modules/harfbuzzjs/dist");
const bundle = await build({
  entryPoints: ["launches/hami/browser/live.js"],
  bundle: true,
  write: false,
  format: "esm",
  target: "es2022",
  minify: true,
  external: ["node:*", "module"],
  loader: { ".wasm": "binary" },
  plugins: [
    {
      name: "local-hami",
      setup(b) {
        b.onResolve({ filter: /^hami-engine$/ }, () => ({
          path: resolve(root, "packages/npm/engine.js"),
        }));
        b.onResolve({ filter: /^\.\/platform\.js$/ }, () => ({
          path: resolve(root, "web/platform.js"),
        }));
        b.onResolve({ filter: /^hami-cover$/ }, () => ({
          path: coverage,
        }));
        b.onResolve({ filter: /^hami-bytes$/ }, () => ({
          path: "font",
          namespace: "local-font",
        }));
        b.onLoad({ filter: /.*/, namespace: "local-font" }, () => ({
          contents: ttf,
          loader: "binary",
        }));
        // Supply the WASM bytes directly so the same module runs under file://.
        b.onLoad({ filter: /harfbuzzjs\/dist\/index\.mjs$/ }, () => {
          const src = readFileSync(resolve(hb, "index.mjs"), "utf8");
          assert(src.includes("await createHarfBuzz()"));
          return {
            contents:
              'import wasmBinary from "./harfbuzz.wasm";\n' +
              src.replace(
                "await createHarfBuzz()",
                "await createHarfBuzz({wasmBinary})"
              ),
            resolveDir: hb,
          };
        });
      },
    },
  ],
});
writeFileSync(".chat-assets/live.mjs", bundle.outputFiles[0].contents);
const runtime = resolve(root,"node_modules/@wllama/wllama");
const target = ".chat-assets/local-qwen3";
const parts = Array.from({length:32}, (_,i) => "part-"+i+".js");
const notices = [
  "Qwen3-0.6B by Qwen, Q4_K_M quantization by Unsloth. Apache License 2.0.",
  "https://huggingface.co/Qwen/Qwen3-0.6B/tree/c1899de289a04d12100db370d81485cdf75e47ca",
  "https://huggingface.co/unsloth/Qwen3-0.6B-GGUF/tree/50968a4468ef4233ed78cd7c3de230dd1d61a56b",
  "Qwen3-0.6B-Q4_K_M.gguf is served unchanged as model.gguf.",
  "Wllama 4.1.0 was bundled with classic worker loading. Includes llama.cpp.",
  ...["NOTICE","LICENSE","LLAMA-LICENSE","node_modules/@wllama/wllama/LICENCE"].map(f=>readFileSync(resolve(root,f),"utf8")),
  ...["harfbuzzjs","@noble/hashes"].map(pkg=>pkg+"\n"+readFileSync(resolve(root,"node_modules",pkg,"LICENSE"),"utf8")),
  readFileSync("public/hami/OFL.txt","utf8"),
];
writeFileSync(".chat-assets/notices.txt",notices.join("\n\n"));
writeFileSync(
  target + "/wasm.js",
  'document.currentScript.bytes="' +
    readFileSync(runtime + "/esm/wasm/wllama.wasm", "base64") +
    '";'
);

copyFileSync(runtime + "/LICENCE", target + "/WLLAMA-LICENCE.txt");
const source = readFileSync(runtime + "/esm/index.js", "utf8");
const workerSource = source.replace(
  'new Worker(workerURL, { type: "module" })',
  "new Worker(workerURL)"
);
if (workerSource === source) throw Error("Review local worker compatibility");
await build({
  // Module workers cannot load blob:null URLs from a file:// document in
  // Chrome. This specific self-contained worker has no import statements.
  stdin: { contents: workerSource, resolveDir: resolve(runtime, "esm") },
  format: "iife",
  bundle: true,
  globalName: "HamiWasm",
  outfile: target + "/runtime.js",
  minify: true,
  target: "es2022",
});
writeFileSync(
  target + "/runtime.js",
  "\nHamiWasm.parts=" + JSON.stringify(parts) + ";",
  { flag: "a" }
);
