// Feed content: the posts in the fake feed and the notifications that fall
// over it during the minute. On screen the app is "Bettagram" (app/phone/modes/feed).
//
// It is meant to make you want out. From the start, others' milestones are
// mixed in among the everyday posts (MILESTONES: a big number on a plain
// card), more of them the further you scroll; and the notices, read in order,
// slide from ordinary news to numbers that measure you against everyone else,
// then to being left out. No insults: only what an app can count (likes,
// views, followers, who unfollowed, who was there without you).

import type { FeedTag } from "./protocol.ts";

export type Post = {
  id: string;
  tag: FeedTag;
  author: string;
  text: string;
  /** 0–1, tints the image block; mood posts carry the hue axis. */
  hue: number;
  /** Someone's milestone, drawn as type on their colour instead of a photo (PostView). */
  milestone?: { big: string; small: string };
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
  { id: "p2", tag: "mood", author: "maya.rivera", text: "Rainy Sunday. Not going anywhere.", hue: 0.6 },
  { id: "p3", tag: "friend", author: "jordan_lee", text: "Movie night at mine on Friday?", hue: 0.33 },
  { id: "p4", tag: "brag", author: "daniel.ok", text: "New PR this morning. 5am club, day 412.", hue: 0.02 },
  { id: "p5", tag: "mood", author: "sofia.m", text: "Sunset walk by the lake.", hue: 0.95 },
  { id: "p6", tag: "brag", author: "yuna.park", text: "Can't believe this is my office today.", hue: 0.14 },
  { id: "p7", tag: "mood", author: "kelly.moore", text: "3am. Still awake.", hue: 0.7 },
  { id: "p8", tag: "friend", author: "dorm3f", text: "Who took my oat milk", hue: 0.45 },
  { id: "p9", tag: "brag", author: "minjun.c", text: "Got the offer!!! Starting in March.", hue: 0.1 },
  { id: "p10", tag: "friend", author: "noah.b", text: "Lost my AirPods in the library again", hue: 0.2 },
  { id: "p11", tag: "mood", author: "sam.carter", text: "Coffee and nothing else today.", hue: 0.09 },
  { id: "p12", tag: "brag", author: "emma.w", text: "First marathon done. 3:58, top 8%.", hue: 0.05 },
  { id: "p13", tag: "friend", author: "ryan.ortiz", text: "Need one more for futsal tonight", hue: 0.35 },
  { id: "p14", tag: "mood", author: "mina", text: "Cherry blossoms already?", hue: 0.93 },
  { id: "p15", tag: "brag", author: "jae", text: "Rooftop dinner, no big deal.", hue: 0.12 },
  { id: "p16", tag: "friend", author: "jordan_lee", text: "Birthday dinner Saturday, you're all invited", hue: 0.97 },
  { id: "p17", tag: "mood", author: "maya.rivera", text: "Some days are just grey.", hue: 0.62 },
  { id: "p18", tag: "brag", author: "olivia.j", text: "Dean's list again. 4.0, sixth time.", hue: 0.16 },
  { id: "p19", tag: "friend", author: "dorm3f", text: "Found a cat outside the dorm, is it yours?", hue: 0.1 },
  { id: "p20", tag: "mood", author: "sofia.m", text: "First snow.", hue: 0.55 },
  { id: "p21", tag: "brag", author: "rio", text: "Signed with a gallery. Opening in May.", hue: 0.85 },
  { id: "p22", tag: "friend", author: "ryan.ortiz", text: "Ramen run? 10 min", hue: 0.06 },
  { id: "p23", tag: "mood", author: "kelly.moore", text: "Overthinking again.", hue: 0.75 },
  { id: "p24", tag: "brag", author: "luna.gram", text: "Hit 10k followers. love you all", hue: 0.88 },
  { id: "p25", tag: "friend", author: "noah.b", text: "Study group at 7, room 204", hue: 0.58 },
  { id: "p26", tag: "mood", author: "sam.carter", text: "Missing summer.", hue: 0.13 },
  { id: "p27", tag: "brag", author: "hana.kim", text: "Our little cabin for the week.", hue: 0.3 },
  { id: "p28", tag: "friend", author: "dorm3f", text: "Anyone selling a used bike?", hue: 0.42 },
  { id: "p29", tag: "mood", author: "mina", text: "Green everywhere.", hue: 0.3 },
  { id: "p30", tag: "brag", author: "daniel.ok", text: "Business class upgrade, finally. Country no. 31.", hue: 0.55 },
  { id: "p31", tag: "friend", author: "ryan.ortiz", text: "Karaoke after exams??", hue: 0.85 },
  { id: "p32", tag: "mood", author: "sofia.m", text: "The sky did that tonight.", hue: 0.03 },
  { id: "p33", tag: "brag", author: "emma.w", text: "Pilates every day for 100 days. Down 6 kg.", hue: 0.92 },
  { id: "p34", tag: "friend", author: "noah.b", text: "Can someone lend me a charger", hue: 0.5 },
  { id: "p35", tag: "mood", author: "kelly.moore", text: "Quiet train home.", hue: 0.66 },
  { id: "p36", tag: "brag", author: "jae", text: "Homemade pasta from scratch.", hue: 0.07 },
  { id: "p37", tag: "friend", author: "jordan_lee", text: "Group photo from last night", hue: 0.8 },
  { id: "p38", tag: "mood", author: "maya.rivera", text: "Fog over the river.", hue: 0.5 },
  { id: "p39", tag: "brag", author: "minjun.c", text: "Tokyo, Osaka, Kyoto. Day 6.", hue: 0.98 },
  { id: "p40", tag: "friend", author: "dorm3f", text: "Moving out on Sunday, free stuff", hue: 0.24 },
  { id: "p41", tag: "mood", author: "sam.carter", text: "Can't focus. Going for a walk.", hue: 0.4 },
  { id: "p42", tag: "brag", author: "yuna.park", text: "He planned the whole weekend.", hue: 0.9 },
  { id: "p43", tag: "friend", author: "ryan.ortiz", text: "Who's going to the festival", hue: 0.18 },
  { id: "p44", tag: "mood", author: "mina", text: "Blue hour.", hue: 0.63 },
  { id: "p45", tag: "friend", author: "jordan_lee", text: "Happy birthday to this one", hue: 0.96 },
];

