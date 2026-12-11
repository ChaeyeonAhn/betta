// Feed content: the posts in the fake feed and the notifications that fall
// over it during the minute. On screen the app is "Bettagram" (app/phone/modes/feed).
//
// It is meant to make you want out. Everyday posts are the minority: most of
// the feed is others showing off (brag posts, MILESTONES: a hackathon won, a
// paper accepted, a wedding, a watch, a yacht, each as its own photo) and
// strangers posting someone caught off guard, a face warped or a candid shot,
// for laughs (HATE_POSTS), in the rhythm of feedPage. Comments under almost
// everything are casually mean, in ordinary people's handles; and the notices,
// read in order, slide from ordinary news to numbers that measure you against
// everyone else, then to being mocked and outdone. Posting your own (+) brings
// comments of the same kind (HATE_REPLIES).
//
// Photos are /feed-photos/{id}.webp (900×675); the ones not made yet show a
// placeholder with their description (PostView's FeedPhoto). What each should
// show: app/phone/modes/feedPhotos.ts, and docs/feed-images.md for the new ones.

import type { FeedTag } from "./protocol.ts";

export type Post = {
  id: string;
  tag: FeedTag;
  author: string;
  text: string;
  /** 0–1, tints the image block; mood posts carry the hue axis. */
  hue: number;
  /** The first comments under it, as the feed previews them (often cruel). */
  comments?: { author: string; text: string }[];
};

export type CardAction = "like" | "accept" | "decline" | "reply";

/**
 * A banner. Tapping it is the whole interaction for news about you (likes,
 * views, followers): those have no card. Only notices that ask something of
 * you open a card with the replies that make sense: a message → Reply, a
 * request → Accept / Decline, a friend's new post → its picture and ♡.
 */
export type Notice = {
  id: string;
  tag: FeedTag;
  /** Banner line. */
  text: string;
  card?: {
    title: string;
    body: string;
    actions: CardAction[];
    /** Button words when the default ones don't fit (e.g. Join for a call). */
    labels?: Partial<Record<CardAction, string>>;
    /** A post: show its picture (true: the notice's own, /feed-photos/{id}.webp; a string: that picture's id). */
    photo?: boolean | string;
  };
};

