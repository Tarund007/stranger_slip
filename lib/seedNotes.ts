export interface StrangerNote {
  id: string;
  text: string;
  tag: string;
  createdAt: number;
}

const now = Date.now();
const min = 60_000;
const hour = 60 * min;

const RAW_SEED_NOTES: Array<{ text: string; tag: string; offsetMs: number }> = [
  {
    text: "i still keep the receipt from the diner where we decided to move to different cities.",
    tag: "2 AM Thought",
    offsetMs: 42 * min,
  },
  {
    text: "my upstairs neighbor practices cello at 1am and honestly it's the only thing keeping me sane.",
    tag: "Brooklyn",
    offsetMs: 2 * hour,
  },
  {
    text: "if you're reading this at work instead of doing your actual job, consider this your sign to get iced coffee.",
    tag: "Advice",
    offsetMs: 3 * hour,
  },
  {
    text: "i told my barber 'looks great' and then wore a hat for three weeks straight.",
    tag: "Confession",
    offsetMs: 5 * hour,
  },
  {
    text: "the best conversations i've ever had were with people whose names i never learned.",
    tag: "2 AM Thought",
    offsetMs: 6 * hour,
  },
  {
    text: "hot take: airports at 4:30am are the most honest places on earth. nobody is pretending.",
    tag: "Hot Take",
    offsetMs: 7 * hour,
  },
  {
    text: "i accidentally waved back at someone who was waving at the person behind me and i'm still thinking about it.",
    tag: "Confession",
    offsetMs: 8 * hour,
  },
  {
    text: "just finished a 6-hour drive in complete silence. no music, no podcasts. 10/10 would recommend.",
    tag: "Tokyo",
    offsetMs: 9 * hour,
  },
  {
    text: "someone left an umbrella on the train with a sticky note that said 'pass it on'. i still have it.",
    tag: "London",
    offsetMs: 11 * hour,
  },
  {
    text: "stop waiting for a Friday to feel like you're allowed to enjoy your own life.",
    tag: "Advice",
    offsetMs: 12 * hour,
  },
  {
    text: "i've been 'almost done' with this side project since October 2024.",
    tag: "Confession",
    offsetMs: 14 * hour,
  },
  {
    text: "cereal tastes objectively better after midnight. i will not be taking questions.",
    tag: "Hot Take",
    offsetMs: 15 * hour,
  },
  {
    text: "my dog thinks every time i put on shoes it's a personal betrayal.",
    tag: "Chicago",
    offsetMs: 16 * hour,
  },
  {
    text: "weirdest flex: i can parallel park a U-Haul on the first try.",
    tag: "Hot Take",
    offsetMs: 18 * hour,
  },
  {
    text: "i still remember the Wi-Fi password to an apartment i moved out of four years ago.",
    tag: "2 AM Thought",
    offsetMs: 19 * hour,
  },
  {
    text: "if you ever feel behind, remember that someone out there is currently Googling how to boil water.",
    tag: "Advice",
    offsetMs: 20 * hour,
  },
  {
    text: "the barista spelled my name 'Phteven' today. i'm keeping it.",
    tag: "Seattle",
    offsetMs: 21 * hour,
  },
  {
    text: "i deleted all my dating apps and bought a cast iron skillet instead. peace at last.",
    tag: "Confession",
    offsetMs: 22 * hour,
  },
  {
    text: "sometimes i sit in my parked car for 20 minutes just because nobody needs anything from me there.",
    tag: "2 AM Thought",
    offsetMs: 23 * hour,
  },
  {
    text: "never trust someone who doesn't look back at their car after locking it.",
    tag: "Hot Take",
    offsetMs: 25 * hour,
  },
  {
    text: "i'm 29 and i still don't know what 'business casual' actually means.",
    tag: "Confession",
    offsetMs: 26 * hour,
  },
  {
    text: "just saw two pigeons fighting over a single french fry in the rain. cinema.",
    tag: "Berlin",
    offsetMs: 27 * hour,
  },
  {
    text: "the older i get, the more i realize nobody actually knows what they're doing. we're all winging it.",
    tag: "Advice",
    offsetMs: 28 * hour,
  },
  {
    text: "i have 47 browser tabs open and 44 of them are things i'm 'definitely going to read later'.",
    tag: "Confession",
    offsetMs: 30 * hour,
  },
  {
    text: "rain on a tin roof is undefeated. no playlist comes close.",
    tag: "2 AM Thought",
    offsetMs: 31 * hour,
  },
  {
    text: "i bought a plant to feel responsible and now we're both struggling.",
    tag: "Toronto",
    offsetMs: 32 * hour,
  },
  {
    text: "hot take: voice notes longer than 45 seconds should require a calendar invite.",
    tag: "Hot Take",
    offsetMs: 33 * hour,
  },
  {
    text: "wrote a whole angry email, deleted it, and went for a walk. saved my career today.",
    tag: "Advice",
    offsetMs: 34 * hour,
  },
  {
    text: "i still check the fridge three times hoping new food magically spawned.",
    tag: "Confession",
    offsetMs: 36 * hour,
  },
  {
    text: "there's a cat on my street that only lets me pet it on Tuesdays. i respect the boundaries.",
    tag: "Paris",
    offsetMs: 37 * hour,
  },
  {
    text: "the best part of waking up early is feeling superior to everyone until 10am when you crash.",
    tag: "Hot Take",
    offsetMs: 38 * hour,
  },
  {
    text: "i've never met anyone who regretted taking the scenic route.",
    tag: "Advice",
    offsetMs: 39 * hour,
  },
  {
    text: "sometimes i rehearse arguments in the shower that will literally never happen.",
    tag: "2 AM Thought",
    offsetMs: 40 * hour,
  },
  {
    text: "my toxic trait is thinking i can fold a fitted sheet properly this time.",
    tag: "Confession",
    offsetMs: 41 * hour,
  },
  {
    text: "3am convenience store runs hit different when you're not even hungry, just restless.",
    tag: "Seoul",
    offsetMs: 42 * hour,
  },
  {
    text: "if a recipe says 'caramelize onions (5 mins)', it's lying to you. budget 40 minutes.",
    tag: "Advice",
    offsetMs: 43 * hour,
  },
  {
    text: "i put my phone on Do Not Disturb three days ago and forgot to turn it back on. best week ever.",
    tag: "Confession",
    offsetMs: 44 * hour,
  },
  {
    text: "hot take: sparkling water tastes like TV static.",
    tag: "Hot Take",
    offsetMs: 45 * hour,
  },
  {
    text: "i hope whoever finds this slip has a weirdly good day tomorrow.",
    tag: "2 AM Thought",
    offsetMs: 46 * hour,
  },
  {
    text: "just paid off my last library late fee from 2019. i am finally free.",
    tag: "Austin",
    offsetMs: 47 * hour,
  },
  {
    text: "never make a permanent decision based on a 2am mood.",
    tag: "Advice",
    offsetMs: 48 * hour,
  },
  {
    text: "i'm convinced socks disappear in the dryer as a tax for clean clothes.",
    tag: "2 AM Thought",
    offsetMs: 49 * hour,
  },
  {
    text: "told myself 'just one episode' at 11pm. it is now 3:40am and i regret nothing.",
    tag: "Confession",
    offsetMs: 50 * hour,
  },
  {
    text: "the most underrated luxury in life is a quiet Sunday morning with nowhere to be.",
    tag: "2 AM Thought",
    offsetMs: 51 * hour,
  },
  {
    text: "i still look both ways before crossing a one-way street because i don't trust anybody.",
    tag: "Hot Take",
    offsetMs: 52 * hour,
  },
  {
    text: "bought a mechanical keyboard and now my roommates know every time i'm frustrated.",
    tag: "San Francisco",
    offsetMs: 53 * hour,
  },
  {
    text: "if you're overthinking that text you sent, they probably didn't even notice.",
    tag: "Advice",
    offsetMs: 54 * hour,
  },
  {
    text: "i have a drawer full of random charging cables for devices i haven't owned since 2016.",
    tag: "Confession",
    offsetMs: 55 * hour,
  },
  {
    text: "the moon looks like a fingernail clipping tonight and i can't unsee it.",
    tag: "2 AM Thought",
    offsetMs: 56 * hour,
  },
  {
    text: "left my hometown five years ago and still give directions using buildings that got torn down.",
    tag: "Melbourne",
    offsetMs: 57 * hour,
  },
];

export const SEED_NOTES: StrangerNote[] = RAW_SEED_NOTES.map((item, idx) => ({
  id: String(4100 + idx + 1),
  text: item.text,
  tag: item.tag,
  createdAt: now - item.offsetMs,
}));
