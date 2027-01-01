// file:// cannot fetch adjacent binary weights. Local script elements deliver
// base64 chunks once, converting each to a Blob before reading the next one.
async function asset(file) {
  if (
    !["file:", "https:"].includes(location.protocol) &&
    !["localhost", "127.0.0.1", "[::1]"].includes(location.hostname)
  ) {
    throw Error("Use HTTPS to load the browser model");
  }
  const script = document.createElement("script");
  const base =
    location.protocol === "file:" ? location.href : location.origin + "/hami/";
  const url = new URL("./local-qwen3/" + file, base);
  script.src = url.href;
  try {
    await new Promise((resolve, reject) => {
      script.onload = resolve;
      script.onerror = () => reject(Error("Missing local model assets"));
      document.head.append(script);
    });
    if (!script.bytes) return;
    const data = Uint8Array.fromBase64
      ? Uint8Array.fromBase64(script.bytes)
      : Uint8Array.from(atob(script.bytes), c => c.charCodeAt(0));
    return new Blob([data], {
      type:
        file === "wasm.js" ? "application/wasm" : "application/octet-stream",
    });
  } finally {
    script.bytes = null;
    script.remove();
  }
}

async function load(progress) {
  if (!window.HamiWasm) await asset("runtime.js");
  const { Wllama, parts } = window.HamiWasm;
  async function weights() {
    if (location.protocol === "file:") {
      const chunks = [];
      for (const file of parts) {
        chunks.push(await asset(file));
        progress(Math.floor((chunks.length * 100) / parts.length));
      }
      return new Blob(chunks);
    }
    const response = await fetch("/hami/local-qwen3/model.gguf", {
      cache: "force-cache",
      redirect: "error",
    });
    if (!response.ok) throw Error("Model unavailable");
    const total = Number(response.headers.get("content-length")) || 396705472;
    let bytes = 0,
      last = 0;
    const meter = new TransformStream({
      transform(chunk, controller) {
        bytes += chunk.byteLength;
        const percent = Math.min(99, Math.floor((bytes * 100) / total));
        if (percent > last) progress((last = percent));
        controller.enqueue(chunk);
      },
    });
    const blob = await new Response(response.body.pipeThrough(meter)).blob();
    if (blob.size !== 396705472) throw Error("Incomplete Qwen3 weights");
    progress(100);
    return blob;
  }
  const [gguf, runtime] = await Promise.all([weights(), asset("wasm.js")]);
  const wasm = URL.createObjectURL(runtime);
  const model = new Wllama({ default: wasm }, { suppressNativeLog: true });
  model.setCompat(null);
  try {
    await model.loadModel([gguf], {
      n_threads: 1,
      n_gpu_layers: 0,
      n_ctx: 3072,
      n_batch: 256,
      n_ubatch: 128,
    });
    return model;
  } catch (error) {
    await model.exit().catch(() => {});
    throw error;
  } finally {
    URL.revokeObjectURL(wasm);
  }
}

let ready;
export async function generate(prompt, signal, progress, onToken) {
  ready ??= load(progress).catch(error => {
    ready = null;
    throw error;
  });
  const model = await ready;
  signal.throwIfAborted();
  progress(101);
  const language = /[\u0600-\u06ff]/.test(prompt) ? "Arabic" : "English";
  const messages = [
    {
      role: "system",
      content:
        language === "Arabic"
          ? "أجب بالعربية باختصار. التزم بالصيغة المطلوبة فقط. لا تخترع تفاصيل. اترك الرموز بين الأقواس المربعة كما هي، وحافظ على الأرقام وأيام الأسبوع."
          : "Answer briefly in English. Return only the requested text. Never invent details. Keep bracketed placeholders, numbers and dates exactly as given.",
    },
  ];
  // Demonstrate concise email formatting with masked details.
  if (
    language === "English" &&
    /\be-?mail\b/i.test(prompt) &&
    /\b(send|write|draft|compose)\b/i.test(prompt)
  ) {
    messages.push(
      {
        role: "user",
        content:
          "Write an email to [PERSON]. Ask her to send the budget to [EMAIL] by Monday.",
      },
      {
        role: "assistant",
        content:
          "Dear [PERSON],\n\nPlease send the budget to [EMAIL] by Monday.\n\nThank you.",
      },
      {
        role: "user",
        content:
          "I want to send an email to [PERSON]. Ask him to forward the updated drawings to [EMAIL] by Tuesday.",
      },
      {
        role: "assistant",
        content:
          "Dear [PERSON],\n\nPlease forward the updated drawings to [EMAIL] by Tuesday.\n\nThank you.",
      }
    );
  }
  if (
    language === "Arabic" &&
    /(?:اكتب|صغ|أرسل|ارسل).*(?:رسالة|بريد)/.test(prompt)
  ) {
    messages.push(
      {
        role: "user",
        content: "اكتب رسالة إلى [PERSON] ليُرسل الميزانية إلى [EMAIL] اليوم.",
      },
      {
        role: "assistant",
        content:
          "مرحبًا [PERSON]، يرجى إرسال الميزانية إلى [EMAIL] اليوم. شكرًا لك.",
      },
      {
        role: "user",
        content:
          "اكتب رسالة إلى [PERSON] ليُرسل المخطط الجديد إلى [EMAIL] غدًا.",
      },
      {
        role: "assistant",
        content:
          "مرحبًا [PERSON]، يرجى إرسال المخطط الجديد إلى [EMAIL] غدًا. شكرًا لك.",
      }
    );
  }
  messages.push({ role: "user", content: prompt });
  let text = "";
  await model.createChatCompletion({
    messages,
    temperature: 0,
    chat_template_kwargs: { enable_thinking: false },
    ...(language === "Arabic" ? { repeat_penalty: 1.0 } : {}),
    max_tokens: 160,
    cache_prompt: false,
    stream: true,
    abortSignal: signal,
    onData(chunk) {
      const part = chunk.choices[0]?.delta?.content;
      if (part && !signal.aborted) {
        text += part;
        onToken(text);
      }
    },
  });
  signal.throwIfAborted();
  if (!text.trim()) throw Error("Empty model response");
  return text;
}
