// Keep the label key in this turn only. The SDK's standalone mask(text)
// intentionally returns just a string and cannot restore a reply by itself.
const labelPattern = /\[[A-Z][A-Z0-9_]*\]/gu;

export function maskRequest(draft, spans) {
  const reserved = new Set(draft.match(labelPattern));
  const groups = new Map();
  for (const { type, text } of spans) {
    if (!groups.has(type)) groups.set(type, new Set());
    groups.get(type).add(text);
  }

  const labels = new Map();
  const originals = new Map();
  for (const [type, values] of groups) {
    const simple = "[" + type + "]";
    let index = 0;
    for (const value of values) {
      let label = simple;
      if (values.size > 1 || reserved.has(label)) {
        do {
          label = "[" + type + "_" + ++index + "]";
        } while (reserved.has(label));
      }
      reserved.add(label);
      labels.set(type + ":" + value, label);
      originals.set(label, { type, value });
    }
  }

  let masked = "";
  let cursor = 0;
  const ranges = [];
  for (const { start, end, type, text } of spans) {
    if (start < cursor || draft.slice(start, end) !== text)
      throw Error("Invalid match offsets");
    masked += draft.slice(cursor, start);
    const left = masked.length;
    masked += labels.get(type + ":" + text);
    ranges.push({ start: left, end: masked.length, type });
    cursor = end;
  }
  masked += draft.slice(cursor);

  // One pass over the actual reply handles repeats and reordered labels.
  // Never substitute a label the writer typed or one the model invented.
  function restore(answer) {
    const returned = new Set();
    const raw = { text: answer, ranges: [] };
    const local = { text: "", ranges: [] };
    let offset = 0;
    for (const { 0: label, index } of answer.matchAll(labelPattern)) {
      const original = originals.get(label);
      if (!original) continue;
      const { type, value } = original;
      returned.add(label);
      local.text += answer.slice(offset, index);
      offset = index + label.length;
      raw.ranges.push({ start: index, end: offset, type });
      const start = local.text.length;
      local.text += value;
      local.ranges.push({ start, end: local.text.length, type });
    }
    local.text += answer.slice(offset);
    return { raw, local, missing: returned.size < originals.size };
  }
  return { masked, ranges, restore };
}
