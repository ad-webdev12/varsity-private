// The four AI features. The model only works out what words mean. Every dollar comes from tax.js.
// `embed(texts)` returns one vector per text, so tests can run the same code outside a browser.
import { similarity } from "./embed.js";
import { RULES, ORDER, splitSentences, verdictFor } from "./scanner.js";
import { PAYMENTS, DEAL_NAMES, INTENTS, ROUNDS } from "./examples.js";
import { analyzeDeals, extraCashToCover, NO_INCOME_TAX_STATES } from "./tax.js";

const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
export const usd = (v) => money.format(Math.abs(v) < 0.5 ? 0 : v);
const best = (v, list) => Math.max(...list.map((x) => similarity(v, x)));

// Embed each example set once, the first time it's needed.
const cache = new WeakMap();
async function vectors(embed, sets) {
  if (!cache.has(sets)) {
    cache.set(sets, (async () => {
      const keys = Object.keys(sets), flat = await embed(keys.flatMap((k) => sets[k]));
      let at = 0;
      return Object.fromEntries(keys.map((k) => [k, flat.slice(at, (at += sets[k].length))]));
    })());
    cache.get(sets).catch(() => cache.delete(sets));
  }
  return cache.get(sets);
}
async function classify(embed, sets, text) {
  const [v] = await embed([text]);
  const known = await vectors(embed, sets);
  return Object.entries(known).map(([key, list]) => ({ key, score: best(v, list) })).sort((a, b) => b.score - a.score);
}

/* ---------- 1. Contract: catch problems written in words the phrase check doesn't know ---------- */
export const CLAUSE_SURE = 0.45; // below this confidence we stay quiet

/** `model` is public/ai/clauses.json: a small classifier we trained on top of the meaning vectors. */
export async function readClauses(embed, text, model) {
  const lines = splitSentences(text).filter((s) => s.text.split(" ").length >= 4).slice(0, 150);
  const seen = await embed(lines.map((l) => l.text));
  const found = new Map();
  lines.forEach((line, i) => {
    const { id, score } = classifyClause(seen[i], model);
    if (id === "fair" || score < CLAUSE_SURE) return;
    if (!found.has(id) || found.get(id).score < score) found.set(id, { score, line });
  });
  return [...found].map(([id, { score, line }]) => {
    const { severity, title, why, ask } = RULES.find((r) => r.id === id);
    return { id, severity, title, why, ask, clause: line.text, start: line.start, end: line.end, score, ai: true };
  });
}

function classifyClause(v, { labels, weights }) {
  const z = weights.map((w) => similarity(v, w) + w[v.length]);
  const top = Math.max(...z), e = z.map((x) => Math.exp(x - top)), total = e.reduce((a, b) => a + b);
  const k = e.indexOf(1);
  return { id: labels[k], score: 1 / total };
}

/** Add what the model found to the phrase check, without repeating a problem or a line. */
export function mergeFindings(scan, extra) {
  const fresh = extra.filter((f) => !scan.findings.some((g) => g.id === f.id || g.start === f.start));
  const findings = [...scan.findings, ...fresh].sort((a, b) => ORDER[a.severity] - ORDER[b.severity]);
  return { ...scan, findings, verdict: verdictFor(findings), aiFound: fresh.length };
}

/* ---------- 2. Offer reader: a DM or email becomes deals in the calculator ---------- */
const AMOUNT = /\$\s?(\d[\d,]*(?:\.\d+)?)\s?(k|thousand|m|million)?\b|\b(\d[\d,]*(?:\.\d+)?)\s?(k|thousand|grand|dollars|bucks)\b/gi;
const MAX = 1e7; // same limit as the calculator's own boxes
const NEGATIVE = /\S[ \t]+[-\u2212]\$\s?\d|\$\s?[-\u2212]\s?\d/; // "pay you -$500", but not a "-$500" bullet point
const toNumber = (n, unit = "") => Number(n.replace(/,/g, "")) * (/^(k|t|g)/i.test(unit) ? 1e3 : /^m/i.test(unit) ? 1e6 : 1);

