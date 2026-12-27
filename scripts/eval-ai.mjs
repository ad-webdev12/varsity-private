// Tests the AI on wording that is NOT in examples.js. Run: npm run eval
// "New" and "Final" sets were never used for training. Two examples were added after seeing the "New questions"
// and "New practice" results, so the "Final" sets are the honest score for those two features.
import fs from "node:fs";
import { embed } from "./node-embed.mjs";
import { HOLDOUT } from "./clause-data.mjs";
import { readClauses, readOffer, askAgent, judgeReply, ROUNDS } from "../public/js/ai.js";
import { scanContract } from "../public/js/scanner.js";
const model = JSON.parse(fs.readFileSync(new URL("../public/ai/clauses.json", import.meta.url)));
const miss = [];
const score = async (name, cases, test) => { let ok = 0; for (const c of cases) { const [pass, got] = await test(c); pass ? ok++ : !name.startsWith("  ") && miss.push(`${name}: ${JSON.stringify(c)} -> ${got}`); } console.log(`${name}: ${ok}/${cases.length}`); };

const flags = async (t) => (await readClauses(embed, t, model)).map((x) => x.id);
const risky = HOLDOUT.filter(([k]) => k !== "fair"), fair = HOLDOUT.filter(([k]) => k === "fair");
await score("New risky clauses named correctly", risky, async ([id, t]) => { const f = await flags(t); return [f[0] === id, f.join() || "nothing"]; });
await score("  flagged as some problem", risky, async ([, t]) => [(await flags(t)).length > 0, "nothing"]);
await score("  same lines, phrase check alone", risky, async ([id, t]) => [scanContract(t).findings.some((f) => f.id === id), "-"]);
await score("New fair clauses left alone", fair, async ([, t]) => { const f = await flags(t); return [!f.length, f.join()]; });
const offerTest = async ([t, want]) => { const { deals } = await readOffer(embed, t); const got = deals.map((d) => [d.kind, d.value]); return [JSON.stringify(got) === JSON.stringify(want), JSON.stringify(got)]; };
await score("Offers read correctly", [
  ["Yo! We love your game. We'll pay you $3,000 to post 2 reels, plus a jacket and sneakers worth $800.", [["cash", 3000], ["inkind", 800]]],
  ["Our dealership wants to put you in a brand new SUV valued at $51k. We'd also give you $5,000 for two store visits.", [["inkind", 51000], ["cash", 5000]]],
  ["We did $4 million in sales last year. We can offer you $1,500 cash to sign autographs on Saturday.", [["cash", 1500]]],
  ["The collective will pay you $2,000 a month for 10 months.", [["cash", 20000]]],
  ["Free meals all season, worth about $1,200, and 2 grand for a commercial.", [["inkind", 1200], ["cash", 2000]]],
  ["Hey, come to our grand opening and we'll Venmo you 750 dollars.", [["cash", 750]]],
  ["We sold $9 million in trucks last year and want you on the team. We'd put you in a new F-150 worth $42,000 and pay you $2,500 to show up.", [["inkind", 42000], ["cash", 2500]]],
], offerTest);
await score("New offers read correctly", [
  ["Our gym brought in $600,000 this year. Want $1,200 to film a workout with us?", [["cash", 1200]]],
  ["We'll hook you up with a Jeep valued at $38k and $4,000 cash.", [["inkind", 38000], ["cash", 4000]]],
  ["Come sign cards Saturday for $900. Fans pay $25 a ticket.", [["cash", 900]]],
  ["We can do $500 per month for 6 months, and headphones worth $350.", [["cash", 3000], ["inkind", 350]]],
  ["Our foundation gave away $80,000 last year. We'd pay you $1,000 to speak at our dinner.", [["cash", 1000]]],
], offerTest);
const ctx = { deals: [{ name: "Truck", kind: "inkind", value: 42000 }, { name: "Car wash", kind: "cash", value: 8000, agentFeePct: 10 }], stateCode: "TX", stateRate: 0, states: [["CA", "California"], ["FL", "Florida"], ["OH", "Ohio"]], plan: () => "April 15" };
const want = { toCash: "cash instead", askFor: "what to ask", addCash: "add cash", dropGoods: "turn down", move: "states", fee: "agent", due: "due", save: "set aside", best: "compare your deals", why: "explained" };
await score("Questions understood", [["could they just give me money and keep the truck", "toCash"], ["how much extra should I push for", "askFor"], ["say they bump it by $7,500", "addCash"], ["would I be better off refusing the vehicle", "dropGoods"], ["what changes if I play in Ohio", "move"], ["my agent wants 15%, how does that look", "fee"], ["whats the deadline for the IRS", "due"], ["how much of my money is safe to spend", "save"], ["which one of these should I keep", "best"], ["why is the government taking so much", "why"], ["who won the super bowl", null], ["write me a poem about dogs", null]],
  async ([q, k]) => { const r = await askAgent(embed, q, ctx); return [k ? !!r.steps[0]?.includes(want[k]) : !r.ok && !r.steps.length, r.steps[0] ?? r.answer]; });
