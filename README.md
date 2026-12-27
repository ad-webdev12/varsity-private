# Varsity Private

**[Try it live](https://varsityprivate.netlify.app)** · **[Watch the demo](https://youtu.be/FjY68H7eQjI)**

![Varsity Private home page](devpost-screenshots/1-home.jpg)

**Know what you'll really keep before you sign.** A free money tool for college athletes with NIL (name, image and likeness) deals. Each section is its own sport, with real footage and its own colors.

- **Football, your money**: the cash you keep after tax and your agent, on a field where 100 yards is everything they offered. If tax is more than the cash, it says how short you are and how much more cash to ask for.
- **Track, tax dates**: how much of each $1,000 to save, and what to pay the IRS on which date. Missed payments roll into the next date, and nothing lands past that year's April deadline.
- **Basketball, contract check**: looks for 25 costly kinds of clause on your device, says what to ask for, highlights each line in the contract, and writes a reply to the brand.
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
  img/                  players, drawn balls and textures
  video/                intro and section loops (Mixkit clips, trimmed)
  robots.txt, sitemap.xml, og.jpg
netlify.toml            publish folder, security headers
tests/engine.test.mjs   node --test suite
```

## Deploy to Netlify

It's a static site: no build step, no server code and no keys.

- **From GitHub:** in Netlify, **Add new site → Import an existing project** and pick this repo. `netlify.toml` sets everything.
- **Drag and drop:** drop the `public/` folder on [app.netlify.com/drop](https://app.netlify.com/drop). This skips the security headers in `netlify.toml`.

### Local development

```bash
npm test
npm run dev     # http://localhost:8888
```

## Security

- Everything runs in the browser. There is no backend, API, account, cookie or database to attack, and contract text never leaves the device.
- Content-Security-Policy allows only this site's own scripts, plus the exact hash of the badge script Netlify adds on its free plan. Inline styles are allowed because that badge's styles change with screen size.
- HSTS, `X-Frame-Options: DENY`, `nosniff`, Referrer-Policy, Permissions-Policy, COOP and CORP.
- Everything a visitor types is inserted with `textContent`, never as HTML. Out-of-range numbers show a message and are left out of the math.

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

Clips are from [Mixkit](https://mixkit.co/license/), marked with its Free License: 42561, 42563, 44454, 2275, 44464, 43499, 43494, 855, 853, 32812, 609, 876, 869, 880. The three players in the header are AI-generated, not real people. Their quotes are labeled examples, not real reviews. Computers get 1080p, phones get the `-sm` files. With reduced motion turned on, the intro and scroll motion stay still.

All athletes and brands in the examples are fictional.
