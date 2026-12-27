// What the model compares your words against. It has never seen your wording; it matches by meaning.

// What a sum of money in a message is for.
export const PAYMENTS = {
  cash: ["we will pay you this much money", "you get a cash payment for posting", "we'll Venmo you after the appearance", "a fee for signing autographs", "monthly pay for promoting us", "a thousand dollars to be in our commercial", "money for a video"],
  inkind: ["we'll give you a truck to drive", "put you in a new pickup worth thousands", "free clothes and shoes", "a car worth this much", "free meals and products", "we'll cover an apartment for you", "gift cards and merchandise", "a brand new watch"],
  other: ["our company made this much in sales last year", "we sold millions of dollars in cars last year", "our business is worth this much", "we did big revenue this season", "we donated this much to charity", "we have this many followers", "you would owe us this penalty", "our last athlete got paid this much", "tickets cost this much for fans", "we raised this much money", "customers get this much off"],
};

export const DEAL_NAMES = {
  "Car or truck": ["a truck to drive", "a new pickup or F-150 worth thousands", "a new car from the dealership", "an SUV lease"],
  "Social posts": ["posting on Instagram and TikTok", "making a reel about our product", "social media content"],
  Appearances: ["show up at our store event", "a meet and greet with fans", "appearing at our grand opening"],
  Autographs: ["sign autographs", "signing jerseys and cards"],
  "Clothes and gear": ["free clothes and shoes", "apparel and sports gear", "merchandise"],
  "Food and drinks": ["free meals at our restaurant", "energy drinks and snacks"],
  Housing: ["an apartment to live in", "covering your rent"],
  "Camp or lessons": ["coach at our youth camp", "teach private lessons"],
  "Collective pay": ["monthly money from the school collective", "collective payment"],
  "Ad campaign": ["be the face of our ad campaign", "star in our commercial"],
};

// What a question to the money agent is asking for.
export const INTENTS = {
  toCash: ["what if they paid me cash instead of the truck", "swap the car for money", "what if I ask for cash and not free stuff", "turn the gear into cash"],
  askFor: ["how much cash should I ask for", "how much more money do I need to cover the tax", "what should I negotiate for", "what counter offer should I make", "is this deal enough to pay its own taxes"],
  addCash: ["what if they add 5000 dollars", "what happens if I get another 10k in cash", "suppose they raise the pay", "if they throw in an extra 2000"],
  dropGoods: ["what if I turn down the truck", "what if I say no to the free car", "should I skip the free products"],
  move: ["what if I transferred to a school in California", "how would this look if I lived in Florida", "what if I moved to New York"],
  fee: ["what if my agent takes 20 percent", "what if I had no agent", "how much does my agent cost me", "what if I negotiate the agent fee down"],
  due: ["when do I have to pay taxes", "what is my next tax date", "how much do I owe in April", "when is my tax bill due"],
  save: ["how much should I set aside for taxes", "how much of each check do I save", "how much can I safely spend", "what do I put away from every payment"],
  best: ["which deal is the best one", "which of my deals is worth the most", "which deal is hurting me"],
  why: ["why is my tax so high", "why do I owe so much", "explain my taxes", "how did you get this number", "break down my taxes"],
};

// Negotiation practice: the rep's line, replies that protect you, replies that don't.
export const ROUNDS = [
  { goal: "Get cash to cover the tax on free stuff", rep: "We're so excited! Instead of cash we'd like to give you a $42,000 truck. Sound good?",
    strong: ["I would owe tax on the truck, so I need cash too", "Can you add cash to cover the taxes on it", "The IRS counts the truck as income, I need money to pay that", "I'd rather have part of this in cash"],
    weak: ["Yes sounds great, I'll take the truck", "Wow a free truck, deal", "Okay thanks", "Whatever you think is fair"],
    win: "That's fair. We can add cash to cover the tax.", lose: "Great, we'll get the keys ready!", tip: "A free truck is taxed like pay. Try: \"I'd owe tax on that. Can you add enough cash to cover it?\"" },
  { goal: "Put an end date on using your face", rep: "We'd also like to keep using your photos after the deal is over. No end date, it's just standard.",
    strong: ["You can use my photos only until the contract ends", "Let's put an end date on it", "I can agree to one year, not forever", "Delete my photos once the deal is over", "No, you have to stop using them when we finish", "I'd need extra pay for any use after the deal ends"],
    weak: ["Sure, use them as long as you want", "Okay if it's standard", "That's fine with me", "I don't mind"],
    win: "OK. The term plus 90 days, then we take them down.", lose: "Perfect, we'll keep them on file.", tip: "\"Standard\" isn't a reason. Try: \"You can use them during the deal, plus 90 days.\"" },
  { goal: "Don't get rushed", rep: "One more thing. I need your signature tonight or the offer goes to someone else.",
    strong: ["I need a few days to have a lawyer look at it", "I won't sign tonight, I'll get back to you by Friday", "My parents and my school have to review it first", "Send it to me in writing and I'll read it", "Not tonight, let's talk later this week", "I'm not signing today"],
    weak: ["Okay I'll sign it right now", "Please don't give it away, where do I sign", "Fine, tonight works", "I'll do it, I don't want to lose this"],
    win: "Understood. Take until Friday.", lose: "Great, sending the link now!", tip: "A real offer survives a few days. Try: \"My school and family need to read it. I'll answer Friday.\"" },
  { goal: "Keep the money you earned", rep: "Last item. If you get hurt or transfer, you'd return what we've paid you.",
    strong: ["I keep the money for work I already did", "I won't agree to pay anything back", "Please remove the part about repaying", "You can stop future payments but not take back past ones", "Remove that clause", "No, that money is mine"],
    weak: ["That makes sense, I'd give it back", "Okay, I probably won't get hurt", "Sure no problem", "I agree to return it", "yes I would pay it back"],
    win: "Reasonable. You keep what you've earned.", lose: "Wonderful, that protects us.", tip: "You may have already spent it and paid tax on it. Try: \"I keep what I've earned for work I've done.\"" },
];