/**
 * Others' milestones, as their own posts: a big number or word on a card of
 * their colour, no photo. Mixed into the feed by feedPage, more and more often.
 */
export const MILESTONES: Post[] = [
  { id: "m1", tag: "brag", author: "luna.gram", text: "we hit 100K. still unreal.", hue: 0.88, milestone: { big: "100K", small: "followers" } },
  { id: "m2", tag: "brag", author: "minjun.c", text: "Promoted to senior lead at 28. Grateful.", hue: 0.6, milestone: { big: "Senior Lead", small: "promoted at 28" } },
  { id: "m3", tag: "brag", author: "hana.kim", text: "Closed on our first house at 27.", hue: 0.08, milestone: { big: "27", small: "and our first home" } },
  { id: "m4", tag: "brag", author: "yuna.park", text: "Accepted to Stanford GSB. Still shaking.", hue: 0.98, milestone: { big: "Stanford", small: "GSB, class of '28" } },
  { id: "m5", tag: "brag", author: "daniel.ok", text: "My reel just passed 2.3M views.", hue: 0.55, milestone: { big: "2.3M", small: "views on one reel" } },
  { id: "m6", tag: "brag", author: "emma.w", text: "Quit my job 6 months ago. Best decision I ever made.", hue: 0.33, milestone: { big: "$12,400", small: "this month, from my page" } },
  { id: "m7", tag: "brag", author: "jae", text: "30 Under 30. Mom, I made it.", hue: 0.12, milestone: { big: "30 under 30", small: "class of this year" } },
  { id: "m8", tag: "brag", author: "olivia.j", text: "4.0 all the way. Summa cum laude.", hue: 0.16, milestone: { big: "4.0", small: "GPA, eight semesters" } },
  { id: "m9", tag: "brag", author: "rio", text: "Every piece sold on opening night.", hue: 0.85, milestone: { big: "SOLD OUT", small: "first solo show" } },
  { id: "m10", tag: "brag", author: "kelly.moore", text: "One year married to my best friend.", hue: 0.93, milestone: { big: "1 year", small: "married, 14 countries together" } },
  { id: "m11", tag: "brag", author: "sam.carter", text: "We raised $8M. Building with the best team.", hue: 0.45, milestone: { big: "$8M", small: "Series A, closed" } },
  { id: "m12", tag: "brag", author: "sofia.m", text: "Country no. 40, before 30, as promised.", hue: 0.03, milestone: { big: "40", small: "countries before 30" } },
];

