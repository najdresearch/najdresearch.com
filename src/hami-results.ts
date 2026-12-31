import baselines from "./data/hami-detector-results.json";
import model from "./data/hami-pii.json";

export { model };
export const hub = "https://huggingface.co/najdresearch/hami-pii";
export const revision = "f22ef3713e0c8805842553bd8e57af18a2ab9427";
export const published = hub + "/blob/" + revision;
export const detector = "hami-pii";
export const percent = (ratio: number) =>
  new Intl.NumberFormat("en", {
    style: "percent",
    maximumFractionDigits: 2,
  }).format(ratio);
export const count = (n: number) => n.toLocaleString("en");
export const size = (bytes: number) => (bytes / 2 ** 20).toFixed(2) + " MiB";

// Only the six RC94 panels have a comparable Model B score. Never put the
// older detector's enterprise, overlay or fixture results under the new name.
const panelIds: Record<string, string> = {
  Bisher: "test/bisher/ar",
  Sitr: "test/sitr/ar",
  Ai4Privacy: "test/ai4privacy/en",
  Gretel: "test/gretel/en",
  "Gretel (PIIMB)": "test/gretel_piimb/en",
  "Nemotron (PIIMB)": "test/nemotron/en",
};
const { rc93: previous, ...peers } = baselines.detectors;
const slices = model.sixSlices.datasets.map(row => {
  const panel = panelIds[row.name];
  const base = baselines.slices.find(
    s => s.group === "test" && s.slices.length === 1 && s.slices[0] === panel
  );
  if (
    !base ||
    !panel.endsWith("/" + row.language) ||
    row.clean ||
    base.systems.some(s => s.positive !== row.sensitive)
  ) {
    throw Error("Incompatible benchmark panel " + row.name);
  }
  const hami = {
    positive: row.sensitive,
    miss: row.sensitive - row.fullyCovered,
    clean: 0,
    alarm: 0,
  };
  return {
    ...base,
    label: row.name,
    hami,
    systems: [
      { id: detector, name: model.model, ...hami },
      ...base.systems
        .filter(s => s.id !== baselines.source.candidate)
        .map(s => (s.id === "sans" ? { ...s, name: "Najd Hami PII Sans" } : s)),
    ],
  };
});
const total = model.sixSlices.rc94;
if (
  baselines.source.candidate !== "rc93" ||
  !previous ||
  slices.length !== 6 ||
  new Set(slices.map(s => s.slices[0])).size !== 6 ||
  slices.reduce((sum, s) => sum + s.hami.positive, 0) !== total.sensitive ||
  slices.reduce((sum, s) => sum + s.hami.positive - s.hami.miss, 0) !==
    total.fullyCovered
) {
  throw Error("Invalid release comparison");
}

export const report = {
  source: {
    repository: "najdresearch/hami-pii",
    revision,
    candidate: detector,
    path: "benchmarks.json",
    wasmSHA256: model.wasmSHA256,
    peerSource: {
      repository: baselines.source.repository,
      revision: baselines.source.revision,
      path: baselines.source.path,
    },
  },
  metric: model.metrics,
  rows: [
    {
      label: "Six development slices",
      slices: slices.flatMap(s => s.slices),
      hami: {
        positive: total.sensitive,
        miss: total.sensitive - total.fullyCovered,
        clean: 0,
        alarm: 0,
      },
    },
  ],
  slices,
  detectors: {
    [detector]: {
      approach: "Hybrid",
      artifact: "WebAssembly detector",
      bytes: model.runtime.pythonWasm.engineBytes,
      sizeSource: { revision, path: "hami-pii.wasm" },
    },
    ...peers,
  },
};
