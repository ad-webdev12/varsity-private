// Runs the model off the main thread so the page stays smooth.
import * as ort from "../ai/ort.wasm.min.mjs";
import { makeEmbedder } from "./embed.js";

ort.env.wasm.numThreads = 1;
ort.env.wasm.wasmPaths = new URL("../ai/", import.meta.url).href;

// File sizes in bytes. The server compresses these files, so its own size header can't be trusted for progress.
const SIZES = { "minilm.onnx": 22972370, "ort-wasm-simd-threaded.wasm": 14264838 };
const total = Object.values(SIZES).reduce((a, b) => a + b);
let got = 0, shown = -1;
async function download(name) {
  const res = await fetch(new URL(`../ai/${name}`, import.meta.url));
  if (!res.ok) throw new Error(`${name} missing`);
  const chunks = [];
  for (const reader = res.body.getReader(); ;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    got += value.length;
    const percent = Math.min(99, Math.floor((got / total) * 100));
    if (percent !== shown) postMessage({ percent: (shown = percent) });
  }
  return new Uint8Array(await new Blob(chunks).arrayBuffer());
}

const ready = (async () => {
  const start = async () => {
    const [model, wasm] = await Promise.all([download("minilm.onnx"), download("ort-wasm-simd-threaded.wasm")]);
    ort.env.wasm.wasmBinary = wasm;
    return ort.InferenceSession.create(model, { executionProviders: ["wasm"] });
  };
  const [session, vocab] = await Promise.all([
    start(),
    fetch(new URL("../ai/vocab.json", import.meta.url)).then((r) => { if (!r.ok) throw new Error("vocab missing"); return r.json(); }),
  ]);
  return makeEmbedder(ort, session, vocab);
})();
ready.catch(() => {});

onmessage = async ({ data: { id, texts } }) => {
  try { postMessage({ id, vectors: await (await ready)(texts) }); }
  catch (e) { postMessage({ id, error: String(e?.message ?? e) }); }
};