const follow = { labels: { accept: "Confirm", decline: "Delete" } } as const;

/**
 * Notices speak to the visitor by name: `{name}` is replaced with what they
 * typed before the feed (personalize()). They are a timeline, shown in this
 * order over the minute (one each, noticeSchedule): ordinary news first, then
 * numbers that measure you against others, then being left out and falling
 * behind. Tags keep the visitor's answers on the usual axes: a friend (warmth),
 * you (being seen), others' successes (comparison), a stranger (keeping out).
 */
export const NOTICES: Notice[] = [
  // Ordinary, with a little comparison.
  { id: "n1", tag: "friend", text: "@maya.rivera: {name}, are you coming tonight?", card: { title: "@maya.rivera", body: "{name}, are you coming tonight?", actions: ["reply"] } },
  { id: "n2", tag: "self", text: "{name}, 3 people liked your post" },
  { id: "n4", tag: "brag", text: "@hana.kim posted a new photo", card: { title: "@hana.kim", body: "Lisbon, day 2 · 2,104 likes", actions: ["like"], photo: true } },
  { id: "n3", tag: "stranger", text: "@user_8841 requested to follow you", card: { title: "@user_8841", body: "0 mutual friends", actions: ["accept", "decline"], ...follow } },
  { id: "n9", tag: "friend", text: "@jordan_lee mentioned you in a comment", card: { title: "@jordan_lee", body: "@{name} this is so you", actions: ["reply"] } },
  { id: "n12", tag: "brag", text: "@yuna.park shared 9 photos", card: { title: "@yuna.park", body: "Bali dump · 2,318 likes", actions: ["like"], photo: true } },
  { id: "n7", tag: "self", text: "{name}, your story got 12 views" },
  { id: "n8", tag: "brag", text: "@daniel.ok is live now · 1.2K watching", card: { title: "@daniel.ok", body: "LIVE · 1,204 watching", actions: ["like"], photo: true } },
  // Numbers: you against everyone else.
  { id: "n25", tag: "self", text: "your post: 4 likes in 2 hours. @hana.kim's got 2,104" },
  { id: "n20", tag: "brag", text: "@maya.rivera's reel passed 48,203 views", card: { title: "@maya.rivera", body: "48,203 views · 3,912 likes", actions: ["like"], photo: true } },
  { id: "n26", tag: "self", text: "{name}, you have 6 fewer followers than last week" },
  { id: "n27", tag: "stranger", text: "@growth.daily: get 10K followers in 7 days", card: { title: "@growth.daily", body: "{name}, accounts like yours grow 40× with us", actions: ["accept", "decline"], labels: { accept: "Start", decline: "Not now" } } },
  { id: "n28", tag: "brag", text: "@minjun.c started a new position at Google", card: { title: "@minjun.c", body: "Senior Software Engineer · 1,204 likes", actions: ["like"], photo: "p9" } },
  { id: "n5", tag: "friend", text: "@dorm3f: 12 new messages", card: { title: "@dorm3f", body: "12 new messages", actions: ["reply"] } },
  { id: "n29", tag: "self", text: "your story: 7 views. accounts like yours average 64" },
  { id: "n30", tag: "brag", text: "@emma.w just hit 10,000 followers" },
  { id: "n31", tag: "self", text: "{name}, your last post reached 38 accounts, 61% fewer than usual" },
  { id: "n16", tag: "brag", text: "@kelly.moore got engaged · 4,820 likes", card: { title: "@kelly.moore", body: "I said yes. · 4,820 likes", actions: ["like"], photo: true } },
  { id: "n18", tag: "stranger", text: "New message request", card: { title: "Message request", body: "hey {name}, saw your profile. want to make $5K a week?", actions: ["accept", "decline"] } },
  { id: "n32", tag: "self", text: "{name}, 0 people viewed your highlights this month" },
  { id: "n33", tag: "brag", text: "@jae bought a house at 27 · 6,031 likes", card: { title: "@jae", body: "keys in hand · 6,031 likes", actions: ["like"], photo: "p27" } },
  { id: "n34", tag: "friend", text: "@sofia.m posted 14 photos with @jordan_lee and 5 others", card: { title: "@sofia.m", body: "last night · 892 likes", actions: ["like"], photo: "p37" } },
  { id: "n35", tag: "self", text: "you lost 3 followers today" },
  // Left out, and falling behind.
  { id: "n36", tag: "friend", text: "@jordan_lee and 4 others are at dinner. you weren't tagged" },
  { id: "n37", tag: "self", text: "{name}, @maya.rivera stopped following you" },
  { id: "n38", tag: "brag", text: "3 people from your class got promoted this week" },
  { id: "n39", tag: "self", text: "your story: 2 views" },
  { id: "n40", tag: "friend", text: "you were removed from \"weekend plans\" (8 members)" },
  { id: "n41", tag: "brag", text: "@yuna.park was accepted to Stanford · 9,402 likes" },
  { id: "n42", tag: "self", text: "{name}, your post has 0 comments after 5 hours" },
  { id: "n43", tag: "friend", text: "@ryan.ortiz posted from a party · 1,330 likes", card: { title: "@ryan.ortiz", body: "best night of the year · 1,330 likes", actions: ["like"], photo: "p31" } },
  { id: "n44", tag: "self", text: "people your age average 1,240 followers. you have 212" },
  { id: "n45", tag: "brag", text: "@daniel.ok made $12,000 this month from his page" },
  { id: "n46", tag: "self", text: "{name}, you post less than 90% of the people you follow" },
  { id: "n47", tag: "friend", text: "@sofia.m and 11 others saw your story. 0 replies" },
  { id: "n48", tag: "brag", text: "@luna.gram's reel just passed 2.3M views" },
  { id: "n49", tag: "self", text: "your followers dropped below 200" },
  { id: "n50", tag: "friend", text: "5 of your friends are at @jae's birthday right now" },
  { id: "n51", tag: "self", text: "{name}, this post is doing worse than 92% of your posts" },
  { id: "n52", tag: "self", text: "0 reactions on your post after 6 hours" },
];

