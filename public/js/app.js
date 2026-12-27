import { analyzeDeals, extraCashToCover, paymentPlan, planYears, daysUntil, growthPath, FEDERAL, NO_INCOME_TAX_STATES, TAX_YEAR } from "./tax.js";
import { scanContract, RULES, SAMPLE_CONTRACT } from "./scanner.js";
import { startIntro, startScroll } from "./motion.js";

const $ = (sel) => document.querySelector(sel);
const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
const usd = (v) => money.format(Math.abs(v) < 0.5 ? 0 : v);
const pct = (x) => `${Math.round(x * 100)}%`;
const shortDate = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" });
const longDate = new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric", year: "numeric" });

const STATES = [
  ["AL", "Alabama"], ["AK", "Alaska"], ["AZ", "Arizona"], ["AR", "Arkansas"], ["CA", "California"],
  ["CO", "Colorado"], ["CT", "Connecticut"], ["DE", "Delaware"], ["DC", "District of Columbia"], ["FL", "Florida"],
  ["GA", "Georgia"], ["HI", "Hawaii"], ["ID", "Idaho"], ["IL", "Illinois"], ["IN", "Indiana"], ["IA", "Iowa"],
  ["KS", "Kansas"], ["KY", "Kentucky"], ["LA", "Louisiana"], ["ME", "Maine"], ["MD", "Maryland"],
  ["MA", "Massachusetts"], ["MI", "Michigan"], ["MN", "Minnesota"], ["MS", "Mississippi"], ["MO", "Missouri"],
  ["MT", "Montana"], ["NE", "Nebraska"], ["NV", "Nevada"], ["NH", "New Hampshire"], ["NJ", "New Jersey"],
  ["NM", "New Mexico"], ["NY", "New York"], ["NC", "North Carolina"], ["ND", "North Dakota"], ["OH", "Ohio"],
  ["OK", "Oklahoma"], ["OR", "Oregon"], ["PA", "Pennsylvania"], ["RI", "Rhode Island"], ["SC", "South Carolina"],
  ["SD", "South Dakota"], ["TN", "Tennessee"], ["TX", "Texas"], ["UT", "Utah"], ["VT", "Vermont"],
  ["VA", "Virginia"], ["WA", "Washington"], ["WV", "West Virginia"], ["WI", "Wisconsin"], ["WY", "Wyoming"],
];
const DEFAULT_STATE_RATE = 5;
const BLANK_DEAL = { name: "", kind: "cash", value: "", agentFeePct: "" };

// Fictional athletes and brands.
const PRESETS = {
  truck: {
    state: "TX",
    deals: [
      { name: "Truck from local dealership", kind: "inkind", value: 42000, agentFeePct: 0 },
      { name: "Car wash appearances", kind: "cash", value: 8000, agentFeePct: 10 },
    ],
  },
  reyes: {
    state: "TX",
    deals: [
      { name: "School collective", kind: "cash", value: 35000, agentFeePct: 0 },
      { name: "Truck from local dealership", kind: "inkind", value: 42000, agentFeePct: 0 },
      { name: "Energy drink campaign", kind: "cash", value: 18000, agentFeePct: 15 },
      { name: "Steakhouse appearances", kind: "cash", value: 3000, agentFeePct: 15 },
      { name: "Apparel and gear", kind: "inkind", value: 3500, agentFeePct: 0 },
    ],
  },
  star: {
    state: "CA",
    stateRate: 7,
    deals: [
      { name: "Signature shoe deal", kind: "cash", value: 120000, agentFeePct: 20 },
      { name: "School collective", kind: "cash", value: 60000, agentFeePct: 0 },
      { name: "SUV from dealership", kind: "inkind", value: 55000, agentFeePct: 0 },
      { name: "Video game likeness", kind: "cash", value: 15000, agentFeePct: 15 },
      { name: "Watch brand gift", kind: "inkind", value: 12000, agentFeePct: 0 },
    ],
  },
  blank: { state: "TX", deals: [BLANK_DEAL] },
};

const state = { deals: [], stateCode: "TX", stateRate: 0, year: planYears()[0], analysis: null, scan: null };

/* ---------- DOM helper: text always goes in as text, never as HTML ---------- */
function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === "class") el.className = v;
    else if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? "" : v);
  }
  el.append(...children.flat().filter((c) => c != null && c !== false).map((c) => (c instanceof Node ? c : String(c))));
  return el;
}

