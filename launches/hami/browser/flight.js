const reduced = matchMedia("(prefers-reduced-motion: reduce)");

export async function flyDetails(
  exchange,
  source,
  target,
  spans,
  signal,
  direction = "send"
) {
  if (
    !spans.length ||
    reduced.matches ||
    document.hidden ||
    !exchange.getAnimations
  )
    return;

  const layer = exchange.querySelector(".travellers");
  const gate = exchange.querySelector(".crossing img");
  const origins = source.querySelectorAll("mark");
  const destinations = target.querySelectorAll("mark");
  // Both sets of marks follow the text for this leg, even if the reply
  // reordered placeholders or omitted one.
  const flights = [];
  const seen = new Set();
  for (const [index, { type }] of spans.entries()) {
    if (seen.has(type)) continue;
    const start = origins[index];
    const end = destinations[index];
    if (!start || !end) continue;
    flights.push({ start, end });
    seen.add(type);
    if (flights.length === 2) break;
  }
  if (!flights.length) return;

  // All coordinates are relative to the exchange, including when the gate is
  // between stacked panels. Keep wrapped names together during the crossing.
  const bounds = layer.getBoundingClientRect();
  const center = element => {
    const box = element.getBoundingClientRect();
    return [
      box.left + box.width / 2 - bounds.left,
      box.top + box.height / 2 - bounds.top,
    ];
  };
  const [gx, gy] = center(gate);
  layer.style.setProperty("--gate-x", gx + "px");
  layer.style.setProperty("--gate-y", gy + "px");

  // JavaScript supplies positions for the actual matched text. CSS owns the
  // timing and plays the second half in reverse, starting under the logo.
  function travel(mark, side, arriving, index) {
    const actor = document.createElement("bdi");
    actor.dataset.traveller = side;
    actor.toggleAttribute("data-arriving", arriving);
    actor.dir = "auto";
    actor.textContent = mark.textContent;
    layer.append(actor);
    const [x, y] = center(mark);
    const scale = Math.min(1, (bounds.width - 14) / actor.offsetWidth);
    const inset = (actor.offsetWidth * scale) / 2 + 6;
    const panel = mark.parentElement.getBoundingClientRect();
    const top = panel.top - bounds.top;
    const bottom = panel.bottom - bounds.top;
    actor.style.setProperty("--step", index);
    actor.style.setProperty("--fit", scale);
    actor.style.setProperty(
      "--x",
      Math.max(inset, Math.min(bounds.width - inset, x)) + "px"
    );
    actor.style.setProperty("--y", Math.max(top, Math.min(bottom, y)) + "px");
  }

  let cancelled = false;
  function cancel() {
    if (cancelled) return;
    cancelled = true;
    for (const { end } of flights) {
      end.removeAttribute("data-landing");
      end.style.removeProperty("--step");
    }
    layer.replaceChildren();
    delete exchange.dataset.flight;
  }
  const resize = new ResizeObserver(() => {
    const box = layer.getBoundingClientRect();
    if (box.width !== bounds.width || box.height !== bounds.height) cancel();
  });
  exchange.dataset.flight = direction;
  try {
    for (const [i, { start, end }] of flights.entries()) {
      travel(start, direction === "send" ? "original" : "masked", false, i);
      travel(end, direction === "send" ? "masked" : "original", true, i);
      end.style.setProperty("--step", i);
      end.setAttribute("data-landing", "");
    }
    signal.addEventListener("abort", cancel, { once: true });
    resize.observe(layer);
    reduced.addEventListener("change", cancel, { once: true });
    document.addEventListener("visibilitychange", cancel, { once: true });
    const animations = layer.getAnimations({ subtree: true });
    await Promise.allSettled(animations.map(a => a.finished));
  } finally {
    signal.removeEventListener("abort", cancel);
    resize.disconnect();
    reduced.removeEventListener("change", cancel);
    document.removeEventListener("visibilitychange", cancel);
    cancel();
  }
}
