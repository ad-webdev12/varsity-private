// Varsity Private: instant contract check.
// Runs entirely in the browser, so the contract text never leaves the device.
//
// This is a phrase check, not a lawyer. Two things keep it honest:
//   1. It reads around each phrase ("non-exclusive", "shall not renew", "Brand shall indemnify")
//      so fair wording isn't flagged.
//   2. It never says a contract is good. No matches means "nothing on our list", not "safe to sign".
//
// `ask` is written as a request to the brand: it follows "Ask them to" and goes in the reply email.

export const RULES = [
  {
    id: "future-earnings",
    severity: "critical",
    title: "They take a cut of your future pay",
    pattern: /\b(\d{1,3}(\.\d+)?\s?%|percent(age)?|share|portion)[^.;]{0,60}\b(future|professional|pro|lifetime|nfl|nba|wnba|mlb|nhl|mls)\b[^.;]{0,40}\b(earnings|income|salary|salaries|contracts?|compensation|bonus(es)?|revenues?)\b/i,
    skip: /\b(brand|company|sponsor)\s+(shall|will|must|agrees to)\s+pay\b/i,
    why: "You'd owe them part of what you make later, possibly as a pro, in exchange for a deal you signed in college.",
    ask: "remove any claim on income outside this deal",
  },
  {
    id: "ownership",
    severity: "critical",
    title: "They own your name or likeness",
    pattern: /\b(all (of (his|her|their) )?rights?,? (title,? )?(and|&) interest|(shall|will) (exclusively )?own|(sole|exclusive) (owner|property)|transfers? ownership)\b/i,
    skip: /\b(athlete|talent)\s+(shall|will)\s+(retain|keep|own)|\b(brand|company|sponsor)('s)? (trademarks|logos|marks)\b/i,
    why: "Licensing lets a brand use your image for a while. Ownership means it's theirs, and you may need permission to use it yourself.",
    ask: "make this a limited license, with ownership of my name, image and likeness staying with me",
  },
  {
    id: "power-of-attorney",
    severity: "critical",
    title: "They can sign for you",
    pattern: /\b(power of attorney|attorney-in-fact)\b/i,
    why: "This lets someone else sign legal papers in your name.",
    ask: "remove the power of attorney",
  },
  {
    id: "perpetual",
    severity: "high",
    title: "They can use you forever",
    pattern: /\b(in perpetuity|perpetual(ly)?|irrevocabl[ey]|forever|for all time|for (the )?life(time)?( of)?)\b/i,
    why: "They could keep running ads with your face after the deal ends, including after you go pro and it's worth far more.",
    ask: "limit usage rights to the contract term, plus 90 days to clear out existing posts and stock",
  },
  {
    id: "long-term",
    severity: "high",
    title: "Runs longer than college",
    pattern: /\b(\d{1,2}|four|five|six|seven|eight|nine|ten|fifteen|twenty)(\s*\(\d+\))?[\s-]years?\b(?! (of age|old))/i,
    accept: (match) => {
      const words = { four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, fifteen: 15, twenty: 20 };
      return (words[match[1].toLowerCase()] ?? Number(match[1])) >= 4;
    },
    why: "Your value can change a lot in one season. A term this long locks in today's price.",
    ask: "shorten this to one year, with renewal only if we both agree",
  },
  {
    id: "exclusivity",
    severity: "high",
    title: "You can't work with competitors",
    pattern: /\b(exclusiv(e|ely|ity)(?! (jurisdiction|venue|remedy|owner|property))|shall not (endorse|promote|work with)|competing (brand|product|compan)(s|y|ies)?|non-?compete)\b/i,
    why: "It can block a bigger offer in the same category, or clash with your school's own apparel and drink sponsors.",
    ask: "name the exact competing products, and end exclusivity on the day payments end",
  },
  {
    id: "morals",
    severity: "high",
    title: "They decide what counts as bad behavior",
    pattern: /\b(morals? clause|moral turpitude|disrepute|embarrass(es|ment|ing)?|negative publicity)\b/i,
    why: "With wording this loose, a bad headline or an unpopular post could be enough to end the deal.",
    ask: "define the conduct precisely, such as a criminal conviction, and give me notice and a chance to respond",
  },
  {
    id: "one-sided-exit",
    severity: "high",
    title: "They can walk away whenever they want",
    pattern: /\b(brand|company|sponsor) (may|can|reserves the right to) (terminate|cancel|end)\b[^.;]{0,80}\b(any time|whenever|any reason|no reason|without (cause|notice)|immediately|(sole|absolute) discretion)\b/i,
    why: "They can cancel at any point. Check whether you can too.",
    ask: "give both of us the same right to end the deal, with 30 days' notice and payment for work already done",
  },
  {
    id: "clawback",
    severity: "high",
    title: "They can take the money back",
    pattern: /\b(repay|refund|claw-?back|return (all|any) (payments|compensation|fees)|forfeits?)\b/i,
    athleteOnly: true,
    why: "You could have to repay money you've already spent and already owe tax on.",
    ask: "remove repayment of anything I've already earned",
  },
  {
    id: "penalty",
    severity: "high",
    title: "You pay a penalty if you break it",
    pattern: /\b(liquidated damages|early termination fee|termination penalty|penalty of)\b/i,
    athleteOnly: true,
    why: "A fixed penalty can be bigger than everything the deal paid you.",
    ask: "remove the penalty, or cap it at what I've been paid",
  },
  {
    id: "loan",
    severity: "high",
    title: "Part of this may be a loan",
    pattern: /\b(loan|recoup(able|ed|ment)?|promissory note|repayable advance|accrue interest)\b/i,
    why: "Money you have to pay back isn't income. It's debt.",
    ask: "confirm in writing that every payment is earned and never has to be repaid",
  },
  {
    id: "ai-likeness",
    severity: "high",
    title: "They can make an AI version of you",
    pattern: /\b(digital (replica|double|twin)|synthetic (media|likeness|voice)|artificial intelligence|machine learning|generative ai|ai[- ]generated)\b/i,
    why: "Your face or voice could end up in content you never made or approved.",
    ask: "ban AI-generated use of my face and voice unless I approve each use in writing",
  },
  {
    id: "eligibility",
    severity: "high",
    title: "Pay is tied to your school or stats",
    pattern: /\b(contingent|conditioned|conditional|provided that|so long as)\b[^.;]{0,80}\b(enroll(s|ed|ment)?|transfers?|roster|playing time|touchdowns?|statistics|remains? at)\b/i,
    why: "Pay tied to enrolling, staying or performing can put your eligibility at risk. Show this line to your compliance office.",
    ask: "tie payment to the promotional work, not to my enrollment, roster spot or performance",
  },
  {
    id: "all-media",
    severity: "medium",
    title: "They can use you in any ad, anywhere",
    pattern: /\b(now known or (hereafter|later) (devised|created|developed)|any and all media|all media|throughout the (world|universe)|worldwide)\b/i,
    why: "You could show up in TV spots, billboards or partner ads you never agreed to.",
    ask: "list the specific channels, and get my approval for anything else",
  },
  {
    id: "auto-renew",
    severity: "medium",
    title: "It renews by itself",
    pattern: /\b(automatically (renews?|extends?)|(renews?|extends?) automatically|auto-?renew(s|al)?|successive [\w-]+(-| )?(terms|periods))\b/i,
    why: "You could be locked into this season's price for next season.",
    ask: "replace automatic renewal with a renewal we both sign",
  },
  {
    id: "late-pay",
    severity: "medium",
    title: "You wait months to get paid",
    pattern: /\b(net[- ]?(60|90|120)|within (sixty|ninety|60|90|120)\s*(\(\d+\)\s*)?days)\b/i,
    needs: /\b(pay|paid|payable|payment|invoice|compensation|net)\b/i,
    why: "Tax dates don't wait for a slow check.",
    ask: "pay within 30 days, with part of the fee at signing",
  },
  {
    id: "keeps-content",
    severity: "medium",
    title: "They keep your content after it ends",
    pattern: /\b(keep|retain|continue (to use|using))\b[^.;]{0,50}\b(content|materials?|posts|footage|work|likeness)\b/i,
    brandOnly: true,
    why: "Ending the deal doesn't end their use of what you made.",
    ask: "stop using my content when the deal ends",
  },
  {
    id: "one-sided-change",
    severity: "medium",
    title: "They can change the deal without you",
    pattern: /\b(brand|company|sponsor) (may|can|reserves the right to) (modify|amend|change|revise)\b/i,
    why: "The version you signed may not be the version you're held to.",
    ask: "require both signatures for any change",
  },
  {
    id: "assignment",
    severity: "medium",
    title: "They can hand your deal to someone else",
    pattern: /\b(assign|transfer|sell) (this agreement|its rights|the rights|any of its rights)\b/i,
    brandOnly: true,
    why: "Your contract, and your image, could go to a company you'd never work with.",
    ask: "get my written consent before assigning this agreement",
  },
  {
    id: "indemnify",
    severity: "medium",
    title: "You cover their legal bills",
    pattern: /\b(indemnif(y|ies|ication)|hold harmless)\b/i,
    athleteOnly: true,
    skip: /\b(each party|both parties|mutual(ly)?|the other party)\b/i,
    why: "If something goes wrong, their lawyers could be your expense.",
    ask: "make this mutual, and cap what I could owe at what I've been paid",
  },
  {
    id: "waiver",
    severity: "medium",
    title: "You give up legal rights",
    pattern: /\b(waives?|waiver of|releases? (brand|company|sponsor) from)\b/i,
    athleteOnly: true,
    why: "You'd be signing away protections before you know if you'll need them.",
    ask: "remove the waiver, or list exactly which rights it covers",
  },
  {
    id: "arbitration",
    severity: "low",
    title: "Disputes happen on their turf",
    pattern: /\b(binding arbitration|exclusive (jurisdiction|venue)|governed by the laws of)\b/i,
    why: "You might have to argue your case in another state, in private, at your own cost.",
    ask: "use my home state for any dispute, or cover the arbitration fees",
  },
  {
    id: "workload",
    severity: "low",
    title: "That's a lot of posting",
    pattern: /\b(\d+|one|two|three|four|five|six|seven|eight|nine|ten)\s*(\(\d+\)\s*)?(posts?|stories|videos|appearances|reels) (per|each|a|every) (day|week)\b/i,
    why: "Weekly quotas don't pause for game weeks, travel or finals.",
    ask: "set a monthly cap, with no posts due in game weeks or finals",
  },
  {
    id: "in-kind",
    severity: "low",
    title: "Some of your pay isn't cash",
    pattern: /\b(in[- ]kind|vehicle|complimentary|free (product|merchandise|housing)|retail value|gift cards?)\b/i,
    why: "Free products and cars you're given for work are generally taxed at what they're worth.",
    ask: "put the fair market value in writing, and add enough cash to cover the tax on it",
  },
  {
    id: "confidential",
    severity: "low",
    title: "You can't show it to anyone",
    pattern: /\b(strictly confidential|shall not disclose (the|this|its|any) (terms|agreement))\b/i,
    why: "Many schools and states require you to report NIL deals, and you need to be able to get advice.",
    ask: "let me share this with my school, family, agent, lawyer and tax preparer",
  },
];

// Things a fair contract should say. We can only report that we didn't find them.
const EXPECTED = [
  { id: "pay-date", title: "When you get paid", pattern: /\b(net[- ]?\d+|(pay|paid|payable|payment)[^.;]{0,80}\b(within|upon|on|by|before|days|monthly)\b)/i },
  { id: "end-date", title: "When the deal ends", pattern: /\b(term of|initial term|expires?|expiration|ends? on|ending|until|through (january|february|march|april|may|june|july|august|september|october|november|december))\b/i },
  { id: "your-exit", title: "How you can get out", pattern: /\b(athlete|talent|student-athlete|either party|both parties|you) (may|can) (terminate|cancel|end)\b/i },
  { id: "school-rules", title: "What happens if it conflicts with school rules", pattern: /\b(school|university|college|institution|ncaa|compliance)\b/i },
];

export const ORDER = { critical: 0, high: 1, medium: 2, low: 3 };

// "not perpetual", "may not use the content in perpetuity", "non-exclusive", "neither party may assign".
// Stops at joining words, and at verbs where the "not" makes things worse ("may not revoke this perpetual license").
const NEGATED = /\b(non|not|never|no|neither|nor|without)[\s-]+(?:(?!(?:and|but|or|is|are|be|revoke|terminate|cancel|end|withdraw|limit|challenge|contest)\b)[\w'-]+\s+){0,5}$/i;
const PARTY = /\b(brand|company|sponsor|collective)\b|\b(athlete|talent|student-athlete|licensor)\b/gi;

function lastParty(before) {
  let last = null;
  for (const m of before.matchAll(PARTY)) last = m[1] ? "brand" : "athlete";
  return last;
}

function matches(rule, sentence) {
  if (rule.skip?.test(sentence) || (rule.needs && !rule.needs.test(sentence))) return false;
  for (const m of sentence.matchAll(new RegExp(rule.pattern.source, "gi"))) {
    const before = sentence.slice(0, m.index);
    if (NEGATED.test(before)) continue;
    if (rule.accept && !rule.accept(m)) continue;
    const party = lastParty(before);
    if (rule.athleteOnly && party === "brand") continue;
    if (rule.brandOnly && party === "athlete") continue;
    return true;
  }
  return false;
}

/** Check each sentence so a finding can point at the line that triggered it. */
export function scanContract(text) {
  const sentences = splitSentences(text);
  const findings = [];
  for (const rule of RULES) {
    // Prefer the longest match so a heading like "Exclusivity." isn't the quote.
    const hit = sentences.filter((s) => matches(rule, s.text)).sort((a, b) => b.text.length - a.text.length)[0];
    if (hit) {
      const { id, severity, title, why, ask } = rule;
      findings.push({ id, severity, title, why, ask, clause: hit.text, start: hit.start, end: hit.end });
    }
  }
  findings.sort((a, b) => ORDER[a.severity] - ORDER[b.severity]);
  const flat = normalize(text);
  const missing = EXPECTED.filter((e) => !e.pattern.test(flat)).map(({ id, title }) => ({ id, title }));
  return { findings, missing, verdict: verdictFor(findings) };
}

/** "stop" | "negotiate" | "ask" | "unknown". There is deliberately no "safe". */
export function verdictFor(findings) {
  const n = (s) => findings.filter((f) => f.severity === s).length;
  if (n("critical") || n("high") >= 2) return "stop";
  if (n("high") || n("medium") >= 2) return "negotiate";
  return findings.length ? "ask" : "unknown";
}

// Same length as the input, so positions still line up with the textarea. Text copied from a PDF
// breaks lines mid-sentence, so single line breaks become spaces and only blank lines split.
function normalize(text) {
  return text.replace(/[\u2018\u2019]/g, "'").replace(/\u00a0/g, " ").replace(/([^\n])\n(?!\s*\n)/g, "$1 ");
}

export function splitSentences(text) {
  const flat = normalize(text);
  const out = [];
  let from = 0;
  const push = (to) => {
    const raw = flat.slice(from, to);
    const lead = raw.length - raw.trimStart().length;
    const trimmed = raw.trim();
    if (trimmed.length > 3) out.push({ text: trimmed.replace(/\s+/g, " "), start: from + lead, end: from + lead + trimmed.length });
    from = to;
  };
  for (const m of flat.matchAll(/[.;!?](?=\s|$)|\n/g)) push(m.index + 1);
  push(flat.length);
  return out;
}

export const SAMPLE_CONTRACT = `NAME, IMAGE AND LIKENESS AGREEMENT

This Agreement is entered into between Brightwater Beverage Co. ("Brand") and the undersigned student-athlete ("Athlete").

1. Grant of Rights. Athlete grants Brand an irrevocable, worldwide license to use Athlete's name, image, likeness, voice and signature in any and all media now known or hereafter devised, in perpetuity.

2. Deliverables. Athlete shall publish four (4) posts per week on Instagram and TikTok featuring Brand products, and make two appearances per month at Brand events.

3. Exclusivity. During the Term and for twenty-four (24) months thereafter, Athlete shall not endorse, promote or appear with any competing brand of beverage, energy drink or sports nutrition product.

4. Compensation. Brand shall pay Athlete $18,000, payable net 90 days after the end of each quarter, plus complimentary product with a retail value of $3,500.

5. Conduct. Brand may terminate this Agreement immediately, in its sole discretion, if Athlete engages in conduct that brings Athlete or Brand into public disrepute. Upon such termination, Athlete shall repay all compensation received under this Agreement.

6. Term. This Agreement has an initial term of twelve (12) months and shall automatically renew for successive twelve-month terms unless terminated by Brand.

7. Assignment. Brand may assign this Agreement and its rights to any successor or affiliate without notice to Athlete.

8. Indemnity. Athlete shall indemnify and hold harmless Brand from any claims arising from Athlete's conduct or posts.

9. Confidentiality. The terms of this Agreement are strictly confidential and Athlete shall not disclose the terms to any third party.

10. Disputes. Any dispute shall be resolved by binding arbitration in Brand's home county, governed by the laws of the State of Delaware.`;
