// Varsity Private — tax engine.
// Pure functions, no DOM, so the same file runs in the browser and in `node --test`.
// Figures are 2026 federal, single filer. They are educational estimates, not tax advice:
// verify every constant against IRS publications before quoting them.

export const TAX_YEAR = 2026;

export const FEDERAL = {
  standardDeduction: 16100,
  // [upper bound of bracket, marginal rate]
  brackets: [
    [12400, 0.10],
    [50400, 0.12],
    [105700, 0.22],
    [201775, 0.24],
    [256225, 0.32],
    [640600, 0.35],
    [Infinity, 0.37],
  ],
};

export const SELF_EMPLOYMENT = {
  netEarningsFactor: 0.9235, // only 92.35% of profit is subject to SE tax
  socialSecurityRate: 0.124,
  socialSecurityWageBase: 184500,
  medicareRate: 0.029,
  additionalMedicareRate: 0.009,
  additionalMedicareThreshold: 200000,
  minimumNetEarnings: 400, // below this, no SE tax is due
};

// States with no tax on wage or self-employment income.
export const NO_INCOME_TAX_STATES = ["AK", "FL", "NH", "NV", "SD", "TN", "TX", "WA", "WY"];

export function federalIncomeTax(taxableIncome) {
  let tax = 0;
  let lower = 0;
  for (const [upper, rate] of FEDERAL.brackets) {
    if (taxableIncome <= lower) break;
    tax += (Math.min(taxableIncome, upper) - lower) * rate;
    lower = upper;
  }
  return tax;
}

export function marginalRate(taxableIncome) {
  for (const [upper, rate] of FEDERAL.brackets) {
    if (taxableIncome <= upper) return rate;
  }
  return FEDERAL.brackets.at(-1)[1];
}

export function selfEmploymentTax(netProfit) {
  const s = SELF_EMPLOYMENT;
  const base = Math.max(0, netProfit) * s.netEarningsFactor;
  if (base < s.minimumNetEarnings) {
    return { socialSecurity: 0, medicare: 0, additionalMedicare: 0, total: 0, deductibleHalf: 0 };
  }
  const socialSecurity = Math.min(base, s.socialSecurityWageBase) * s.socialSecurityRate;
  const medicare = base * s.medicareRate;
  const additionalMedicare = Math.max(0, base - s.additionalMedicareThreshold) * s.additionalMedicareRate;
  return {
    socialSecurity,
    medicare,
    additionalMedicare,
    total: socialSecurity + medicare + additionalMedicare,
    // Half of the regular SE tax is an above-the-line deduction; the 0.9% surtax is not.
    deductibleHalf: (socialSecurity + medicare) / 2,
  };
}

/**
 * deals: [{ name, kind: "cash" | "inkind", value, agentFeePct }]
 * options: { stateRate } as a decimal, e.g. 0.05
 *
 * Every deal is treated as 1099 self-employment income. In-kind items (cars, gear,
 * housing) are taxed at fair market value but pay nothing toward the bill.
 */
export function analyzeDeals(deals, { stateRate = 0 } = {}) {
  const clean = deals
    .map((d) => ({
      ...d,
      value: Math.max(0, Number(d.value) || 0),
      agentFeePct: Math.min(100, Math.max(0, Number(d.agentFeePct) || 0)),
    }))
    .filter((d) => d.value > 0);

  const cash = sum(clean.filter((d) => d.kind === "cash").map((d) => d.value));
  const inKind = sum(clean.filter((d) => d.kind === "inkind").map((d) => d.value));
  const offered = cash + inKind;
  const agentFees = sum(clean.map((d) => (d.value * d.agentFeePct) / 100));

  const netProfit = Math.max(0, offered - agentFees);
  const inKindProfit = sum(
    clean.filter((d) => d.kind === "inkind").map((d) => d.value * (1 - d.agentFeePct / 100)),
  );
  const se = selfEmploymentTax(netProfit);
  const agi = Math.max(0, netProfit - se.deductibleHalf);
  const taxableIncome = Math.max(0, agi - FEDERAL.standardDeduction);
  const federal = federalIncomeTax(taxableIncome);
  const state = agi * Math.max(0, stateRate);
  const totalTax = federal + se.total + state;

  const cashAfterFees = cash - agentFees;
  const cashAfterTax = cashAfterFees - totalTax;

  return {
    offered,
    cash,
    inKind,
    agentFees,
    netProfit,
    agi,
    taxableIncome,
    federal,
    selfEmployment: se,
    state,
    totalTax,
    keep: offered - agentFees - totalTax,
    cashAfterFees,
    cashAfterTax,
    cashGap: Math.max(0, -cashAfterTax),
    effectiveRate: offered > 0 ? totalTax / offered : 0,
    marginalFederal: marginalRate(taxableIncome),
    // Share of every cash dollar (after the agent) to park for the IRS and state.
    setAsideRate: cashAfterFees > 0 ? Math.min(1, totalTax / cashAfterFees) : totalTax > 0 ? 1 : 0,
    // Tax created by in-kind items alone, at the athlete's marginal rates.
    inKindTax: inKind > 0 ? totalTax - taxOn(netProfit - inKindProfit, stateRate) : 0,
  };
}