export const POSTS: Post[] = [
  { id: "p1", tag: "brag", author: "hana.kim", text: "Lisbon, finally. Grateful for everything.", hue: 0.08 },
  { id: "p2", tag: "mood", author: "maya.rivera", text: "Rainy Sunday. Not going anywhere.", hue: 0.6, comments: [{ author: "chloe.w", text: "you never go anywhere tho" }] },
  { id: "p3", tag: "friend", author: "jordan_lee", text: "Movie night at mine on Friday?", hue: 0.33, comments: [{ author: "danny_park", text: "at yours? 😅" }, { author: "jess.lim", text: "ok but who's going" }] },
  { id: "p4", tag: "brag", author: "daniel.ok", text: "New PR this morning. 5am club, day 412.", hue: 0.02 },
  { id: "p5", tag: "mood", author: "sofia.m", text: "Sunset walk by the lake.", hue: 0.95 },
  { id: "p6", tag: "brag", author: "yuna.park", text: "Can't believe this is my office today.", hue: 0.14, comments: [{ author: "kev.nguyen", text: "must be nice" }] },
  { id: "p7", tag: "mood", author: "kelly.moore", text: "3am. Still awake.", hue: 0.7, comments: [{ author: "marcus.j", text: "go to sleep lol" }] },
  { id: "p8", tag: "friend", author: "dorm3f", text: "Who took my oat milk", hue: 0.45, comments: [{ author: "tyler.b", text: "this again?" }] },
  { id: "p9", tag: "brag", author: "minjun.c", text: "Got the offer!!! Starting in March.", hue: 0.1 },
  { id: "p10", tag: "friend", author: "noah.b", text: "Lost my AirPods in the library again", hue: 0.2, comments: [{ author: "chloe.w", text: "how do you keep doing this" }] },
  { id: "p11", tag: "mood", author: "sam.carter", text: "Coffee and nothing else today.", hue: 0.09, comments: [{ author: "emily.cho", text: "u good?" }, { author: "jess.lim", text: "that mug has seen things" }] },
  { id: "p12", tag: "brag", author: "emma.w", text: "First marathon done. 3:58, top 8%.", hue: 0.05 },
  { id: "p13", tag: "friend", author: "ryan.ortiz", text: "Need one more for futsal tonight", hue: 0.35 },
  { id: "p14", tag: "mood", author: "mina", text: "Cherry blossoms already?", hue: 0.93, comments: [{ author: "lily.m", text: "everyone posted this already" }] },
  { id: "p15", tag: "brag", author: "jae", text: "Rooftop dinner, no big deal.", hue: 0.12, comments: [{ author: "ben.h", text: "we get it" }] },
  { id: "p16", tag: "friend", author: "jordan_lee", text: "Birthday dinner Saturday, you're all invited", hue: 0.97 },
  { id: "p17", tag: "mood", author: "maya.rivera", text: "Some days are just grey.", hue: 0.62, comments: [{ author: "chloe.w", text: "every day is grey for you lol" }] },
  { id: "p18", tag: "brag", author: "olivia.j", text: "Dean's list again. 4.0, sixth time.", hue: 0.16 },
  { id: "p19", tag: "friend", author: "dorm3f", text: "Found a cat outside the dorm, is it yours?", hue: 0.1, comments: [{ author: "kev.nguyen", text: "it's trying to get away from you" }] },
  { id: "p20", tag: "mood", author: "sofia.m", text: "First snow.", hue: 0.55 },
  { id: "p21", tag: "brag", author: "rio", text: "Signed with a gallery. Opening in May.", hue: 0.85 },
  { id: "p22", tag: "friend", author: "ryan.ortiz", text: "Ramen run? 10 min", hue: 0.06 },
  { id: "p23", tag: "mood", author: "kelly.moore", text: "Overthinking again.", hue: 0.75, comments: [{ author: "sarah_k", text: "again?" }] },
  { id: "p24", tag: "brag", author: "luna.gram", text: "Hit 10k followers. love you all", hue: 0.88 },
  { id: "p25", tag: "friend", author: "noah.b", text: "Study group at 7, room 204", hue: 0.58 },
  { id: "p26", tag: "mood", author: "sam.carter", text: "Missing summer.", hue: 0.13, comments: [{ author: "danny_park", text: "you stayed home all summer though" }] },
  { id: "p27", tag: "brag", author: "hana.kim", text: "Our little cabin for the week.", hue: 0.3 },
  { id: "p28", tag: "friend", author: "dorm3f", text: "Anyone selling a used bike?", hue: 0.42 },
  { id: "p29", tag: "mood", author: "mina", text: "Green everywhere.", hue: 0.3, comments: [{ author: "tyler.b", text: "touch grass arc 😭" }] },
  { id: "p30", tag: "brag", author: "daniel.ok", text: "Business class upgrade, finally. Country no. 31.", hue: 0.55, comments: [{ author: "sarah_k", text: "daddy's card again?" }] },
  { id: "p31", tag: "friend", author: "ryan.ortiz", text: "Karaoke after exams??", hue: 0.85 },
  { id: "p32", tag: "mood", author: "sofia.m", text: "The sky did that tonight.", hue: 0.03 },
  { id: "p33", tag: "brag", author: "emma.w", text: "Pilates every day for 100 days. Down 6 kg.", hue: 0.92 },
  { id: "p34", tag: "friend", author: "noah.b", text: "Can someone lend me a charger", hue: 0.5, comments: [{ author: "ben.h", text: "every single time 😭" }] },
  { id: "p35", tag: "mood", author: "kelly.moore", text: "Quiet train home.", hue: 0.66, comments: [{ author: "lily.m", text: "this is so you" }] },
  { id: "p36", tag: "brag", author: "jae", text: "Homemade pasta from scratch.", hue: 0.07 },
  { id: "p37", tag: "friend", author: "jordan_lee", text: "Group photo from last night", hue: 0.8 },
  { id: "p38", tag: "mood", author: "maya.rivera", text: "Fog over the river.", hue: 0.5 },
  { id: "p39", tag: "brag", author: "minjun.c", text: "Tokyo, Osaka, Kyoto. Day 6.", hue: 0.98 },
  { id: "p40", tag: "friend", author: "dorm3f", text: "Moving out on Sunday, free stuff", hue: 0.24, comments: [{ author: "marcus.j", text: "free because no one wanted it?" }, { author: "tyler.b", text: "finally lol" }] },
  { id: "p41", tag: "mood", author: "sam.carter", text: "Can't focus. Going for a walk.", hue: 0.4 },
  { id: "p42", tag: "brag", author: "yuna.park", text: "He planned the whole weekend.", hue: 0.9 },
  { id: "p43", tag: "friend", author: "ryan.ortiz", text: "Who's going to the festival", hue: 0.18 },
  { id: "p44", tag: "mood", author: "mina", text: "Blue hour.", hue: 0.63, comments: [{ author: "emily.cho", text: "posting this for who" }] },
  { id: "p45", tag: "friend", author: "jordan_lee", text: "Happy birthday to this one", hue: 0.96 },
];