export async function readOffer(embed, text) {
  const deals = [], ignored = [], problems = [];
  const fee = /(\d+(?:\.\d+)?)\s?(?:%|percent)/i;
  const lines = text.replace(/\u2019/g, "'").split(/(?<=[.!?])\s+|\n+/).filter((s) => s.trim());
  const agentLine = lines.find((s) => /\bagent|\bmanager/i.test(s) && fee.test(s));
  const askedFee = agentLine ? Number(agentLine.match(fee)[1]) : 0;
  const agentFeePct = askedFee <= 100 ? askedFee : 0;
  if (askedFee > 100) problems.push("An agent can't take more than 100%, so I left that fee out.");
  for (const line of lines) {
    // One line can hold several offers: "$2,000 cash plus a truck worth $40k".
    for (const part of line.split(/\s*(?:,(?!\d)|;|\bplus\b|\band\b|&|\+)\s*(?=[^,;]*\d)/i)) {
      if (NEGATIVE.test(part)) { problems.push("I skipped an amount below $0. Pay has to be more than that."); continue; }
      for (const m of part.matchAll(AMOUNT)) {
        const value = toNumber(m[1] ?? m[3], m[2] ?? m[4]);
        if (!(value > 0)) continue;
        const [kind] = await classify(embed, PAYMENTS, part);
        if (kind.key === "other") { ignored.push({ value, text: part.trim() }); continue; }
        const [name] = await classify(embed, DEAL_NAMES, part);
        const every = /\b(?:per|a|each|every)\s+month\b|\bmonthly\b/i.test(part) ? Number(text.match(/\b(\d{1,2})\s+months?\b/i)?.[1] ?? 1) : 1;
        if (value * every > MAX) { problems.push(`I skipped an amount over ${usd(MAX)}. Check it for a typo.`); continue; }
        deals.push({ name: name.score > 0.3 ? name.key : "New offer", kind: kind.key, value: value * every, agentFeePct: kind.key === "cash" ? agentFeePct : 0, from: part.trim(), months: every, score: kind.score });
      }
    }
  }
  return { deals, ignored, problems: [...new Set(problems)] };
}

/* ---------- 3. Money agent: understands the question, runs the tax calculator, shows its steps ---------- */
const INTENT_MATCH = 0.42;
export const CAN_DO = ["What if they paid me cash instead?", "How much cash should I ask for?", "What if I moved to California?", "Which deal is hurting me?"];

