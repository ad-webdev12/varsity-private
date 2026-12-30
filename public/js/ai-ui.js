// Connects the AI features to the page. The model loads only when someone first uses one.
import { readClauses, mergeFindings, readOffer, askAgent, judgeReply, usd, ROUNDS, CAN_DO } from "./ai.js";
import { state, h, render, renderRows, showCalls, currentPlan, STATES } from "./app.js";

const $ = (s) => document.querySelector(s);
const pct = (x) => `${Math.round(Math.min(1, x) * 100)}%`;

let worker, nextId = 0;
const waiting = new Map();
function embed(texts) {
  if (!worker) {
    worker = new Worker(new URL("./ai-worker.js", import.meta.url), { type: "module" });
    const failAll = () => { waiting.forEach((p) => p.reject(new Error("AI didn't load"))); waiting.clear(); worker?.terminate(); worker = null; };
    worker.onerror = failAll;
    worker.onmessage = ({ data }) => {
      if (data.percent !== undefined) return showPercent(data.percent);
      const p = waiting.get(data.id);
      waiting.delete(data.id);
      if (!data.error) return p?.resolve(data.vectors);
      p?.reject(new Error(data.error));
      failAll(); // a fresh worker retries the download next time
    };
  }
  return new Promise((resolve, reject) => { waiting.set(++nextId, { resolve, reject }); worker.postMessage({ id: nextId, texts }); });
}

let loaded = false, percent = 0;
function showPercent(p) {
  percent = p;
  document.querySelectorAll(".percent").forEach((el) => { el.textContent = ` ${p}%`; });
}
/** Run one AI job: shows progress in `out`, blocks double submits, and reports failures. */
async function withAI(form, out, job) {
  const buttons = form ? [...form.querySelectorAll("button")] : [];
  buttons.forEach((b) => { b.disabled = true; });
  const status = h("p", { class: "thinking" }, loaded ? "Thinking" : "Loading the AI onto your device. This only happens once.",
    // Hidden from screen readers, which would otherwise read out every number.
    loaded ? "" : h("span", { class: "percent", "aria-hidden": "true" }, ` ${percent}%`));
  out.append(status);
  try { await job(); loaded = true; }
  catch (e) { console.warn(e); out.append(h("p", { class: "ai-bad" }, "The AI couldn't load. Check your connection and try again. Everything else still works.")); }
  finally { status.remove(); buttons.forEach((b) => { b.disabled = false; }); }
}

/* ---------- Offer reader ---------- */
$("#offerSample").addEventListener("click", () => {
  $("#offerText").value = "Hey! Huge fans over here at Lonestar Ford. We sold $9 million in trucks last year and want you on the team. We'd put you in a new F-150 worth $42,000 and pay you $2,500 to show up at our spring event. Your agent keeps 10% like last time.";
  $("#offerForm").requestSubmit();
});
$("#offerForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const text = $("#offerText").value.trim(), out = $("#offerOut");
  out.replaceChildren();
  if (!text) return out.append(h("p", {}, "Paste the offer first."));
  withAI(e.target, out, async () => {
    const { deals, ignored, problems } = await readOffer(embed, text);
    out.append(...problems.map((t) => h("p", { class: "ai-bad" }, t)));
    if (!deals.length) return problems.length || out.append(h("p", {}, "I couldn't find a dollar amount they'd pay you. Ask them to put a number on it."));
    out.append(
      h("ul", { class: "read" }, deals.map((d) => h("li", {},
        h("b", {}, `${usd(d.value)} ${d.kind === "cash" ? "cash" : "in goods"}`), ` ${d.name}${d.months > 1 ? `, ${d.months} months` : ""}${d.agentFeePct ? `, agent takes ${d.agentFeePct}%` : ""}`,
        h("q", {}, d.from)))),
      ignored.length ? h("p", {}, `Skipped ${ignored.map((x) => usd(x.value)).join(" and ")}. That's not money for you.`) : "",
      h("button", { class: "btn", type: "button", onclick: () => {
        state.deals = deals.map(({ name, kind, value, agentFeePct }) => ({ name, kind, value, agentFeePct }));
        document.querySelectorAll("[data-preset]").forEach((b) => b.setAttribute("aria-pressed", "false"));
        renderRows(); render();
        $("#dealRows").scrollIntoView({ block: "center" });
      } }, "Show me what I'd keep"));
  });
});