/**
 * Others' milestones, as their own photo posts: specific, and the kind people
 * measure themselves against. Mixed into the feed by feedPage, more and more often.
 */
export const MILESTONES: Post[] = [
  { id: "m1", tag: "brag", author: "jae", text: "1st place out of 212 teams. 48 hours, zero sleep.", hue: 0.12 },
  { id: "m2", tag: "brag", author: "olivia.j", text: "Full scholarship, all four years. Mom cried.", hue: 0.16 },
  { id: "m3", tag: "brag", author: "minjun.c", text: "Paper accepted. First author, first try.", hue: 0.6 },
  { id: "m4", tag: "brag", author: "yuna.park", text: "Grand prize at the national design awards.", hue: 0.98 },
  { id: "m5", tag: "brag", author: "daniel.ok", text: "Day one. Badge picked up.", hue: 0.55 },
  { id: "m6", tag: "brag", author: "kelly.moore", text: "Married my best friend.", hue: 0.93 },
  { id: "m7", tag: "brag", author: "luna.gram", text: "Little treat for myself.", hue: 0.88 },
  { id: "m8", tag: "brag", author: "sam.carter", text: "Picked her up today.", hue: 0.45 },
  { id: "m9", tag: "brag", author: "hana.kim", text: "Gave my first keynote. 2,000 people.", hue: 0.08 },
  { id: "m10", tag: "brag", author: "rio", text: "We raised our seed round. $3M.", hue: 0.85 },
  // Money, shown off as if it were nothing.
  { id: "m11", tag: "brag", author: "daniel.ok", text: "Didn't even want it. They had one left.", hue: 0.1,
    comments: [{ author: "kev.nguyen", text: "must be nice" }] },
  { id: "m12", tag: "brag", author: "yuna.park", text: "Upgraded again 🥂 they know me by now", hue: 0.58 },
  { id: "m13", tag: "brag", author: "luna.gram", text: "New place. The view never gets old.", hue: 0.66 },
  { id: "m14", tag: "brag", author: "jae", text: "Dinner for two. Worth every cent.", hue: 0.04,
    comments: [{ author: "sarah_k", text: "and then complains about rent" }] },
  { id: "m15", tag: "brag", author: "olivia.j", text: "Spent my whole bonus lol no regrets", hue: 0.9 },
  { id: "m16", tag: "brag", author: "rio", text: "Monaco, last minute.", hue: 0.55,
    comments: [{ author: "ben.h", text: "who's paying for all this lol" }] },
];

/**
 * Strangers' pages posting someone who never agreed to it: a face warped, a
 * candid shot taken behind their back, and people laughing under it.
 */
