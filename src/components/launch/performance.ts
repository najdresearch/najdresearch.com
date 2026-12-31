import study from "../../../public/hami/performance.json";

const median = (values: number[]) => {
  if (values.length !== 3 || values.some((n) => !Number.isFinite(n) || n <= 0))
    throw Error("Expected three measurements");
  return [...values].sort((a, b) => a - b)[1];
};
export const profiles = study.detectors.map((d) => ({
  id: d.id,
  name: d.name,
  bytes: d.bytes,
  latency: median(d.medianMs),
  memory: median(d.peakBytes) / 1e6,
}));

export function measures(id: string, bytes: number, score: number) {
  const p = profiles.find((d) => d.id === id);
  if (p && p.bytes !== bytes) throw Error("Detector artifact mismatch: " + id);
  return { score, size: bytes / 1e6, latency: p?.latency, memory: p?.memory };
}

export const metrics = [
  { key: "score", label: "Coverage", unit: "%", digits: 1, max: 100 },
  {
    key: "size",
    label: "File size",
    unit: " MB",
    digits: 2,
    max: Math.max(...profiles.map((d) => d.bytes)) / 1e6,
  },
  {
    key: "latency",
    label: "Median time",
    unit: " ms",
    digits: 2,
    max: Math.max(...profiles.map((d) => d.latency)),
  },
  {
    key: "memory",
    label: "Peak memory",
    unit: " MB",
    digits: 1,
    max: Math.max(...profiles.map((d) => d.memory)),
  },
] as const;

export function cells(values: ReturnType<typeof measures>) {
  return metrics.map((m) => {
    const n = values[m.key];
    return {
      ...m,
      value:
        n === undefined
          ? "—"
          : n.toLocaleString("en-US", {
              minimumFractionDigits: m.digits,
              maximumFractionDigits: m.digits,
            }) + m.unit,
      width: n === undefined ? undefined : (n / m.max) * 100 + "%",
    };
  });
}

export const method =
  "Each detector processed the same 192 messages, 32 from each public test, one at a time on an Apple M4 Pro. We report the median of three runs after eight warm-up calls per run. Peak memory includes the entire process. File size counts the native Hami library or the quantized ONNX model and tokenizer. MB uses decimal units.";
