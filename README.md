# Varsity Private

**[Try it live](https://varsityprivate.netlify.app)** · **[Watch the demo](https://youtu.be/FjY68H7eQjI)**

![Varsity Private home page](devpost-screenshots/1-home.jpg)

**Know what you'll really keep before you sign.** A free money tool for college athletes with NIL (name, image and likeness) deals. Each section is its own sport, with real footage and its own colors.

- **Football, your money**: the cash you keep after tax and your agent, on a field where 100 yards is everything they offered. If tax is more than the cash, it says how short you are and how much more cash to ask for.
- **Track, tax dates**: how much of each $1,000 to save, and what to pay the IRS on which date. Missed payments roll into the next date, and nothing lands past that year's April deadline.
- **Basketball, contract check**: looks for 25 costly kinds of clause on your device, says what to ask for, highlights each line in the contract, and writes a reply to the brand. An optional AI read uses Claude.
- **Baseball, growth**: an example of what investing part of the cash could become by age 30.
- **Soccer, printed summary** for a parent, agent or tax preparer.

No accounts, no database, nothing saved. The math runs in the browser.

## Project layout

```
public/                 the website (static, no build step)
  index.html
  css/styles.css
  js/tax.js             tax engine (pure functions, unit-tested)
  js/scanner.js         contract check rules
  js/app.js             UI
  js/motion.js          intro timing, scroll motion, section colors
  img/                  drawn balls and textures
  video/                intro and section loops (Mixkit clips, trimmed)
netlify/functions/
  scan-contract.mjs     AI read endpoint → Claude API
netlify.toml            publish folder, functions, security headers
tests/engine.test.mjs   node --test suite
```

## Deploy to Netlify

### Option A — from GitHub (recommended)

1. Push this folder to a new GitHub repository.
2. In Netlify: **Add new site → Import an existing project** and pick the repo. `netlify.toml` sets everything (publish folder `public`, functions folder `netlify/functions`). There's no build command.
3. **Site configuration → Environment variables → Add a variable**: `ANTHROPIC_API_KEY` = your key from the [Claude Console](https://platform.claude.com). Mark it as a secret.
4. **Deploys → Trigger deploy**. The AI read is now live at `/api/scan-contract`.

### Option B — Netlify CLI

```bash
npm install
npx netlify-cli login
npx netlify-cli init
npx netlify-cli env:set ANTHROPIC_API_KEY "<your key>" --secret
npx netlify-cli deploy --prod
```

### Option C — drag and drop

Drag the `public/` folder onto [app.netlify.com/drop](https://app.netlify.com/drop). Everything works except the AI read (drag-and-drop doesn't deploy functions); the page falls back to the on-device check.

### Local development

```bash
npm install
npm test
npx netlify-cli dev     # serves the site and the function on http://localhost:8888
```

`netlify dev` pulls environment variables from your linked Netlify site, or set `ANTHROPIC_API_KEY` in your shell.

## The AI model

The AI read calls `claude-opus-5-6` by default with low effort, structured JSON output and server-side refusal fallbacks. Claude Opus 5.6 needs an organization with 30-day data retention (it isn't available under zero data retention). To use another model, set `CLAUDE_MODEL` in Netlify, for example `claude-opus-5-5`.

Netlify functions have a time limit. The function gives up after 25 seconds, and the page falls back to the on-device check. If reviews time out on long contracts, set `CLAUDE_MODEL=claude-haiku-5-5` for faster replies.

## Security (for the ArgosX "Most Secure Build" leaderboard)

- Strict Content-Security-Policy: no inline scripts, no third-party scripts, and `connect-src 'self'`. Plus HSTS, `X-Frame-Options: DENY`, `nosniff`, Referrer-Policy, Permissions-Policy, COOP and CORP.
- The API key lives only in a Netlify environment variable, server-side.
- The function accepts POST only, rejects cross-origin calls, caps input at 20,000 characters, never logs contract text, and returns `Cache-Control: no-store`.
- The system prompt treats contract text as data, so instructions hidden in a contract are ignored.
- User and AI text is inserted with `textContent`, never as HTML.
- No cookies, no storage, no accounts, no personal data.

ArgosX Pro scans take 60–90 minutes, and only need to start before the deadline.

## Accuracy: check before you present

The engine uses **2026 federal figures for a single filer** and treats all NIL income as self-employment (1099) income. Confirm these constants in `public/js/tax.js` against IRS sources:

| Constant | Value used |
|---|---|
| Standard deduction | $16,100 |
| Bracket tops (10% → 35%) | $12,400 · $50,400 · $105,700 · $201,775 · $256,225 · $640,600 |
| Social Security wage base | $184,500 |
| SE tax | 15.3% on 92.35% of net profit; zero under $400 |
| Additional Medicare tax | 0.9% over $200,000 |

Simplifications, which the site discloses: state tax is a flat rate the user enters; no QBI deduction (so estimates run high, which is the safe direction for a set-aside); no other income; estimated payments follow the standard 25/50/75/100% schedule, not the annualized method. School revenue-share payments may be reported differently from third-party NIL deals.

The contract check matches phrases. It reads around them ("non-exclusive", "shall not renew") but can still miss unusual wording, so it never calls a contract safe.

## Footage

Clips are from [Mixkit](https://mixkit.co/license/), marked with its Free License: 42561, 42563, 44454, 2275, 44464, 43499, 43494, 855, 853, 32812, 609, 876, 869, 880. The header player cutouts come from clips 869, 873 and 877. Their quotes are labeled examples, not real reviews. Computers get 1080p, phones get the `-sm` files. With reduced motion turned on, the intro and scroll motion stay still.

All athletes and brands in the examples are fictional.