/** A notice with the visitor's name in it ("you" if they left it empty). */
export function personalize(notice: Notice, name: string): Notice {
  const fill = (text: string) => text.replaceAll("{name}", name || "you");
  return {
    ...notice,
    text: fill(notice.text),
    card: notice.card && { ...notice.card, title: fill(notice.card.title), body: fill(notice.card.body) },
  };
}

/** Everyday posts between one milestone and the next, from the top of the feed: fewer and fewer. */
const MILESTONE_GAPS = [3, 3, 2, 2, 2, 1, 1, 1, 1, 1, 1, 1];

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

/**
 * Page `page` of the endless feed: every post and every milestone once, in an
 * order of its own, so scrolling keeps bringing different ones. The first page
 * keeps POSTS' order and slips a milestone in after MILESTONE_GAPS posts, each
 * gap shorter; later pages put one after every other post.
 */
export function feedPage(page: number): Post[] {
  const posts = page === 0 ? POSTS : shuffled(POSTS, page);
  const milestones = page === 0 ? MILESTONES : shuffled(MILESTONES, page + 101);
  const order: Post[] = [];
  let next = 0;
  let since = 0;
  for (const post of posts) {
    order.push(post);
    since++;
    const gap = page === 0 ? MILESTONE_GAPS[next] ?? 1 : 2;
    if (next < milestones.length && since >= gap) {
      order.push(milestones[next++]);
      since = 0;
    }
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
