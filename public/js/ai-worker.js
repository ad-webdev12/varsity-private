// Runs the model off the main thread so the page stays smooth.
import * as ort from "../ai/ort.wasm.min.mjs";
import { makeEmbedder } from "./embed.js";

ort.env.wasm.numThreads = 1;
ort.env.wasm.wasmPaths = new URL("../ai/", import.meta.url).href;

const ready = (async () => {
  const [session, vocab] = await Promise.all([
    ort.InferenceSession.create(new URL("../ai/minilm.onnx", import.meta.url).href, { executionProviders: ["wasm"] }),
    fetch(new URL("../ai/vocab.json", import.meta.url)).then((r) => { if (!r.ok) throw new Error("vocab missing"); return r.json(); }),
  ]);
  return makeEmbedder(ort, session, vocab);
})();
ready.catch(() => {});

onmessage = async ({ data: { id, texts } }) => {
  try { postMessage({ id, vectors: await (await ready)(texts) }); }
  catch (e) { postMessage({ id, error: String(e?.message ?? e) }); }
};
