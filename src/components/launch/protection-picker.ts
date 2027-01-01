const controls = document.querySelector<HTMLFieldSetElement>("[data-protections]");
  if (controls) {
    const boxes = [...controls.querySelectorAll<HTMLInputElement>('input[type="checkbox"]')];
    const threshold = controls.querySelector<HTMLInputElement>('input[type="range"]')!;
    const python = document.querySelector<HTMLElement>("#install [data-python]")!;
    const node = document.querySelector<HTMLElement>("#install [data-node]")!;
    function refresh() {
      const selected = boxes.filter(box => box.checked).map(box => box.value);
      const custom = selected.includes("toxicity");
      const model = selected.length === 1 ? JSON.stringify(selected[0]) : JSON.stringify(selected).replaceAll(",", ", ");
      const notes = [
        "Masks personal details.",
        "Blocks recognized credentials.",
        "Censors listed words.",
        "Supply a local score function. No toxicity model is included.",
      ];
      controls!.querySelector("[data-summary]")!.textContent = selected.length
        ? boxes.flatMap((box,i) => box.checked ? [notes[i]] : []).join(" ")
        : "Select a protection to generate code.";
      controls!.querySelector<HTMLElement>("[data-threshold]")!.hidden = !custom;
      controls!.querySelector("output")!.textContent = threshold.value;
      python.parentElement!.hidden = node.parentElement!.hidden = !selected.length;
      if (!selected.length) return;
      const py = custom
        ? `def make_guard(score):
    return Hami(
        model=${model},
        classifiers={"toxicity": score},
        thresholds={"toxicity": ${threshold.value}},
    )`
        : `guard = Hami(model=${model})
result = guard.protect("Email ada@example.org")
if not result["blocked"]:
    print(result["text"])`;
      const js = custom
        ? `function makeGuard(score) {
  return Hami.load({
    model: ${model},
    classifiers: { toxicity: score },
    thresholds: { toxicity: ${threshold.value} },
  });
}`
        : `const guard = await Hami.load({ model: ${model} });
try {
  const result = guard.protect("Email ada@example.org");
  if (!result.blocked) console.log(result.text);
} finally {
  guard.close();
}`;
      python.textContent = "from hami import Hami\n\n" + py;
      node.textContent = 'import { Hami } from "@najdresearch/hami";\n\n' + js;
    }
    controls.hidden = false;
    controls.addEventListener("input",refresh);
    refresh();
  }