// Tax bill if net profit were `profit` instead (used to price the in-kind items on their own).
function taxOn(profit, stateRate) {
  const p = Math.max(0, profit);
  const se = selfEmploymentTax(p);
  const agi = Math.max(0, p - se.deductibleHalf);
  return federalIncomeTax(Math.max(0, agi - FEDERAL.standardDeduction)) + se.total + agi * stateRate;
}

/** Extra cash (before the agent's cut) that would bring the cash gap to zero, tax on the extra included. */
export function extraCashToCover(deals, options = {}) {
  const gapWith = (extra) =>
    analyzeDeals(extra ? [...deals, { kind: "cash", value: extra, agentFeePct: feeOnCash }] : deals, options).cashGap;
  const feeOnCash = Math.max(0, ...deals.filter((d) => d.kind === "cash").map((d) => Number(d.agentFeePct) || 0));
  if (gapWith(0) <= 0) return 0;
  let low = 0;
  let high = 1000;
  while (gapWith(high) > 0 && high < 1e9) high *= 2;
  if (high >= 1e9) return null; // fees and tax eat every extra dollar
  for (let i = 0; i < 50; i++) {
    const mid = (low + high) / 2;
    if (gapWith(mid) > 0) low = mid;
    else high = mid;
  }
  return high;
}

/** Move a federal tax date off weekends, MLK Day and DC Emancipation Day, as the IRS does. */
export function businessDay(year, month, day) {
  const d = new Date(year, month, day);
  while (d.getDay() === 0 || d.getDay() === 6 || isTaxHoliday(d)) d.setDate(d.getDate() + 1);
  return d;
}

function isTaxHoliday(d) {
  const [month, date, weekday] = [d.getMonth(), d.getDate(), d.getDay()];
  if (month === 0) return weekday === 1 && date >= 15 && date <= 21;
  // Emancipation Day is April 16, observed Friday or Monday when it lands on a weekend.
  return month === 3 && ((date === 16 && weekday > 0 && weekday < 6) || (date === 15 && weekday === 5) || (date === 17 && weekday === 1));
}

/** Income years worth planning for today: last year until its return is due, then this year and next. */
export function planYears(today = new Date()) {
  const y = today.getFullYear();
  return startOfDay(today) <= businessDay(y, 3, 15) ? [y - 1, y] : [y, y + 1];
}

/**
 * What to send the IRS, and when, for income earned in `year`.
 * Installments are cumulative (25/50/75/100%), so missed ones roll into the next date.
 * Whatever is left is due with the return the following April, never later.
 */
export function paymentPlan({ year, bill, alreadyPaid = 0, today = new Date() }) {
  const start = startOfDay(today);
  const installments = [businessDay(year, 3, 15), businessDay(year, 5, 15), businessDay(year, 8, 15), businessDay(year + 1, 0, 15)];
  const rows = [];
  let covered = Math.max(0, alreadyPaid);
  // Under $1,000 owed, the IRS doesn't ask for estimated payments.
  if (bill >= 1000) {
    installments.forEach((due, i) => {
      if (due < start) return;
      const amount = Math.max(0, (bill * (i + 1)) / 4 - covered);
      covered += amount;
      rows.push({ kind: "installment", number: i + 1, due, amount, catchUp: rows.length === 0 && amount > bill / 4 + 1 });
    });
  }
  rows.push({ kind: "return", due: businessDay(year + 1, 3, 15), amount: Math.max(0, bill - covered), catchUp: false });
  return rows;
}

function startOfDay(d) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

export function daysUntil(date, today = new Date()) {
  const a = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  const b = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
  return Math.round((b - a) / 86400000);
}

/**
 * Grow `annual` invested at the start of each of the first `contributeYears` years,
 * compounding yearly through `totalYears`. Returns one point per year.
 */
export function growthPath({ annual, contributeYears, totalYears, rate }) {
  const points = [{ year: 0, invested: 0, value: 0 }];
  let value = 0;
  let invested = 0;
  for (let year = 1; year <= totalYears; year++) {
    if (year <= contributeYears) {
      value += annual;
      invested += annual;
    }
    value *= 1 + rate;
    points.push({ year, invested, value });
  }
  return points;
}

function sum(values) {
  return values.reduce((a, b) => a + b, 0);
}
