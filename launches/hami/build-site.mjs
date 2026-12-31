// Build only. A clean checkout serves the recorded walkthrough without a model.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { copyFileSync, createReadStream, mkdirSync, readFileSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
const local = process.env.HAMI_LOCAL === "1";
const rehearsal = process.env.HAMI_REHEARSAL === "1";
const assets = process.env.HAMI_ASSETS_DIR;
const out = rehearsal ? ".rehearsal/site" : "dist";
const run = (bin, ...args) => execFileSync(bin, args, { stdio: "inherit" });
if (local && rehearsal) throw Error("Choose a single build profile");
const bundled = local || (rehearsal && !assets);
if (bundled) run(process.execPath, "launches/hami/build-live.mjs");
run("node_modules/.bin/astro", "check");
run("node_modules/.bin/astro", "build", "--outDir", out);
const dest = join(out, "hami");
for (const name of ["benchmarks", "extension"])
  rmSync(join(dest, name), { recursive: true, force: true });
if (bundled) run(process.execPath, "launches/hami/link-model.mjs", out);
if (local) run(process.execPath, "launches/hami/preview-store.mjs");
else if (assets || rehearsal) {
  const manifest = JSON.parse(readFileSync(new URL("./assets.json", import.meta.url), "utf8"));
  for (const [file, expected] of Object.entries(manifest)) {
    const target = join(dest, file);
    if (assets) {
      mkdirSync(dirname(target), { recursive: true });
      copyFileSync(join(assets, file), target);
    }
    const hash = createHash("sha256");
    for await (const chunk of createReadStream(target)) hash.update(chunk);
    if (hash.digest("hex") !== expected) throw Error("Unexpected demo asset " + file);
  }
} else {
  for (const file of ["live.mjs", "notices.txt"]) rmSync(join(dest, file), { force: true });
  const html = readFileSync(join(dest, "index.html"), "utf8");
  if (/contract-send|live\.mjs|local-qwen3/.test(html) || !html.includes("data-trip"))
    throw Error("Expected the recorded Hami walkthrough only");
}
if (!local) {
  const { protect } = await import("../../ops/static.mjs");
  protect(out, "najdresearch.com");
}
