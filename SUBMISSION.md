# Devpost submission: Varsity Private

## Tagline

Know what you'll really keep before you sign.

## Short description (under 200 characters)

A free tool for college athletes with NIL deals. See the cash you can really spend, what to send the IRS and when, and which contract lines to push back on before you sign.

---

## Inspiration

A dealership gives a college player a $42,000 truck and $8,000 in cash. It sounds like a $50,000 deal. But the truck is generally taxed like income, nobody withholds anything, and the truck can't pay the bill. In our example the player ends up **$3,059 short**.

Pro athletes have people who catch this. Most college athletes don't. We built the tool we'd want a friend to open before signing.

## What it does

Each part of the site is a different sport, so it feels like it belongs to athletes.

- **Football: see what you'll really keep.** Add your deals and get one number, the cash left after tax and your agent. A field shows where the rest goes. 100 yards is everything they offered.
- **It tells you what to ask for.** For the truck deal, that's about $4,600 more in cash, which covers the tax on everything.
- **Track: know when your taxes are due.** See how much to save from each $1,000, and what to pay the IRS on which date.
- **Basketball: check your contract.** It looks for 25 common problems on your device, explains each one in plain English, shows you the line, and writes an email asking for changes. An optional AI read uses Claude.
- **Baseball: see your money grow.** An example of what investing part of the cash could become by age 30.
- **Soccer: show someone you trust.** Print a summary for a parent, agent or tax preparer.

## How we built it

- Plain HTML, CSS and JavaScript on Netlify, with no framework and no build step. The scroll motion, bouncing balls and color changes are our own code.
- A tested tax engine: 2026 federal brackets, standard deduction, self-employment tax with the Social Security cap, and the extra Medicare tax.
- A contract checker that runs in the browser, so the text stays on your device unless you ask for the AI read.
- A Netlify Function that calls the Claude API and returns structured results.
- A strict security policy, no accounts, no storage, and the API key kept on the server.

## Challenges

- **Our first contract checker was wrong in a dangerous way.** It gave an A to a contract that took 50% of an athlete's future pro earnings, and an F to a fair one that said "non-exclusive." We rebuilt it to read the words around each phrase and to tell who owes whom. We also dropped letter grades. It now never says a contract is safe, only that it found no flags.
- **Our first tax calendar spread one year's bill too far.** It put 2026 tax on dates as late as September 2027. Now missed payments roll into the next date and everything lands by April 15.
- **"Yours to keep" was misleading.** It counted the truck. The big number is now cash only.

## What we're proud of

You can understand the truck problem in about five seconds, without knowing what self-employment tax is.

## What we learned

How self-employment tax and estimated payments work, and that a confident wrong answer is worse than "we didn't find anything, but have someone read it."

## What's next

- Testing with college athletes and a sports tax preparer
- Tax for games played in other states
- School payments that arrive on a W-2

## Built with

`html` `css` `javascript` `netlify` `netlify-functions` `claude-api`

## Disclosure

Built during the hackathon with AI assistance (Claude Code) for code, design and writing. The optional AI contract read uses the Claude API. Sports footage and player cutouts: Mixkit (Free License), edited by us. The quotes in the header are labeled examples, not real reviews. Font: Barlow, from Google Fonts. Estimates are for learning and aren't tax, legal or investment advice. Example athletes and brands are fictional.

---

## Demo video script (about 1:45)

| Time | Screen | Say |
|---|---|---|
| 0:00 | Reload the page and let the intro play | Nothing. Let the clips, the issue, the promise and the tennis match land. |
| 0:12 | Click "See what I keep" | "This player got a truck and eight thousand dollars. It's a fifty-thousand-dollar deal, and they're three thousand dollars short. The truck gets taxed too." |
| 0:28 | Point at the advice, then the field | "So before signing, ask for forty-six hundred more in cash. On the field, the bright part is tax their cash can't cover." |
| 0:42 | Click "Quarterback, 5 deals" | "Here's a quarterback with five deals. A hundred and one thousand offered. Twenty-seven thousand in cash to keep." |
| 0:54 | Scroll to the track | "Save 480 dollars of every thousand. Here's the date, and here's the amount." |
| 1:06 | Scroll to basketball, "Try a sample" | "Now the contract. Fourteen problems. They can use your face forever, and they can take the money back." |
| 1:20 | "Show me where", then "Copy an email asking for changes" | "It shows you the line, tells you what to ask for, and writes the email." |
| 1:32 | Scroll through baseball to soccer | "See what it could grow into, then print it for someone you trust." |
| 1:42 | Night game | "Free, no account. Varsity Private." |

Record at 1440 by 900 with the bookmarks bar hidden.
