// The numbers a real feed would show (likes, comments, how long ago, which
// friend liked it), made up but fixed per post id, so a post reads the same
// every time it scrolls back round. Nothing here is recorded.

import { POSTS } from "@/lib/feed";

function hash01(text: string, salt: number) {
  let h = (2166136261 ^ salt) >>> 0;
  for (const ch of text) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Everyone who posts in the feed, in order of their first post. */
export const AUTHORS = [...new Set(POSTS.map((post) => post.author))];

/** Each author's face: the picture of their first post; anyone else (a stranger's account) one of those, fixed by name. */
const FACE = new Map(AUTHORS.map((author) => [author, POSTS.find((post) => post.author === author)!.id]));
export const authorPhoto = (author: string) =>
  `/feed-photos/${FACE.get(author) ?? POSTS[Math.floor(hash01(author, 6) * POSTS.length)].id}.webp`;

export function postNumbers(post: { id: string; author: string }) {
  const likes = 40 + Math.round(Math.pow(hash01(post.id, 1), 2.2) * 8400);
  const comments = 1 + Math.round(Math.pow(hash01(post.id, 2), 1.6) * 90);
  const minutes = 6 + Math.round(Math.pow(hash01(post.id, 3), 1.4) * 60 * 23);
  const friends = AUTHORS.filter((author) => author !== post.author);
  const likedBy = hash01(post.id, 4) < 0.55 ? friends[Math.floor(hash01(post.id, 5) * friends.length)] : null;
  return { likes, comments, ago: ago(minutes), likedBy };
}

function ago(minutes: number) {
  if (minutes < 60) return `${minutes} minutes ago`;
  const hours = Math.floor(minutes / 60);
  return hours === 1 ? "1 hour ago" : `${hours} hours ago`;
}

export const count = (n: number) => n.toLocaleString("en-US");
