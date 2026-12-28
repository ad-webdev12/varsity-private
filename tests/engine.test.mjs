import { test } from "node:test";
import assert from "node:assert/strict";
import { federalIncomeTax, selfEmploymentTax, analyzeDeals, extraCashToCover, businessDay, planYears, paymentPlan, daysUntil } from "../public/js/tax.js";
import { scanContract, SAMPLE_CONTRACT } from "../public/js/scanner.js";

const near = (a, b, tol = 1) => assert.ok(Math.abs(a - b) <= tol, `${a} != ${b}`);

test("federal brackets stack", () => {
  assert.equal(federalIncomeTax(0), 0);
  near(federalIncomeTax(12400), 1240);
  near(federalIncomeTax(50400), 1240 + 38000 * 0.12);
});

test("self-employment tax: 15.3% of 92.35%, zero under $400", () => {
  near(selfEmploymentTax(10000).total, 10000 * 0.9235 * 0.153);
  assert.equal(selfEmploymentTax(300).total, 0);
});

test("social security stops at the wage base", () => {
  const se = selfEmploymentTax(1_000_000);
  near(se.socialSecurity, 184500 * 0.124);
  assert.ok(se.additionalMedicare > 0);
});

test("in-kind deals create a cash gap", () => {
  const r = analyzeDeals([{ kind: "inkind", value: 60000, agentFeePct: 0 }]);
  assert.equal(r.cash, 0);
  assert.ok(r.totalTax > 0);
  near(r.cashGap, r.totalTax);
  near(r.inKindTax, r.totalTax);
});

test("agent fees reduce taxable profit", () => {
  const a = analyzeDeals([{ kind: "cash", value: 50000, agentFeePct: 0 }]);
  const b = analyzeDeals([{ kind: "cash", value: 50000, agentFeePct: 20 }]);
  assert.ok(b.totalTax < a.totalTax);
  near(b.agentFees, 10000);
});

test("state rate applies", () => {
  const a = analyzeDeals([{ kind: "cash", value: 50000 }], { stateRate: 0 });
  const b = analyzeDeals([{ kind: "cash", value: 50000 }], { stateRate: 0.05 });
  near(b.totalTax - a.totalTax, b.agi * 0.05);
});

test("extra cash closes the gap, tax on the extra included", () => {
  const deals = [{ kind: "inkind", value: 42000 }, { kind: "cash", value: 8000, agentFeePct: 10 }];
  const extra = extraCashToCover(deals);
  assert.ok(extra > analyzeDeals(deals).cashGap);
  near(analyzeDeals([...deals, { kind: "cash", value: extra, agentFeePct: 10 }]).cashAfterTax, 0);
  assert.equal(extraCashToCover([{ kind: "cash", value: 5000 }]), 0);
});

const ymd = (d) => [d.getFullYear(), d.getMonth() + 1, d.getDate()].join("-");

test("tax dates move off weekends and holidays", () => {
  assert.equal(ymd(businessDay(2027, 0, 15)), "2027-1-15");
  assert.equal(ymd(businessDay(2028, 0, 15)), "2028-1-18"); // Saturday, then MLK Day
  assert.equal(ymd(businessDay(2028, 3, 15)), "2028-4-18"); // Saturday, then Emancipation Day observed
});

test("a 2026 bill is never scheduled past April 15, 2027", () => {
  const today = new Date(2026, 11, 26);
  assert.deepEqual(planYears(today), [2026, 2027]);
  const plan = paymentPlan({ year: 2026, bill: 10000, today });
  assert.deepEqual(plan.map((r) => ymd(r.due)), ["2027-1-15", "2027-4-15"]);
  assert.deepEqual(plan.map((r) => r.amount), [10000, 0]);
  assert.ok(plan[0].catchUp);
  assert.equal(daysUntil(plan[0].due, today), 20);
});

