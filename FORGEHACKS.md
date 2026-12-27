# ForgeHacks submission: Varsity Private

**Track:** AI for Social Good

**Tagline:** AI that reads your NIL deal before you sign it. Free, private, no account.

## Inspiration
A dealership offers a college player a $42,000 truck and $8,000 in cash. The truck is generally taxed like income and can't pay its own bill, so in our example the player ends up $3,059 short. Pros have people who catch this. Most college athletes don't.

## What it does
- **Reads your offer.** Paste a DM. AI finds each amount, works out if it's cash, goods or not for you at all, and fills in the calculator.
- **Answers "what if."** Ask "what if they paid me cash instead?" The AI works out what you mean, runs our tax engine, and shows every step.
- **Reads your contract.** AI catches bad terms even in unusual wording, like "your voice may be recreated by software," and tells you what to ask for.
- **Lets you practice.** A pushy brand rep makes four offers. You reply in your own words, and AI tells you if you protected yourself.

## How we built it
The AI is all-MiniLM-L6-v2, a small open model that runs inside the browser with ONNX Runtime Web. There's no API key and no server, so contracts never leave the device. We wrote the tokenizer, trained our own 20-label clause classifier on 371 example lines, and built the four features on top. The AI only works out meaning. Every dollar comes from a tested tax engine, so it can't make up a number.

## How well it works
On lines never used for training: 16 of 19 risky clauses caught and named, where our phrase check alone got 0. It left 11 of 14 fair clauses alone. It read 5 of 5 offers, understood 11 of 12 questions and judged 7 of 8 practice replies correctly. These are small tests we wrote ourselves.

## Challenges
- The first version caught only 3 of 12 new clauses, so we trained a classifier instead of just comparing sentences.
- It once read "we sold $9 million in trucks last year" as the athlete's pay. Now it knows which money isn't yours.

## What's next
Testing with real athletes, more training examples, and fewer false alarms on fair clauses.

## What was built during ForgeHacks
Everything. The project was built between December 26 and 27, 2026, inside the hackathon window. It was also entered in the Global FinTech Innovation Challenge 2026. **All four AI features were added on December 27, after that entry.**

## Built with
`javascript` `onnx-runtime-web` `all-minilm-l6-v2` `webassembly` `web-workers` `html` `css` `netlify`

## Disclosure
Built with help from Claude Code. The header players are AI-generated, their quotes are examples, and the brands are made up. Footage: Mixkit. The brand rep's lines are scripted. Estimates are for learning, not tax or legal advice.
