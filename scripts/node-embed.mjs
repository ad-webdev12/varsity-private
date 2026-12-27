import fs from "node:fs";
import * as ort from "../public/ai/ort.wasm.min.mjs";
import { makeEmbedder } from "../public/js/embed.js";
const at = (p) => new URL(`../public/ai/${p}`, import.meta.url);
ort.env.wasm.numThreads = 1;
ort.env.wasm.wasmBinary = fs.readFileSync(at("ort-wasm-simd-threaded.wasm"));
ort.env.wasm.wasmPaths = at("").href;
export const embed = makeEmbedder(ort, await ort.InferenceSession.create(fs.readFileSync(at("minilm.onnx"))), JSON.parse(fs.readFileSync(at("vocab.json"))));