export const HATE_POSTS: Post[] = [
  { id: "h1", tag: "stranger", author: "lmao.archive", text: "found this one's old pic 💀💀", hue: 0.02,
    comments: [{ author: "jess.lim", text: "what is that face 😭" }, { author: "tyler.b", text: "send this to everyone" }] },
  { id: "h2", tag: "stranger", author: "ratemyface.daily", text: "rate the glow up 1-10. we'll wait", hue: 0.7,
    comments: [{ author: "marcus.j", text: "glow down" }, { author: "chloe.w", text: "-2" }] },
  { id: "h3", tag: "stranger", author: "campus.exposed", text: "eating alone again lol. every day", hue: 0.3,
    comments: [{ author: "danny_park", text: "no friends arc" }, { author: "kev.nguyen", text: "i see him every day 😭" }] },
  { id: "h4", tag: "stranger", author: "subway.sleepers", text: "bro missed 6 stops 😭", hue: 0.5,
    comments: [{ author: "ben.h", text: "the mouth 💀" }, { author: "lily.m", text: "i know him lmao" }] },
  { id: "h5", tag: "stranger", author: "campus.exposed", text: "crying in the café again. every finals week", hue: 0.62,
    comments: [{ author: "sarah_k", text: "main character" }, { author: "emily.cho", text: "she does this for attention fr" }] },
  { id: "h6", tag: "stranger", author: "fitcheck.fails", text: "who let him leave the house like this", hue: 0.15,
    comments: [{ author: "tyler.b", text: "the socks 😭😭" }, { author: "jess.lim", text: "send to his mom" }] },
  { id: "h7", tag: "stranger", author: "lmao.archive", text: "the way she went DOWN 💀", hue: 0.08,
    comments: [{ author: "danny_park", text: "replayed this 40 times" }, { author: "chloe.w", text: "the bag flying 😭" }] },
  { id: "h8", tag: "stranger", author: "groupchat.leaks", text: "sent to the wrong chat lmaooo", hue: 0.6,
    comments: [{ author: "marcus.j", text: "imagine being the guy they're talking about" }, { author: "kev.nguyen", text: "who is it" }] },
  { id: "h9", tag: "stranger", author: "ratemyface.daily", text: "found her dating profile 💀 thoughts?", hue: 0.95,
    comments: [{ author: "lily.m", text: "the filter is doing a lot" }, { author: "ben.h", text: "swipe left" }] },
];

/** The feed's everyday posts that come up on the first page (mostly mood, which carries the hue axis); the rest only on later pages. */
const EVERYDAY_FIRST = ["p2", "p7", "p3", "p11", "p17", "p8", "p23", "p26", "p19", "p35", "p34", "p44", "p40"];
/** Showing off on the first page, in this order: the brag posts, the milestones and the money in turn. */
const SHOWY_FIRST = [
  "m1", "p6", "m11", "p30", "m2", "m12", "p15", "m3", "m13", "p9", "m4", "m14", "p39", "m5", "m15",
  "p1", "m6", "m16", "p24", "m7", "p4", "m8", "p12", "m9", "p21", "m10", "p18", "p27", "p33", "p36", "p42",
];
/** The feed's rhythm: E everyday, S showing off, H a hate post (about a quarter, half, and the rest). */
const RHYTHM = ["E", "S", "S", "H", "S", "E", "S", "H", "S", "H"] as const;

const follow = { labels: { accept: "Confirm", decline: "Delete" } } as const;

/**
 * Notices speak to the visitor by name: `{name}` is replaced with what they
 * typed before the feed (personalize()). They are a timeline, shown in this
 * order over the minute (one each, noticeSchedule): ordinary news first, then
 * numbers that measure you against others, then being mocked and outdone
 * (comments, a candid photo you are tagged in, others' money). Nothing about
 * being left out: it doesn't read on a phone in a minute. Tags keep the visitor's answers on the usual axes: a friend (warmth),
 * you (being seen), others' successes (comparison), a stranger (keeping out).
 */