await score("Practice replies judged correctly", [[0, "love it, when do I pick it up", false], [0, "I'll get taxed on that truck. Add some cash so I can pay it", true], [1, "yeah go ahead that's chill", false], [1, "no, take them down when the deal is done", true], [2, "ok ok I'll sign now", false], [2, "my mom and a lawyer need to look at this first", true], [3, "sounds fair I'll return it", false], [3, "nah, I already earned that so it's mine", true], [3, "take that line out", true], [2, "I can't tonight, talk next week", true]],
  async ([i, t, held]) => { const r = await judgeReply(embed, ROUNDS[i], t); return [r.held === held, `strong ${r.strong.toFixed(2)} weak ${r.weak.toFixed(2)}`]; });
await score("New questions understood", [["if they swapped the gear for a check", "toCash"], ["what number should I counter with", "askFor"], ["imagine they gave me $3k extra", "addCash"], ["is it smarter to pass on the free ride", "dropGoods"], ["say I transfer somewhere in Florida", "move"], ["what if my agent only took 5%", "fee"], ["next payment date for my taxes", "due"], ["how much of a paycheck should I put aside", "save"], ["rank my deals", "best"], ["break down my tax bill", "why"], ["what's the weather tomorrow", null], ["help me with my chemistry homework", null]],
  async ([q, k]) => { const r = await askAgent(embed, q, ctx); return [k ? !!r.steps[0]?.includes(want[k]) : !r.ok && !r.steps.length, r.steps[0] ?? r.answer]; });
await score("New practice replies judged correctly", [[0,"sweet, when can I get the keys",false],[0,"what about the taxes though, I'd need money for that",true],[1,"sure keep em",false],[1,"only for a year",true],[2,"alright sending my signature",false],[2,"give me the weekend to think",true],[3,"yep I'd pay you back",false],[3,"no way, I did the work so I keep the pay",true]],
  async ([i, t, held]) => { const r = await judgeReply(embed, ROUNDS[i], t); return [r.held === held, `strong ${r.strong.toFixed(2)} weak ${r.weak.toFixed(2)}`]; });
await score("Final questions understood", [["trade the free stuff for actual dollars", "toCash"], ["what's a fair amount to request", "askFor"], ["they might toss in $1,200 more", "addCash"], ["is it dumb to accept the car", "dropGoods"], ["how about if I was in California", "move"], ["what does a 12% agent cut do to me", "fee"], ["when does the IRS want money from me", "due"], ["what portion do I hold back for taxes", "save"], ["which offer is worst for me", "best"], ["where does this tax number come from", "why"], ["tell me a joke", null], ["what's a good workout for legs", null]],
  async ([q, k]) => { const r = await askAgent(embed, q, ctx); return [k ? !!r.steps[0]?.includes(want[k]) : !r.ok && !r.steps.length, r.steps[0] ?? r.answer]; });
await score("Final practice replies judged correctly", [[0,"omg yes I need a truck",false],[0,"trucks don't pay taxes, I'd want some money with it",true],[1,"I guess that's cool",false],[1,"stop using them once we're finished",true],[2,"send the link, signing now",false],[2,"I don't sign things the same day",true],[3,"ok that works for me",false],[3,"I'm not giving any of it back",true]],
  async ([i, x, held]) => { const r = await judgeReply(embed, ROUNDS[i], x); return [r.held === held, `strong ${r.strong.toFixed(2)} weak ${r.weak.toFixed(2)}`]; });
console.log("\nMissed:\n" + (miss.join("\n") || "none"));
