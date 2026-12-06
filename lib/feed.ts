// Feed content: the posts in the fake feed and the notifications that fall
// over it during the minute. On screen the app is "Bettagram" (app/phone/modes/feed).
// Copy is placeholder and up for review (docs/plan.md §7).

import type { FeedTag } from "./protocol.ts";

export type Post = {
  id: string;
  tag: FeedTag;
  author: string;
  text: string;
  /** 0–1, tints the image block; mood posts carry the hue axis. */
  hue: number;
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
    /** A post: show its picture frame. */
    photo?: boolean;
  };
};

export const POSTS: Post[] = [
  { id: "p1", tag: "brag", author: "hana.kim", text: "Lisbon, finally. Grateful for everything.", hue: 0.08 },
  { id: "p2", tag: "mood", author: "maya.rivera", text: "Rainy Sunday. Not going anywhere.", hue: 0.6 },
  { id: "p3", tag: "friend", author: "jordan_lee", text: "Movie night at mine on Friday?", hue: 0.33 },
  { id: "p4", tag: "brag", author: "daniel.ok", text: "New PR this morning. 5am club.", hue: 0.02 },
  { id: "p5", tag: "mood", author: "sofia.m", text: "Sunset walk by the lake.", hue: 0.95 },
  { id: "p6", tag: "brag", author: "yuna.park", text: "Can't believe this is my office today.", hue: 0.14 },
  { id: "p7", tag: "mood", author: "kelly.moore", text: "3am. Still awake.", hue: 0.7 },
  { id: "p8", tag: "friend", author: "dorm3f", text: "Who took my oat milk", hue: 0.45 },
  { id: "p9", tag: "brag", author: "minjun.c", text: "Got the offer!!! Starting in March.", hue: 0.1 },
  { id: "p10", tag: "friend", author: "noah.b", text: "Lost my AirPods in the library again", hue: 0.2 },
  { id: "p11", tag: "mood", author: "sam.carter", text: "Coffee and nothing else today.", hue: 0.09 },
  { id: "p12", tag: "brag", author: "emma.w", text: "First marathon done. 3:58.", hue: 0.05 },
  { id: "p13", tag: "friend", author: "ryan.ortiz", text: "Need one more for futsal tonight", hue: 0.35 },
  { id: "p14", tag: "mood", author: "mina", text: "Cherry blossoms already?", hue: 0.93 },
  { id: "p15", tag: "brag", author: "jae", text: "Rooftop dinner, no big deal.", hue: 0.12 },
  { id: "p16", tag: "friend", author: "jordan_lee", text: "Birthday dinner Saturday, you're all invited", hue: 0.97 },
  { id: "p17", tag: "mood", author: "maya.rivera", text: "Some days are just grey.", hue: 0.62 },
  { id: "p18", tag: "brag", author: "olivia.j", text: "Dean's list again.", hue: 0.16 },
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
  { id: "p30", tag: "brag", author: "daniel.ok", text: "Business class upgrade, finally.", hue: 0.55 },
  { id: "p31", tag: "friend", author: "ryan.ortiz", text: "Karaoke after exams??", hue: 0.85 },
  { id: "p32", tag: "mood", author: "sofia.m", text: "The sky did that tonight.", hue: 0.03 },
  { id: "p33", tag: "brag", author: "emma.w", text: "Pilates every day for 100 days.", hue: 0.92 },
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

const follow = { labels: { accept: "Confirm", decline: "Delete" } } as const;

/**
 * Notices speak to the visitor by name: `{name}` is replaced with what they
 * typed before the feed (personalize()).
 */
export const NOTICES: Notice[] = [
  { id: "n1", tag: "friend", text: "@maya.rivera: {name}, are you coming tonight?", card: { title: "@maya.rivera", body: "{name}, are you coming tonight?", actions: ["reply"] } },
  { id: "n2", tag: "self", text: "{name}, 3 people liked your post" },
  { id: "n3", tag: "stranger", text: "@user_8841 requested to follow you", card: { title: "@user_8841", body: "0 mutual friends", actions: ["accept", "decline"], ...follow } },
  { id: "n4", tag: "brag", text: "@hana.kim posted a new photo", card: { title: "@hana.kim", body: "Lisbon, day 2.", actions: ["like"], photo: true } },
  { id: "n5", tag: "friend", text: "@dorm3f: 12 new messages", card: { title: "@dorm3f", body: "12 new messages", actions: ["reply"] } },
  { id: "n6", tag: "stranger", text: "@unknown.fish wants to send you a message", card: { title: "@unknown.fish", body: "hi {name} :)", actions: ["accept", "decline"] } },
  { id: "n7", tag: "self", text: "{name}, your story got 41 views" },
  { id: "n8", tag: "brag", text: "@daniel.ok is live now", card: { title: "@daniel.ok", body: "LIVE · 1.2k watching", actions: ["like"], photo: true } },
  { id: "n9", tag: "friend", text: "@jordan_lee mentioned you in a comment", card: { title: "@jordan_lee", body: "@{name} this is so you", actions: ["reply"] } },
  { id: "n10", tag: "stranger", text: "Someone you don't follow tagged you", card: { title: "@a.k.l tagged you", body: "Show it on your profile, {name}?", actions: ["accept", "decline"], labels: { accept: "Approve", decline: "Remove" } } },
  { id: "n11", tag: "self", text: "{name}, you have 2 new followers" },
  { id: "n12", tag: "brag", text: "@yuna.park shared 9 photos", card: { title: "@yuna.park", body: "Bali dump", actions: ["like"], photo: true } },
  { id: "n13", tag: "friend", text: "@sofia.m: {name} call me when you can", card: { title: "@sofia.m", body: "{name} call me when you can", actions: ["reply"] } },
  { id: "n14", tag: "stranger", text: "@x_ray_ requested to follow you", card: { title: "@x_ray_", body: "0 mutual friends", actions: ["accept", "decline"], ...follow } },
  { id: "n15", tag: "self", text: "{name}, your post is doing better than 80% of your posts" },
  { id: "n16", tag: "brag", text: "@kelly.moore got engaged", card: { title: "@kelly.moore", body: "I said yes.", actions: ["like"], photo: true } },
  { id: "n17", tag: "friend", text: "Group call started in @dorm3f", card: { title: "@dorm3f", body: "Group call · 4 in", actions: ["reply"], labels: { reply: "Join" } } },
  { id: "n18", tag: "stranger", text: "New message request", card: { title: "Message request", body: "hey {name}", actions: ["accept", "decline"] } },
  { id: "n19", tag: "self", text: "Someone saved your post, {name}" },
  { id: "n20", tag: "brag", text: "@maya.rivera posted for the first time in a while", card: { title: "@maya.rivera", body: "back.", actions: ["like"], photo: true } },
  { id: "n21", tag: "friend", text: "@hana.kim: miss you {name}", card: { title: "@hana.kim", body: "miss you {name}", actions: ["reply"] } },
  { id: "n22", tag: "stranger", text: "@a.k.l requested to follow you", card: { title: "@a.k.l", body: "1 mutual friend", actions: ["accept", "decline"], ...follow } },
  { id: "n23", tag: "self", text: "{name}, your story ends in 1 hour" },
  { id: "n24", tag: "brag", text: "@daniel.ok and 4 others posted" },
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

/** Page `page` of the endless feed: every post once, in an order of its own, so scrolling keeps bringing different ones. */
export function feedPage(page: number): Post[] {
  if (page === 0) return POSTS;
  let seed = 2654435761 * (page + 1) >>> 0;
  const order = [...POSTS];
  for (let i = order.length - 1; i > 0; i--) {
    seed = Math.imul(seed ^ (seed >>> 15), 2246822507) >>> 0;
    seed = Math.imul(seed ^ (seed >>> 13), 3266489909) >>> 0;
    const j = seed % (i + 1);
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order;
}

/**
 * When each notice appears (ms from start). With 30 notices over 45s, gaps
 * shrink from ~4s to ~1s, so it starts readable and ends as a flood.
 */
export function noticeSchedule(durationMs: number, count = NOTICES.length): number[] {
  const start = 1500;
  const span = durationMs - start - 1500;
  // t = start + span * (i/(n-1))^0.7 : early gaps wide, late gaps narrow.
  return Array.from({ length: count }, (_, i) => Math.round(start + span * Math.pow(i / (count - 1), 0.7)));
}

/** How long a banner stays before it counts as ignored. */
export const BANNER_MS = 4000;
