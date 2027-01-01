import { render } from "./spans.js";
import { sans } from "./sans.js";
import { contextualSpans } from "./address.js";
import { addressAlias } from "./address-alias.js";
import * as hb from "harfbuzzjs";
import { prepareSession } from "./session.js";
import { Spoofer } from "./spoof.js";

export class Engine {
  #contextual;
  #batch;
  refine(text, hits) {
    return this.#contextual ? contextualSpans(text, hits) : hits;
  }
  #spoofer;
  #sans;

  static fromBytes(bytes, meta, options) {
    const blob = new hb.Blob(
      bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
    );
    return new this(new hb.Font(new hb.Face(blob)), meta, options);
  }

  constructor(
    font,
    meta,
    {
      companyNames = [],
      companyDict = {},
      spoofConfig = {},
      contextual = false,
    } = {},
    batch,
  ) {
    if (!meta) throw new Error("Use await Hami.load()");
    if (typeof contextual !== "boolean")
      throw TypeError("Expected contextual boolean");
    this.#contextual = contextual;
    this.#spoofer = new Spoofer(
      meta,
      companyNames,
      companyDict,
      spoofConfig,
      contextual ? addressAlias : undefined,
    );
    this.#batch = batch;
    if (font) this.#sans = sans(meta, () => {
      const buffer = new hb.Buffer();
      return run => {
        buffer.reset();
        buffer.addText(run);
        buffer.guessSegmentProperties();
        hb.shape(font, buffer);
        return buffer.getGlyphInfos();
      };
    });
  }

  detectMany(texts) {
    if (!this.#batch) return texts.map((text) => this.detect(text));
    return this.#batch(texts).map((hits, i) => this.refine(texts[i], hits));
  }

  detect(text) {
    if (typeof text !== "string") throw new TypeError("Expected a string");
    if (this.#batch) return this.refine(text, this.#batch([text])[0]);
    return this.refine(text, this.#sans(text));
  }

  redact(text, replacement = "[-----]") {
    if (typeof replacement !== "string")
      throw new TypeError("Expected a string replacement");
    return render(text, this.detect(text), () => replacement);
  }

  remove(text) {
    return render(text, this.detect(text), () => "", true);
  }

  mask(text) {
    return render(text, this.detect(text), (item) => "[" + item.type + "]");
  }

  spoof(text) {
    return this.#spoofer.replace(text, this.detect(text));
  }

  prepare(text, mode = "mask") {
    return prepareSession(text, this.detect(text), mode, this.#spoofer);
  }

  resetSpoof() {
    this.#spoofer.reset();
  }
}
