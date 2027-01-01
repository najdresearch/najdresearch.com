import { examples } from "../masked-examples.json";

import { maskRequest } from "./masked-request.js";
import { generate } from "./local-llm.js";
import { flyDetails } from "./flight.js";

function highlight(target, text, ranges) {
  const fragment = document.createDocumentFragment();
  let cursor = 0;
  for (const { start, end } of ranges) {
    const mark = document.createElement("mark");
    mark.textContent = text.slice(start, end);
    fragment.append(text.slice(cursor, start), mark);
    cursor = end;
  }
  fragment.append(text.slice(cursor));
  target.replaceChildren(fragment);
}

export function setupContract(createEngine) {
  const root = document.querySelector("#email-demo");
  const get = id => root.querySelector("#" + id);
  const input = get("contract-input");
  // Only paint backgrounds behind the native control. Selection, caret,
  // input composition and undo stay entirely in the textarea.
  const mirror = get("prompt-highlights");
  function align() {
    mirror.style.width = input.clientWidth + "px";
    mirror.style.height = input.clientHeight + "px";
    mirror.scrollTop = input.scrollTop;
    mirror.scrollLeft = input.scrollLeft;
  }
  input.addEventListener("scroll", align);
  new ResizeObserver(align).observe(input);
  const send = get("contract-send");
  const preview = get("protected-prompt");
  const status = get("contract-status");
  const reply = get("contract-reply");
  const state = get("reply-state");
  const compare = get("compare-reply");
  const arrival = get("arrival");
  const landing = arrival.querySelector("p");
  const edit = get("edit-contract");
  const exchange = root.querySelector(".exchange");
  const composer = get("composer");
  const response = get("response");
  const engine = createEngine();
  const drafts = new Map(
    examples.map(example => [example.lang, example.prompt])
  );
  const languages = root.querySelectorAll("[data-draft-lang]");
  const stop = get("stop-generation");
  let language = "en";
  let request, active, result;

  function endFlight() {
    exchange.removeAttribute("data-busy");
    exchange.removeAttribute("data-receiving");
    input.readOnly = false;
    arrival.hidden = true;
    landing.replaceChildren();
    stop.hidden = true;
  }

  function clearTurn() {
    active?.abort();
    active = null;
    endFlight();
    get("new-prompt").hidden = true;
    response.removeAttribute("data-complete");
    request = result = null;
    reply.removeAttribute("data-restored");
    compare.hidden = true;
    reply.textContent = state.textContent = "";
    edit.hidden = response.hidden = true;
    composer.hidden = false;
    get("prompt-label").textContent = "AI assistant sees";
  }

  function prepare() {
    clearTurn();
    send.disabled = true;
    const text = input.value;
    const example = examples.find(item => item.prompt === text);
    get("replay").hidden = !example;
    get("replay").disabled = true;
    get("response").querySelector("h3").textContent = "AI assistant";
    preview.textContent = "";
    preview.scrollTop = reply.scrollTop = 0;
    mirror.replaceChildren();
    if (!text.trim() || text.length > 2000) {
      preview.textContent = "Your preview will appear here.";
      status.textContent = "Enter 1–2,000 characters.";
      return;
    }
    try {
      const spans = engine.detect(text);
      highlight(mirror, text, spans);
      if (text.endsWith("\n")) mirror.append("\u200b");
      align();

      const turn = maskRequest(text, spans);
      highlight(preview, turn.masked, turn.ranges);
      request = { ...turn, example };
      status.textContent = spans.length
        ? spans.length +
          (spans.length === 1 ? " detail masked" : " details masked")
        : "No matches. Review before sending.";
      get("replay").disabled = !example || turn.masked !== example.masked;
      send.disabled = false;
    } catch {
      clearTurn();
      status.textContent = "Couldn’t protect this prompt. Try editing it.";
    }
  }

  function showReply(local) {
    const view = local ? result.local : result.raw;
    reply.toggleAttribute("data-restored", local);
    highlight(reply, view.text, view.ranges);
    compare.hidden = !view.ranges.length;
    compare.textContent = local ? "Show AI reply" : "Restore details";
    state.textContent = local
      ? result.missing
        ? "Some placeholders are missing. Check the reply."
        : "Restored on this device"
      : result.raw.ranges.length
        ? "AI reply with placeholders"
        : result.missing
          ? "No matching placeholders in this reply."
          : "No details to restore.";
  }
  compare.onclick = () => showReply(!reply.hasAttribute("data-restored"));

  async function submit(replay = false) {
    if (send.disabled || !request || active) return;
    if (replay ? get("replay").disabled : send.hidden) return;
    const run = new AbortController();
    active = run;
    send.disabled = true;
    const turn = request;
    request = null;
    get("replay").disabled = true;
    input.readOnly = true;
    exchange.setAttribute("data-busy", "");
    stop.hidden = false;
    try {
      status.textContent = turn.ranges.length ? "Masking details…" : "Sending…";
      await flyDetails(exchange, mirror, preview, turn.ranges, run.signal);
      if (run.signal.aborted) return;
      status.textContent = replay ? "Replaying example" : "Sent to local model";
      get("prompt-label").textContent = replay
        ? "Saved prompt"
        : "Sent to local model";
      exchange.setAttribute("data-receiving", "");
      response.hidden = false;
      reply.textContent = "Opening the local model…";
      let answer;
      if (replay) {
        response.querySelector("h3").textContent = "AI assistant · Saved reply";
        answer = turn.example.reply;
      } else
        answer = await generate(
          turn.masked,
          run.signal,
          progress => {
            if (run.signal.aborted) return;
            reply.textContent =
              progress === 101
                ? "Thinking…"
                : progress === 100
                  ? "Starting Qwen3 0.6B…"
                  : "Loading local model · " + progress + "%";
          },
          text => {
            if (run.signal.aborted) return;
            reply.textContent = text;
          }
        );
      if (run.signal.aborted) return;
      result = turn.restore(answer);
      composer.hidden = true;
      showReply(false);
      if (result.raw.ranges.length) {
        state.textContent = "Restoring on your device…";
        compare.hidden = true;
        arrival.hidden = false;
        highlight(landing, result.local.text, result.local.ranges);
        await flyDetails(
          exchange,
          reply,
          landing,
          result.raw.ranges,
          run.signal,
          "reply"
        );
        if (run.signal.aborted) return;
        showReply(true);
      }
      response.dataset.complete = "true";
    } catch (error) {
      if (run.signal.aborted) return;
      composer.hidden = true;
      response.hidden = false;
      reply.textContent =
        error.message === "Missing local model assets"
          ? "Model unavailable. Check your connection and retry, or replay the saved example."
          : "Qwen3 0.6B couldn’t finish this reply. Try a shorter prompt in a recent desktop Chrome browser.";
      state.textContent = "No external service was used.";
    } finally {
      if (active === run) {
        active = null;
        endFlight();
        edit.hidden = false;
        get("new-prompt").hidden = false;
      }
    }
  }

  function reset(text) {
    input.value = text;
    prepare();
  }
  stop.onclick = edit.onclick = () => {
    prepare();
    input.focus();
  };
  get("new-prompt").onclick = () => {
    reset("");
    input.focus();
  };
  get("clear-prompt").onclick = () => {
    reset("");
    input.focus();
  };
  function selectDraft(next) {
    if (next === language) return;
    drafts.set(language, input.value);
    language = next;
    for (const option of languages)
      option.setAttribute(
        "aria-pressed",
        String(option.dataset.draftLang === language)
      );
    reset(drafts.get(language) ?? examplePrompt());
  }

  for (const option of languages) {
    option.disabled = false;
    option.onclick = () => selectDraft(option.dataset.draftLang);
  }
  const examplePrompt = () =>
    examples.find(example => example.lang === language).prompt;
  const resetExample = () => reset(examplePrompt());
  get("contract-reset").onclick = resetExample;
  input.oninput = prepare;
  input.onkeydown = event => {
    if (event.key === "Enter" && !event.shiftKey && !event.isComposing) {
      event.preventDefault();
      submit();
    }
  };
  send.onclick = () => submit();
  get("replay").onclick = () => submit(true);
  window.addEventListener("pagehide", () => {
    drafts.clear();
    resetExample();
  });
  input.disabled = false;
  resetExample();
}