export async function askAgent(embed, question, { deals, stateCode, stateRate, states, plan }) {
  const steps = [];
  const asked = [...question.matchAll(AMOUNT)].map((m) => toNumber(m[1] ?? m[3], m[2] ?? m[4]));
  if (NEGATIVE.test(question) || asked.some((v) => v > MAX)) return { ok: false, steps, answer: `Use an amount between $0 and ${usd(MAX)}.` };
  if (Number(question.match(/(\d+(?:\.\d+)?)\s?(?:%|percent)/i)?.[1]) > 100) return { ok: false, steps, answer: "Use a percent between 0% and 100%." };
  const real = deals.filter((d) => Number(d.value) > 0);
  const run = (list, rate = stateRate) => analyzeDeals(list, { stateRate: rate / 100 });
  const ranked = await classify(embed, INTENTS, question);
  const { key, score } = ranked[0];
  const place = states.find(([, name]) => new RegExp(`\\b${name}\\b`, "i").test(question));
  const intent = place ? "move" : key;
  if (!place && score < INTENT_MATCH) return { ok: false, steps, answer: "I can't answer that one. I only answer questions about your deals and taxes." };
  if (!real.length) return { ok: false, steps, answer: "Add a deal with a dollar amount first, then ask me again." };
  steps.push(`Understood: ${LABELS[intent]}`);
  const now = run(real);
  steps.push(`Ran the tax calculator on your ${real.length === 1 ? "deal" : `${real.length} deals`}: ${after(now.cashAfterTax)}`);
  const compare = (what, list, rate) => {
    const next = run(list, rate), diff = next.cashAfterTax - now.cashAfterTax;
    steps.push(`Ran it again ${what}: ${after(next.cashAfterTax)}`);
    return { ok: true, steps, before: now.cashAfterTax, after: next.cashAfterTax,
      answer: Math.abs(diff) < 1 ? "It wouldn't change your cash after tax." : `You'd have ${usd(Math.abs(diff))} ${diff > 0 ? "more" : "less"} cash after tax.` };
  };
  const goods = real.filter((d) => d.kind === "inkind");
  const amount = [...question.matchAll(AMOUNT)][0];
  const percent = question.match(/(\d+(?:\.\d+)?)\s?(?:%|percent)/i);

  if (intent === "toCash") {
    if (!goods.length) return { ok: true, steps, answer: "All of your pay is already cash." };
    return compare(`with ${usd(goods.reduce((s, d) => s + Number(d.value), 0))} of goods paid as cash`, real.map((d) => ({ ...d, kind: "cash" })));
  }
  if (intent === "dropGoods") {
    if (!goods.length) return { ok: true, steps, answer: "You don't have any free cars or gear in your deals." };
    return compare("without the free cars and gear", real.filter((d) => d.kind === "cash"));
  }
  if (intent === "addCash") {
    if (!amount) return { ok: false, steps, answer: "How much more? Try \"What if they add $5,000?\"" };
    const extra = toNumber(amount[1] ?? amount[3], amount[2] ?? amount[4]);
    return compare(`with ${usd(extra)} more cash`, [...real, { kind: "cash", value: extra, agentFeePct: 0 }]);
  }
  if (intent === "move") {
    if (!place) return { ok: false, steps, answer: "Which state? Try \"What if I moved to Florida?\"" };
    const free = NO_INCOME_TAX_STATES.includes(place[0]), rate = free ? 0 : stateRate || 5;
    const out = compare(`in ${place[1]} with ${free ? "no" : `${rate}%`} state income tax`, real, rate);
    if (!free) out.answer += ` That uses ${rate}% for state tax, so check ${place[1]}'s real rate.`;
    return out;
  }
  if (intent === "fee") {
    const none = /\b(no|without|drop|fire)\b/i.test(question);
    if (none || percent) {
      const p = none ? 0 : Number(percent[1]);
      return compare(`with a ${p}% agent fee on cash`, real.map((d) => (d.kind === "cash" ? { ...d, agentFeePct: p } : d)));
    }
    return { ok: true, steps, answer: `Your agent takes ${usd(now.agentFees)} across these deals.` };
  }
  if (intent === "askFor") {
    const need = extraCashToCover(real, { stateRate: stateRate / 100 });
    steps.push("Searched for the amount of cash that covers all the tax");
    return { ok: true, steps, answer: need === null ? "No amount of cash covers it, because fees and tax eat every extra dollar." : need > 0 ? `Ask for at least ${usd(Math.ceil(need / 100) * 100)} more in cash. That covers the tax and leaves you at zero.` : "Your cash already covers the tax. Anything more you ask for is money you keep part of." };
  }
  if (intent === "best") {
    const rows = real.map((d) => ({ name: d.name || "Unnamed deal", worth: now.cashAfterTax - run(real.filter((x) => x !== d)).cashAfterTax })).sort((a, b) => b.worth - a.worth);
    steps.push("Removed each deal one at a time to see what it adds");
    const low = rows.at(-1);
    return { ok: true, steps, rows, answer: `${rows[0].name} ${rows[0].worth > 0 ? "adds the most cash" : "costs you the least"}.${rows.length > 1 && low.worth < 0 ? ` ${low.name} costs you ${usd(-low.worth)} in cash because you owe tax on it.` : ""}` };
  }
  if (intent === "save") return { ok: true, steps, answer: now.cashGap > 0.5 ? `Save every dollar. You're still ${usd(now.cashGap)} short of the tax.` : `Set aside ${Math.ceil(now.setAsideRate * 100)}% of every cash payment. The other ${100 - Math.ceil(now.setAsideRate * 100)}% is yours to spend.` };
  if (intent === "due") {
    const next = plan();
    steps.push("Checked the IRS payment dates");
    return { ok: true, steps, answer: next };
  }
  return { ok: true, steps, answer: `You owe about ${usd(now.totalTax)}. ${usd(now.selfEmployment.total)} is self-employment tax, ${usd(now.federal)} is federal income tax${now.state ? ` and ${usd(now.state)} is state tax` : ""}.${now.inKind ? ` The free cars and gear cause ${usd(now.inKindTax)} of it.` : ""}` };
}
const after = (v) => (v < -0.5 ? `${usd(-v)} short` : `${usd(v)} left`);
const LABELS = { toCash: "you want cash instead of goods", askFor: "you want to know what to ask for", addCash: "you want to add cash", dropGoods: "you want to turn down the free stuff", move: "you want to compare states", fee: "you're asking about agent fees", due: "you're asking when tax is due", save: "you want to know what to set aside", best: "you want to compare your deals", why: "you want your tax explained" };

/* ---------- 4. Negotiation practice: did your reply actually protect you? ---------- */
export async function judgeReply(embed, round, reply) {
  const sets = (round.sets ??= { strong: round.strong, weak: round.weak });
  const [v] = await embed([reply]);
  const known = await vectors(embed, sets);
  const strong = best(v, known.strong), weak = best(v, known.weak);
  return { strong, weak, held: strong > 0.3 && strong > weak + 0.02 };
}
export { ROUNDS };