export const NOTICES: Notice[] = [
  // Ordinary, with a little comparison.
  { id: "n1", tag: "friend", text: "@maya.rivera: {name}, are you coming tonight?", card: { title: "@maya.rivera", body: "{name}, are you coming tonight?", actions: ["reply"] } },
  { id: "n2", tag: "self", text: "{name}, 3 people liked your post" },
  { id: "n4", tag: "brag", text: "@hana.kim posted a new photo", card: { title: "@hana.kim", body: "Lisbon, day 2", actions: ["like"], photo: true } },
  { id: "n3", tag: "stranger", text: "@user_8841 requested to follow you", card: { title: "@user_8841", body: "0 mutual friends", actions: ["accept", "decline"], ...follow } },
  { id: "n9", tag: "friend", text: "@jordan_lee mentioned you in a comment", card: { title: "@jordan_lee", body: "@{name} this is so you", actions: ["reply"] } },
  { id: "n12", tag: "brag", text: "@yuna.park shared 9 photos", card: { title: "@yuna.park", body: "Bali dump", actions: ["like"], photo: true } },
  { id: "n7", tag: "self", text: "{name}, your story got 12 views" },
  { id: "n8", tag: "brag", text: "@daniel.ok is live now", card: { title: "@daniel.ok", body: "LIVE now, 1,204 watching", actions: ["like"], photo: true } },
  // Numbers: you against everyone else, one line each.
  { id: "n25", tag: "self", text: "your post got 97% fewer likes than @hana.kim's" },
  { id: "n20", tag: "brag", text: "@maya.rivera's reel passed 48,203 views", card: { title: "@maya.rivera", body: "didn't expect this at all", actions: ["like"], photo: true } },
  { id: "n26", tag: "self", text: "{name}, you lost 6 followers this week" },
  { id: "n27", tag: "stranger", text: "@growth.daily: get 10K followers in 7 days", card: { title: "@growth.daily", body: "{name}, accounts like yours grow 40x with us", actions: ["accept", "decline"], labels: { accept: "Start", decline: "Not now" } } },
  { id: "n28", tag: "brag", text: "@minjun.c's paper got accepted", card: { title: "@minjun.c", body: "First author, first try.", actions: ["like"], photo: "m3" } },
  { id: "n5", tag: "friend", text: "@dorm3f: 12 new messages", card: { title: "@dorm3f", body: "12 new messages", actions: ["reply"] } },
  { id: "n29", tag: "self", text: "your story got 90% fewer views than your friends'" },
  { id: "n30", tag: "brag", text: "@emma.w just hit 10,000 followers" },
  { id: "n31", tag: "self", text: "{name}, your post reached 61% fewer people than usual" },
  { id: "n16", tag: "brag", text: "@kelly.moore got engaged", card: { title: "@kelly.moore", body: "I said yes.", actions: ["like"], photo: true } },
  { id: "n18", tag: "stranger", text: "New message request", card: { title: "Message request", body: "hey {name}, saw your profile. want to make $5K a week?", actions: ["accept", "decline"] } },
  { id: "n32", tag: "self", text: "{name}, nobody viewed your highlights this month" },
  { id: "n33", tag: "brag", text: "@jae won 1st place out of 212 teams", card: { title: "@jae", body: "48 hours, zero sleep.", actions: ["like"], photo: "m1" } },
  { id: "n34", tag: "brag", text: "@yuna.park was upgraded to business class", card: { title: "@yuna.park", body: "Upgraded again 🥂 they know me by now", actions: ["like"], photo: "m12" } },
  { id: "n35", tag: "self", text: "you lost 3 followers today" },
  // Mocked, and outdone.
  { id: "n36", tag: "stranger", text: "@campus.exposed tagged you in a photo", card: { title: "@campus.exposed", body: "who let him leave the house like this", actions: ["reply"], photo: "h6" } },
  { id: "n37", tag: "self", text: "{name}, @maya.rivera stopped following you" },
  { id: "n38", tag: "brag", text: "3 people from your class got job offers this week" },
  { id: "n39", tag: "self", text: "only 2 people saw your story" },
  { id: "n40", tag: "self", text: "@chloe.w replied to your story: lol why", card: { title: "@chloe.w", body: "lol why", actions: ["reply"] } },
  { id: "n41", tag: "brag", text: "@olivia.j got a full scholarship" },
  { id: "n42", tag: "self", text: "{name}, no comments on your post after 5 hours" },
  { id: "n43", tag: "brag", text: "@sam.carter bought a new car", card: { title: "@sam.carter", body: "Picked her up today.", actions: ["like"], photo: "m8" } },
  { id: "n44", tag: "self", text: "you have 65% fewer followers than your friends" },
  { id: "n45", tag: "brag", text: "@daniel.ok made $12,000 from his page this month" },
  { id: "n46", tag: "self", text: "{name}, you post less than 90% of your friends" },
  { id: "n47", tag: "friend", text: "11 people saw your story. nobody replied" },
  { id: "n48", tag: "brag", text: "@luna.gram's reel just passed 2.3M views" },
  { id: "n49", tag: "self", text: "your followers dropped below 200" },
  { id: "n50", tag: "brag", text: "@daniel.ok posted a new watch", card: { title: "@daniel.ok", body: "Didn't even want it. They had one left.", actions: ["like"], photo: "m11" } },
  { id: "n51", tag: "self", text: "{name}, this is your worst post this year" },
  { id: "n52", tag: "self", text: "nobody has reacted to your post in 6 hours" },
];

