// Trains the clause classifier (softmax regression on MiniLM meaning vectors). Run: npm run train
import fs from "node:fs";
import { embed } from "./node-embed.mjs";
import { TRAIN, TRAIN_MORE, FAIR_MORE } from "./clause-data.mjs";
TRAIN.fair.push(...FAIR_MORE);
for (const [k, line] of TRAIN_MORE) TRAIN[k].push(line);
const labels = Object.keys(TRAIN), X = [], Y = [];
for (const [y, k] of labels.entries()) for (const v of await embed(TRAIN[k])) { X.push(v); Y.push(y); }
const D = X[0].length, W = labels.map(() => new Float64Array(D + 1));
const count = labels.map((k) => TRAIN[k].length), weight = Y.map((y) => Math.sqrt(X.length / labels.length / count[y]));
for (let step = 0; step < 600; step++) {
  const G = labels.map(() => new Float64Array(D + 1));
  X.forEach((x, n) => {
    const z = W.map((w) => { let s = w[D]; for (let i = 0; i < D; i++) s += w[i] * x[i]; return s; });
    const m = Math.max(...z), e = z.map((v) => Math.exp(v - m)), t = e.reduce((a, b) => a + b);
    e.forEach((p, k) => { const g = (p / t - (k === Y[n])) * weight[n]; for (let i = 0; i < D; i++) G[k][i] += g * x[i]; G[k][D] += g; });
  });
  W.forEach((w, k) => { for (let i = 0; i <= D; i++) w[i] -= 12 * (G[k][i] / X.length + (i < D ? 2e-4 * w[i] : 0)); });
}
fs.writeFileSync(new URL("../public/ai/clauses.json", import.meta.url), JSON.stringify({ labels, weights: W.map((w) => [...w].map((v) => +v.toFixed(3))) }));
console.log(`Trained on ${X.length} lines, ${labels.length} labels`);