test("next year's bill splits into four, and payments already made count", () => {
  const today = new Date(2026, 11, 26);
  assert.deepEqual(paymentPlan({ year: 2027, bill: 10000, today }).map((r) => r.amount), [2500, 2500, 2500, 2500, 0]);
  assert.deepEqual(paymentPlan({ year: 2026, bill: 10000, alreadyPaid: 7500, today }).map((r) => r.amount), [2500, 0]);
});

test("after January only the return is left, and small bills skip installments", () => {
  assert.deepEqual(paymentPlan({ year: 2026, bill: 10000, today: new Date(2027, 1, 1) }).map((r) => [r.kind, r.amount]), [["return", 10000]]);
  assert.equal(paymentPlan({ year: 2027, bill: 900, today: new Date(2026, 11, 26) }).length, 1);
});

const ids = (text) => scanContract(text).findings.map((f) => f.id);

test("sample contract trips the big red flags", () => {
  const found = ids(SAMPLE_CONTRACT);
  for (const id of ["perpetual", "exclusivity", "morals", "one-sided-exit", "clawback", "auto-renew", "late-pay", "assignment", "indemnify", "workload", "in-kind", "confidential", "arbitration", "all-media"]) {
    assert.ok(found.includes(id), `missing ${id}`);
  }
  assert.equal(scanContract(SAMPLE_CONTRACT).verdict, "stop");
});

test("predatory contract in plain words is caught", () => {
  const text = "Athlete assigns all right, title and interest in their likeness to Brand for all time. Athlete owes Brand 50% of all future professional earnings for 20 years. Brand may cancel whenever it wants and keep the content.";
  const found = ids(text);
  for (const id of ["ownership", "future-earnings", "perpetual", "long-term", "one-sided-exit", "keeps-content"]) assert.ok(found.includes(id), `missing ${id}`);
  assert.equal(scanContract(text).verdict, "stop");
});

test("fair wording is not flagged", () => {
  assert.deepEqual(ids("Athlete grants a non-exclusive license for 90 days. This license is not perpetual and Brand may not use the content in perpetuity. Brand shall never require Athlete to repay fees earned. Brand shall indemnify Athlete. This agreement shall not automatically renew. Neither party may assign this Agreement. Each party shall indemnify the other. Athlete is at least 18 years old. Brand shall pay Athlete 10% of future revenue."), []);
});

test("a 'not' that makes things worse still gets flagged", () => {
  assert.ok(ids("Athlete may not revoke this perpetual license.").includes("perpetual"));
  assert.ok(ids("Brand may require Athlete to repay all fees.").includes("clawback"));
});

test("line breaks from a PDF don't hide a clause, and positions line up", () => {
  const text = "Heading\n\nBrand may use the photos in\nperpetuity without\nlimit.";
  const [f] = scanContract(text).findings;
  assert.equal(f.id, "perpetual");
  assert.equal(text.slice(f.start, f.end), "Brand may use the photos in\nperpetuity without\nlimit.");
});

test("no matches is never called safe", () => {
  const r = scanContract("The parties will be nice to each other and make some videos together.");
  assert.equal(r.verdict, "unknown");
  assert.equal(r.missing.length, 4);
});

test("AI boxes refuse amounts the calculator would refuse", async () => {
  const { readOffer, askAgent } = await import("../public/js/ai.js");
  const embed = async (texts) => texts.map(() => [1]);
  const ctx = { deals: [{ kind: "cash", value: 100, agentFeePct: 0 }], stateRate: 0, states: [], plan: () => "" };
  for (const q of ["What if they paid me -$999999 cash?", "What if they offered $99999999999999?", "what if my agent took 900%"]) {
    const r = await askAgent(embed, q, ctx);
    assert.equal(r.ok, false, q);
    assert.match(r.answer, /between/);
  }
  const neg = await readOffer(embed, "We will pay you -$999999");
  assert.deepEqual([neg.deals.length, neg.problems.length], [0, 1]);
  const range = await readOffer(embed, "-$500 per post");
  assert.equal(range.problems.length, 0);
});