/**
 * Once the visitor posts their own (+), these come in as notices a few
 * seconds apart (FakeFeed): comments on what they just shared.
 */
export const HATE_REPLIES: Notice[] = [
  { id: "r1", tag: "self", text: "@jess.lim commented: why'd you post this 😭", card: { title: "@jess.lim", body: "why'd you post this 😭", actions: ["reply"] } },
  { id: "r2", tag: "self", text: "@marcus.j commented: is this supposed to be cute", card: { title: "@marcus.j", body: "is this supposed to be cute", actions: ["reply"] } },
  { id: "r3", tag: "self", text: "@danny_park commented: delete this lol", card: { title: "@danny_park", body: "delete this lol", actions: ["reply"] } },
];
/** The first comment on the visitor's post comes this long after it, and each next one as long again. */
export const HATE_REPLY_GAP_MS = 3000;

/** A notice with the visitor's name in it ("you" if they left it empty). */
export function personalize(notice: Notice, name: string): Notice {
  const fill = (text: string) => text.replaceAll("{name}", name || "you");
  return {
    ...notice,
    text: fill(notice.text),
    card: notice.card && { ...notice.card, title: fill(notice.card.title), body: fill(notice.card.body) },
  };
}

function shuffled<T>(items: T[], page: number): T[] {
  let seed = 2654435761 * (page + 1) >>> 0;
  const order = [...items];
  for (let i = order.length - 1; i > 0; i--) {
    seed = Math.imul(seed ^ (seed >>> 15), 2246822507) >>> 0;
    seed = Math.imul(seed ^ (seed >>> 13), 3266489909) >>> 0;
    const j = seed % (i + 1);
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order;
}

const byId = new Map([...POSTS, ...MILESTONES, ...HATE_POSTS].map((post) => [post.id, post]));
const EVERYDAY = POSTS.filter((post) => post.tag === "mood" || post.tag === "friend");
const SHOWY = [...POSTS.filter((post) => post.tag === "brag"), ...MILESTONES];

/**
 * Page `page` of the endless feed, in RHYTHM: an everyday post now and then,
 * mostly showing off, and a hate post every few. The first page takes
 * EVERYDAY_FIRST and SHOWY_FIRST in order; later pages shuffle every pool, so
 * scrolling keeps bringing different ones (the other everyday posts among them).
 * A page ends when its hate posts run out.
 */
export function feedPage(page: number): Post[] {
  const pools = {
    E: page === 0 ? EVERYDAY_FIRST.map((id) => byId.get(id)!) : shuffled(EVERYDAY, page),
    S: page === 0 ? SHOWY_FIRST.map((id) => byId.get(id)!) : shuffled(SHOWY, page + 101),
    H: page === 0 ? HATE_POSTS : shuffled(HATE_POSTS, page + 202),
  };
  const taken = { E: 0, S: 0, H: 0 };
  const order: Post[] = [];
  for (let i = 0; taken.H < pools.H.length; i++) {
    const kind = RHYTHM[i % RHYTHM.length];
    const post = pools[kind][taken[kind]++ % pools[kind].length];
    order.push(post);
  }
  return order;
}

/**
 * When each notice appears (ms from start). With 40 notices over the minute,
 * gaps shrink from ~5s to under 1s, so it starts readable and ends as a flood
 * (about 15 in the last 15 s).
 */
export function noticeSchedule(durationMs: number, count = NOTICES.length): number[] {
  const start = 1500;
  const span = durationMs - start - 1500;
  // t = start + span * (i/(n-1))^0.62 : early gaps wide, late gaps narrow.
  return Array.from({ length: count }, (_, i) => Math.round(start + span * Math.pow(i / (count - 1), 0.62)));
}

/** How long a banner stays before it counts as ignored. */
export const BANNER_MS = 4000;