/* ---------- Deals ---------- */
const nameOf = (code) => STATES.find(([c]) => c === code)?.[1] ?? code;
const options = () => ({ stateRate: state.stateRate / 100 });

function loadPreset(key) {
  const p = PRESETS[key];
  state.deals = p.deals.map((d) => ({ ...d }));
  setStateCode(p.state, p.stateRate);
  document.querySelectorAll("[data-preset]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.preset === key)));
  renderRows();
  render();
}

function setStateCode(code, rate) {
  const noTax = NO_INCOME_TAX_STATES.includes(code);
  const input = $("#stateRate");
  state.stateCode = code;
  state.stateRate = noTax ? 0 : (rate ?? (Number(input.value) || DEFAULT_STATE_RATE));
  $("#stateSelect").value = code;
  input.value = state.stateRate;
  $("#stateRateBox").hidden = noTax;
}

function renderRows() {
  $("#dealRows").replaceChildren(
    ...state.deals.map((deal, i) => {
      const set = (field, parse = (v) => v) => (e) => {
        deal[field] = parse(e.target.value);
        render();
      };
      const id = (f) => `deal-${i}-${f}`;
      const field = (f, label, control, cls) => h("div", { class: cls }, h("label", { for: id(f) }, label), control);
      const num = (f, unit) => h("span", { class: `unit ${unit}` },
        h("input", { id: id(f), type: "number", min: "0", max: f === "agentFeePct" ? "100" : null, step: "any", inputmode: "decimal", value: deal[f], placeholder: "0", oninput: set(f, Number) }));
      return h("div", { class: "deal", role: "group", "aria-label": `Deal ${i + 1}` },
        h("div", { class: "c-name" },
          field("name", "Who's paying", h("input", { id: id("name"), type: "text", value: deal.name, placeholder: "Local car dealership", maxlength: "60", oninput: set("name") })),
          h("button", {
            class: "remove", type: "button", "aria-label": `Remove deal ${i + 1}`,
            onclick: () => {
              state.deals.splice(i, 1);
              if (!state.deals.length) state.deals.push({ ...BLANK_DEAL });
              renderRows();
              render();
              $("#addDeal").focus();
            },
          }, "\u2715")),
        field("kind", "Paid in", h("select", { id: id("kind"), onchange: set("kind") },
          h("option", { value: "cash", selected: deal.kind === "cash" }, "Cash"),
          h("option", { value: "inkind", selected: deal.kind === "inkind" }, "Car or gear"))),
        field("value", "Worth", num("value", "usd")),
        field("agentFeePct", "Agent takes", num("agentFeePct", "pct"), "c-fee"));
    }),
  );
}

function render() {
  const a = analyzeDeals(state.deals, options());
  state.analysis = a;
  renderField(a);
  renderResult(a);
  renderDates(a);
  renderLater(a);
}

/* ---------- The field: 100 yards is everything they offered ---------- */
const PARTS = [
  ["items", "Truck and gear", (a) => a.inKind],
  ["cash", "Cash you keep", (a) => Math.max(0, a.cashAfterTax)],
  ["tax", "Tax", (a) => a.totalTax],
  ["agent", "Agent", (a) => a.agentFees],
];

function renderField(a) {
  const band = $("#band");
  if (!band.children.length) {
    band.append(
      ...PARTS.map(([key, label]) => h("div", { class: `part p-${key}` }, h("span", {}, label), h("b"))),
      h("div", { class: "part p-over" }, h("span", {}, "You owe"), h("b")),
    );
  }
  const share = (v) => (a.offered ? (v / a.offered) * 100 : 0);
  const place = (el, left, width, value) => {
    el.style.left = `${left}%`;
    el.style.width = `${width}%`;
    el.style.visibility = width > 0.01 ? "" : "hidden";
    el.querySelector("b").textContent = usd(value);
    el.classList.toggle("tight", (width / 100) * band.clientWidth < 140);
  };
  // Truck and cash fill from the left; tax and the agent come in from the right.
  // When tax outruns the cash, the part that spills onto the truck is what you still owe.
  const [items, cash, tax, agent] = PARTS.map(([, , get]) => get(a));
  const short = a.cashGap > 0.5;
  const taxLeft = 100 - share(agent) - share(tax);
  const [elItems, elCash, elTax, elAgent, elOver] = band.children;
  place(elItems, 0, share(items), items);
  place(elCash, share(items), share(cash), cash);
  place(elTax, taxLeft, share(tax), tax);
  place(elAgent, 100 - share(agent), share(agent), agent);
  place(elOver, taxLeft, short ? share(a.cashGap) : 0, a.cashGap);
  // With an overflow, the tax label sits in the part that cash does cover.
  elTax.style.paddingLeft = short ? `calc(${(share(a.cashGap) / 100) * band.clientWidth}px + 20px)` : "";
  elTax.classList.toggle("tight", ((share(tax) - (short ? share(a.cashGap) : 0)) / 100) * band.clientWidth < 130);
  $("#spot").style.left = `${a.offered ? taxLeft : 50}%`;

  $("#overSay").hidden = !short;

  const used = PARTS.map(([key, label, get]) => ({ key, label, v: get(a) })).filter((p) => p.v > 0.5);
  if (short) used.push({ key: "over", label: "Tax your cash can't cover", v: a.cashGap });
  band.setAttribute("aria-label", a.offered ? `Out of ${usd(a.offered)} offered: ${used.map((p) => `${p.label} ${usd(p.v)}`).join(", ")}.` : "No deals added yet.");
  $("#key").replaceChildren(...used.map((p) => h("li", {}, h("i", { class: `p-${p.key}` }), p.label, h("b", {}, usd(p.v)))));
}

/* ---------- The answer ---------- */
function renderResult(a) {
  const short = a.cashGap > 0.5;
  $(".result").classList.toggle("short", short);
  $("#sCashLabel").textContent = short ? "The tax is more than your cash. You're short" : "Cash you keep";
  $("#sCash").textContent = usd(short ? a.cashGap : a.cashAfterTax);

  let say;
  if (!a.offered) say = ["Add a deal to see your number."];
  else if (short) {
    const extra = extraCashToCover(state.deals, options());
    say = extra === null
      ? ["Your agent and taxes take every extra dollar. Lower the agent's cut first."]
      : ["Cars and gear get taxed too. Ask for about ", h("strong", {}, `${usd(Math.ceil(extra / 100) * 100)} more cash`), " to cover it."];
  } else {
    say = [`They offered ${usd(a.offered)}. `, a.inKind > 0 ? `${usd(a.inKind)} is cars and gear, and ` : "", `${usd(a.totalTax)} goes to tax.`];
  }
  $("#advice").replaceChildren(...say);

  $("#mathRows").replaceChildren(...[
    ["Cash they pay you", a.cash],
    ["Agent", -a.agentFees],
    [`Federal income tax, after a ${usd(FEDERAL.standardDeduction)} deduction`, -a.federal],
    ["Self-employment tax (Social Security and Medicare)", -a.selfEmployment.total],
    state.stateRate > 0 && [`${nameOf(state.stateCode)} tax, about ${state.stateRate}%`, -a.state],
    [short ? "Short" : "Cash you keep", a.cashAfterTax],
    a.inKind > 0 && ["Tax caused by the cars and gear", -a.inKindTax],
  ].filter(Boolean).flatMap(([t, v]) => [h("dt", {}, t), h("dd", {}, v < -0.5 ? `\u2212${usd(-v)}` : usd(v))]));
}

/* ---------- Tax dates ---------- */
const federalBill = (a) => a.federal + a.selfEmployment.total;
// Rounded up: a little extra set aside beats a short April.
const setAsidePer1000 = (a) => Math.min(1000, Math.ceil((a.setAsideRate * 1000 - 1e-6) / 10) * 10);

function currentPlan(a) {
  return paymentPlan({ year: state.year, bill: federalBill(a), alreadyPaid: Math.max(0, Number($("#alreadyPaid").value) || 0) });
}

function describe(row, plan) {
  const days = daysUntil(row.due, new Date());
  const when = days === 0 ? "Due today" : days === 1 ? "Due tomorrow" : `${days} days from now`;
  if (row.kind === "return") {
    return [`File your ${state.year} taxes`, row.amount > 0.5 ? `${when}. Pay everything you still owe.` : plan.length > 1 ? `${when}. Nothing left to pay if you paid on time.` : `${when}. Nothing to pay on these deals.`];
  }
  return [`Tax payment ${row.number} of 4`, row.catchUp ? `${when}. This covers the ${state.year} payments you missed.` : when];
}

function renderDates(a) {
  const short = a.cashGap > 0.5;
  $("#setAside").textContent = a.totalTax < 0.5
    ? (a.offered ? "You likely won't owe tax on these deals." : "Add a deal above to see your tax dates.")
    : short ? `Save every dollar for taxes. You'll still need ${usd(a.cashGap)} more.`
    : `Save ${usd(setAsidePer1000(a))} of every $1,000 for taxes.`;

  $("#yearSeg").replaceChildren(...planYears().map((y) =>
    h("button", { type: "button", "aria-pressed": String(y === state.year), onclick: () => { state.year = y; renderDates(state.analysis); $("#yearSeg [aria-pressed=true]").focus(); } }, y)));

  $("#plan").replaceChildren(...currentPlan(a).map((row, _, plan) => {
    const [title, sub] = describe(row, plan);
    return h("li", {},
      h("time", { datetime: `${row.due.getFullYear()}-${String(row.due.getMonth() + 1).padStart(2, "0")}-${String(row.due.getDate()).padStart(2, "0")}` },
        shortDate.format(row.due) + (row.due.getFullYear() !== new Date().getFullYear() ? `, ${row.due.getFullYear()}` : "")),
      h("div", { class: "amt" }, usd(row.amount)),
      h("p", { class: "what" }, `${title}. ${sub.replace(/\.$/, "")}.`));
  }));

  $("#datesNote").textContent = [
    "Pay at irs.gov/payments. Didn't owe any federal tax last year? You can usually wait until April without a penalty.",
    a.state > 0.5 && `You'll also owe ${nameOf(state.stateCode)} about ${usd(a.state)}, on its own dates.`,
    state.year !== TAX_YEAR && `We used ${TAX_YEAR} tax rates for ${state.year}.`,
  ].filter(Boolean).join(" ");
}

/* ---------- Contract ---------- */
const VERDICTS = {
  stop: "Don't sign this yet",
  negotiate: "Ask for changes first",
  ask: "Ask a few questions",
  unknown: "We found nothing, but still get it read",
};
const isSerious = (f) => f.severity === "critical" || f.severity === "high";
const FIRST = 5;

function showCalls({ findings, missing = [], verdict, summary, status }) {
  const box = $("#verdict");
  const serious = findings.filter(isSerious).length;
  box.classList.toggle("calm", verdict === "ask" || verdict === "unknown");
  box.replaceChildren(
    h("h3", {}, VERDICTS[verdict]),
    h("p", {}, findings.length
      ? `We found ${findings.length} ${findings.length === 1 ? "problem" : "problems"}${serious ? `, ${serious} of them serious` : ""}. Have someone you trust read it too.`
      : summary ? "The AI didn't find a problem. Have someone you trust read it before you sign."
      : `None of the ${RULES.length} problems we look for showed up, but we can miss things. Have someone you trust read it before you sign.`),
    summary ? h("p", {}, summary) : "",
    status ? h("p", { id: "aiStatus" }, status) : "",
    findings.length ? h("button", { class: "btn", type: "button", onclick: (e) => copyReply(findings, e.currentTarget) }, "Copy an email asking for changes") : "",
  );

  const item = (f) => h("li", { class: isSerious(f) ? "serious" : "", tabindex: "-1" },
    h("h4", {}, f.title),
    h("p", {}, f.why),
    h("p", { class: "ask" }, h("strong", {}, "Ask them to "), `${f.ask.replace(/\.$/, "")}.`),
    f.end && h("button", { class: "link", type: "button", onclick: () => showInContract(f) }, "Show me where"));
  const list = $("#findings");
  list.replaceChildren(...findings.slice(0, FIRST).map(item));
  if (findings.length > FIRST) {
    const more = h("li", {}, h("button", {
      class: "btn btn-soft", type: "button",
      onclick: () => {
        const rest = findings.slice(FIRST).map(item);
        more.replaceWith(...rest);
        rest[0].focus({ preventScroll: true });
      },
    }, `Show ${findings.length - FIRST} more`));
    list.append(more);
  }

  const gaps = $("#missing");
  gaps.hidden = !missing.length;
  gaps.replaceChildren(
    h("h3", {}, "We couldn't find"),
    h("ul", {}, missing.map((m) => h("li", {}, m.title))));
}

function showInContract(f) {
  const box = $("#contractText");
  // Measure the text above the clause so the textarea scrolls to it in every browser.
  const full = box.value;
  const height = box.style.height;
  box.value = full.slice(0, f.start);
  box.style.height = "0px";
  box.style.minHeight = "0px";
  const y = box.scrollHeight;
  box.style.height = height;
  box.style.minHeight = "";
  box.value = full;
  box.focus({ preventScroll: true });
  box.setSelectionRange(f.start, f.end);
  box.scrollTop = Math.max(0, y - 90);
  box.scrollIntoView({ block: "nearest" });
}

async function copyReply(findings, btn) {
  const lines = findings.map((f, i) => {
    const ask = f.ask.replace(/\.$/, "");
    return `${i + 1}. Please ${ask}.${f.clause ? `\n   Current wording: "${f.clause}"` : ""}`;
  });
  const text = `Hi,\n\nThanks for sending this over. I'd like to work together. Before I sign, I need a few changes:\n\n${lines.join("\n\n")}\n\nCan you send an updated version?\n\nThanks`;
  try {
    await navigator.clipboard.writeText(text);
    btn.textContent = "Copied. Now paste it";
  } catch {
    btn.textContent = "Couldn't copy. Try again";
  }
}

function resetCalls(message = "Find the bad parts fast", detail = `We look for ${RULES.length} common problems and tell you what to ask for instead.`) {
  $("#verdict").classList.add("calm");
  $("#verdict").replaceChildren(h("h3", {}, message), h("p", {}, detail));
  $("#findings").replaceChildren();
  $("#missing").hidden = true;
  state.scan = null;
}

function instantScan(status) {
  const text = $("#contractText").value;
  if (text.trim().length < 40) {
    resetCalls("Paste the contract first", "We need at least a few sentences to check.");
    return false;
  }
  state.scan = scanContract(text);
  showCalls({ ...state.scan, status });
  return true;
}

async function deepReview() {
  if (!instantScan("Claude is reading the whole thing. Give it up to 25 seconds. The problems below are from our quick check.")) return;
  const text = $("#contractText").value.trim();
  const btn = $("#deepBtn");
  btn.disabled = true;
  btn.textContent = "Reading…";
  try {
    const res = await fetch("/api/scan-contract", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || "failed");
    const str = (v) => (typeof v === "string" ? v : "");
    const findings = (Array.isArray(data.findings) ? data.findings : [])
      .filter((f) => str(f?.title))
      .map((f) => ({ severity: ["critical", "high", "medium", "low"].includes(f.severity) ? f.severity : "low", title: f.title, clause: str(f.clause), why: str(f.why), ask: str(f.ask) || "explain this line" }));
    const verdict = ["stop", "negotiate", "ask"].includes(data.verdict) ? data.verdict : "negotiate";
    state.scan = { findings, missing: [], verdict };
    showCalls({ ...state.scan, summary: str(data.summary) || "Claude finished reading." });
  } catch (err) {
    const why = {
      not_configured: "The AI read isn't turned on for this site yet.",
      busy: "The AI read is busy. Try again in a minute.",
    }[err.message] ?? "The AI read didn't finish. Try again in a minute.";
    const status = $("#aiStatus");
    if (status) status.textContent = `${why} The problems below are from our quick check.`;
  } finally {
    btn.disabled = false;
    btn.textContent = "Read it with AI";
  }
}

/* ---------- Later ---------- */
const SEASONS = 4;
const GROWTH = 0.06;

function renderLater(a) {
  const read = (id, min, max, fallback) => {
    const raw = $(id).value;
    return raw === "" ? fallback : Math.min(max, Math.max(min, Number(raw) || 0));
  };
  const age = Math.round(read("#age", 16, 28, 19));
  const years = 30 - age;
  const annual = Math.max(0, a.cashAfterTax) * (read("#investPct", 0, 100, 0) / 100);
  const path = growthPath({ annual, contributeYears: Math.min(SEASONS, years), totalYears: years, rate: GROWTH });
  const last = path.at(-1);
  const flight = $("#flight");
  const none = last.value < 0.5;
  flight.toggleAttribute("hidden", none);
  $("#tryReyes").hidden = !none;
  $("#laterOut").replaceChildren(...(none
    ? [a.cashGap > 0.5 ? "There's no cash left to invest in this deal. Ask for more cash first." : "Add some cash to see it grow."]
    : [h("b", {}, usd(last.value)), `by age 30. You put in ${usd(last.invested)}.`]));
  if (none) return;

  // Real values by year, drawn as the flight of the ball.
  const pt = (p) => [20 + (p.year / years) * 1090, 330 - (p.value / last.value) * 260];
  const pts = path.map(pt);
  const d = `M${pts.join("L")}`;
  const svg = (tag, attrs, text) => {
    const el = document.createElementNS("http://www.w3.org/2000/svg", tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    if (text) el.textContent = text;
    return el;
  };
  const [x, y] = pts.at(-1);
  flight.replaceChildren(
    svg("path", { d, pathLength: 1 }),
    svg("image", { href: "img/baseball.svg", x: x - 38, y: y - 38, width: 76, height: 76 }),
    svg("text", { x: 20, y: 374 }, `Age ${age}`),
    svg("text", { x: x + 38, y: y + 76, "text-anchor": "end" }, "Age 30"),
  );
}

/* ---------- Printed page ---------- */
function printMemo() {
  const a = state.analysis;
  const table = (head, rows, cls) => h("table", { class: cls },
    head && h("tr", {}, head.map((c) => h("th", {}, c))),
    rows.map((r) => h("tr", {}, r.map((c) => h("td", {}, c)))));
  const short = a.cashGap > 0.5;
  $("#printArea").replaceChildren(...[
    h("h1", {}, "NIL money summary"),
    h("p", {}, `Varsity Private, ${longDate.format(new Date())}. ${nameOf(state.stateCode)}. Estimates using ${TAX_YEAR} federal figures for a single filer. Not tax or legal advice.`),
    h("h2", {}, "Deals"),
    table(["Who's paying", "Paid in", "Agent", "Worth"], state.deals.filter((d) => Number(d.value) > 0)
      .map((d) => [d.name || "Unnamed deal", d.kind === "inkind" ? "Car or gear" : "Cash", `${Number(d.agentFeePct) || 0}%`, usd(Number(d.value))])),
    h("h2", {}, "Where the money goes"),
    table(null, [
      ["Cash from deals", usd(a.cash)],
      ["Cars and gear", usd(a.inKind)],
      ["Agent", usd(a.agentFees)],
      ["Federal income tax", usd(a.federal)],
      ["Self-employment tax", usd(a.selfEmployment.total)],
      ["State income tax", usd(a.state)],
      [short ? "Cash short" : "Cash to spend", usd(short ? a.cashGap : a.cashAfterTax)],
    ]),
    h("h2", {}, `IRS dates for ${state.year} income`),
    table(null, currentPlan(a).map((r, _, plan) => [longDate.format(r.due), describe(r, plan)[0], usd(r.amount)])),
    state.scan && h("h2", {}, `Contract: ${VERDICTS[state.scan.verdict]}`),
    state.scan && table(null, state.scan.findings.map((f) => [f.title, `Ask them to ${f.ask.replace(/\.$/, "")}.`]), "flags"),
    h("h2", {}, "Ask a tax preparer"),
    h("p", {}, "Will any of this come on a W-2 instead of a 1099? Do I owe tax in states where I played? Do I qualify for the business income deduction?"),
  ].filter(Boolean));
  window.print();
}

/* ---------- Start ---------- */
$("#stateSelect").append(...STATES.map(([code, name]) => h("option", { value: code }, name)));
$("#stateSelect").addEventListener("change", (e) => { setStateCode(e.target.value); render(); });
$("#stateRate").addEventListener("input", (e) => {
  state.stateRate = Math.min(15, Math.max(0, Number(e.target.value) || 0));
  render();
});
$("#addDeal").addEventListener("click", () => {
  state.deals.push({ ...BLANK_DEAL });
  renderRows();
  $("#dealRows").lastElementChild.querySelector("input").focus();
});
document.querySelectorAll("[data-preset]").forEach((b) => b.addEventListener("click", () => {
  loadPreset(b.dataset.preset);
  if (b.dataset.preset === "blank") $("#dealRows input").focus();
}));
$("#alreadyPaid").addEventListener("input", () => renderDates(state.analysis));
["#investPct", "#age"].forEach((id) => $(id).addEventListener("input", () => renderLater(state.analysis)));

const contractBox = $("#contractText");
$("#loadSample").addEventListener("click", () => { contractBox.value = SAMPLE_CONTRACT; contractBox.scrollTop = 0; instantScan(); });
$("#scanBtn").addEventListener("click", () => {
  instantScan();
  // Stacked layout: the answer is below the paper, so go to it.
  const calls = $(".calls");
  if (calls.getBoundingClientRect().top > window.innerHeight * 0.6) window.scrollTo({ top: calls.getBoundingClientRect().top + window.scrollY - 90 });
});
$("#deepBtn").addEventListener("click", deepReview);
$("#printMemo").addEventListener("click", printMemo);
$("#tryReyes").addEventListener("click", () => loadPreset("reyes"));

resetCalls();
loadPreset("truck");
new ResizeObserver(() => renderField(state.analysis)).observe($("#band"));
startIntro();
startScroll();