/* ---------- Money agent ---------- */
$("#agentChips").append(...CAN_DO.map((q) => h("button", { type: "button", onclick: () => { $("#agentText").value = q; $("#agentForm").requestSubmit(); } }, q)));
const day = new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric", year: "numeric" });
function nextPayment() {
  const next = currentPlan(state.analysis).find((r) => r.amount > 0.5);
  return next ? `Your next federal payment is ${usd(next.amount)}, due ${day.format(next.due)}.` : "You have nothing left to pay the IRS on these deals.";
}
$("#agentForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const q = $("#agentText").value.trim(), out = $("#agentOut");
  out.replaceChildren();
  if (!q) return out.append(h("p", {}, "Type a question first."));
  withAI(e.target, out, async () => {
    const r = await askAgent(embed, q, { deals: state.deals, stateCode: state.stateCode, stateRate: state.stateRate, states: STATES, plan: nextPayment });
    out.append(
      h("p", { class: "answer" }, r.answer),
      r.rows ? h("ul", {}, r.rows.map((x) => h("li", {}, `${x.name}: ${x.worth < 0 ? "costs you" : "adds"} ${usd(Math.abs(x.worth))}`))) : "",
      r.steps.length ? h("ol", { class: "steps", "aria-label": "How it worked this out" }, r.steps.map((s) => h("li", {}, s))) : "");
  });
});

/* ---------- Contract: the phrase check is instant, then the model reads for meaning ---------- */
let checking = 0, clauseModel;
const getClauseModel = () => (clauseModel ??= fetch(new URL("../ai/clauses.json", import.meta.url)).then((r) => { if (!r.ok) throw new Error("classifier missing"); return r.json(); }).catch((e) => { clauseModel = null; throw e; }));
document.addEventListener("contract-checked", async ({ detail: { text, scan } }) => {
  const mine = ++checking, note = h("div", { class: "ai-out" });
  $("#verdict").append(note);
  await withAI(null, note, async () => {
    const extra = await readClauses(embed, text, await getClauseModel());
    if (mine !== checking) return;
    const merged = mergeFindings(scan, extra);
    if (merged.aiFound) { state.scan = merged; showCalls(merged); }
    $("#verdict").append(h("p", { class: "ai-tag" }, merged.aiFound ? `AI read every line and found ${merged.aiFound} more.` : "AI read every line and found nothing extra."));
  });
});

/* ---------- Negotiation practice ---------- */
let round = 0, wins = 0;
const chat = $("#chat");
const say = (who, text) => { chat.append(h("p", { class: `msg ${who}` }, text)); chat.scrollTop = chat.scrollHeight; };
function startPractice() { round = 0; wins = 0; chat.replaceChildren(); say("rep", ROUNDS[0].rep); }
$("#practiceForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const box = $("#practiceText"), text = box.value.trim();
  $("#practiceErr").textContent = text ? "" : "Type your reply first.";
  if (!text) return box.focus();
  if (round >= ROUNDS.length) startPractice();
  const r = ROUNDS[round];
  say("you", text);
  box.value = "";
  withAI(e.target, chat, async () => {
    const { held, strong, weak } = await judgeReply(embed, r, text);
    say("rep", held ? r.win : r.lose);
    say(held ? "coach good" : "coach", held ? `You held your ground. (${pct(strong)} match to a strong answer)` : `${weak > strong ? "That gave it away." : "That wasn't a clear no."} ${r.tip}`);
    wins += held;
    round++;
    if (round < ROUNDS.length) say("rep", ROUNDS[round].rep);
    else say("coach good", `Done. You protected yourself ${wins} out of ${ROUNDS.length} times. Type anything to go again.`);
  });
});
startPractice();
