"use client";

// One post, as a photo app shows it (dark mode): the author's face, name and
// "…"; the picture edge to edge (double-tap: like, with a heart that pops);
// like, comment, share, and save on the right; the likes, the caption, "View
// all N comments", the visitor's own comment or a box to write one, and how
// long ago. Under the caption, the first comments (often cruel: lib/feed.ts).
// What counts (FakeFeed's `log`): like, the comment (a reply), the
// share, and how long the post was looked at (dwell) and that it came into
// view (scroll). Save and the rest are only shown.

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import type { POSTS } from "@/lib/feed";
import type { FeedEvent } from "@/lib/protocol";
import { feedPhotoDescriptions } from "../feedPhotos";
import { count, postNumbers } from "./fakeCounts";
import { BookmarkIcon, CommentIcon, HeartIcon, MoreIcon, SendIcon } from "./icons";
import { AuthorAvatar, OwnAvatar } from "./InstaChrome";
import styles from "./Insta.module.css";

export type FeedPost = (typeof POSTS)[number] & { key: string };
export type Log = (event: Omit<FeedEvent, "t" | "id">, id?: string, at?: number) => boolean;

const MIN_DWELL_MS = 300;
const DWELL_SLICE_MS = 1500;
/** Two taps on the picture this close together (ms, px) are a double-tap. */
const DOUBLE_TAP_MS = 320;
const DOUBLE_TAP_PX = 30;

/**
 * A post's picture. One not made yet (docs/feed-images.md) shows as a grey
 * block with its id and what it will show, so the feed reads before the art is in.
 */
export function FeedPhoto({ id, className, eager = false }: { id: string; className: string; eager?: boolean }) {
  const [missing, setMissing] = useState(false);
  if (missing) {
    return (
      <div className={`${className} ${styles.placeholder}`} role="img" aria-label={feedPhotoDescriptions[id]}>
        <b>{id}</b>
        <span>{feedPhotoDescriptions[id]}</span>
      </div>
    );
  }
  return (
    <Image
      onError={() => setMissing(true)}
      className={className}
      src={`/feed-photos/${id}.webp`}
      alt={feedPhotoDescriptions[id]}
      width={900}
      height={675}
      loading={eager ? "eager" : "lazy"}
      unoptimized
    />
  );
}

export function PostView({ post, liked, onLike, shared, onShare, comment, onComment, onTap, name, deadline, feedEnd, serverTime, log }: {
  post: FeedPost;
  liked: boolean;
  onLike: () => void;
  shared: boolean;
  onShare: () => void;
  /** The visitor's own comment on it, once posted. */
  comment?: string;
  onComment: (text: string) => void;
  /** Anything that is only shown (the "…", save): the feed's bubble. */
  onTap: () => void;
  name: string;
  deadline: number | null;
  feedEnd: EventTarget;
  serverTime: () => number;
  log: Log;
}) {
  const ref = useRef<HTMLElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [saved, setSaved] = useState(false);
  const [draft, setDraft] = useState("");
  const numbers = postNumbers(post);
  const likes = numbers.likes + (liked ? 1 : 0);
  // Double-tap on the picture: the heart pops (every time), and it is liked (once).
  const lastTap = useRef<{ at: number; x: number; y: number } | null>(null);
  const [burst, setBurst] = useState(0);

  useEffect(() => {
    const el = ref.current;
    if (!el || deadline === null) return;
    let since: number | null = null;
    let tick: ReturnType<typeof setInterval> | undefined;
    let inView = false;
    const slice = (min: number) => {
      if (since === null) return;
      const now = Math.min(serverTime(), deadline);
      const ms = now - since;
      if (ms < min) return;
      since = now;
      log({ kind: "dwell", tag: post.tag, ms, hue: post.hue }, undefined, now);
    };
    const end = () => {
      slice(MIN_DWELL_MS);
      since = null;
      clearInterval(tick);
    };
    const sync = () => {
      if (!inView || document.visibilityState !== "visible" || serverTime() >= deadline) {
        end();
      } else if (since === null) {
        since = serverTime();
        tick = setInterval(() => slice(DWELL_SLICE_MS), DWELL_SLICE_MS);
      }
    };
    const observer = new IntersectionObserver(([entry]) => {
      inView = entry.intersectionRatio >= 0.6;
      // The first time a post comes into view counts as one scrolled (one id per post, so it counts once).
      if (inView) log({ kind: "scroll", tag: post.tag }, `scroll-${post.key}`);
      sync();
    }, { threshold: 0.6 });
    observer.observe(el);
    feedEnd.addEventListener("end", end);
    document.addEventListener("visibilitychange", sync);
    return () => {
      observer.disconnect();
      end();
      feedEnd.removeEventListener("end", end);
      document.removeEventListener("visibilitychange", sync);
    };
  }, [deadline, feedEnd, log, post, serverTime]);

  return (
    <article ref={ref} className={styles.post}>
      <div className={styles.postHead}>
        <AuthorAvatar author={post.author} size={32} />
        <b>{post.author}</b>
        <button className={`${styles.iconButton} ${styles.postMore}`} aria-label="More" onClick={onTap}><MoreIcon size={22} /></button>
      </div>

      <div
        className={styles.photo}
        onPointerUp={(event) => {
          const now = performance.now();
          const last = lastTap.current;
          if (last && now - last.at < DOUBLE_TAP_MS && Math.hypot(event.clientX - last.x, event.clientY - last.y) < DOUBLE_TAP_PX) {
            lastTap.current = null;
            setBurst((n) => n + 1);
            if (!liked) onLike();
            return;
          }
          lastTap.current = { at: now, x: event.clientX, y: event.clientY };
        }}
      >
        <FeedPhoto id={post.id} className={styles.image} />
        {burst > 0 && (
          <span key={burst} className={styles.burst} aria-hidden><HeartIcon size={96} filled /></span>
        )}
      </div>

      <div className={styles.actions}>
        <button className={styles.iconButton} aria-label="Like" aria-pressed={liked} data-liked={liked} onClick={onLike}>
          <HeartIcon size={26} filled={liked} />
        </button>
        <button className={styles.iconButton} aria-label="Comment" onClick={() => input.current?.focus()}>
          <CommentIcon size={26} />
        </button>
        <button className={styles.iconButton} aria-label="Share" aria-pressed={shared} onClick={onShare}>
          <SendIcon size={26} filled={shared} />
        </button>
        <button className={`${styles.iconButton} ${styles.save}`} aria-label="Save" aria-pressed={saved}
          onClick={() => { setSaved((v) => !v); onTap(); }}>
          <BookmarkIcon size={26} filled={saved} />
        </button>
      </div>

      <div className={styles.details}>
        <p className={styles.likes}>
          {numbers.likedBy
            ? <>Liked by <b>{numbers.likedBy}</b> and <b>{count(likes - 1)} others</b></>
            : <b>{count(likes)} likes</b>}
        </p>
        <p className={styles.caption}><b>{post.author}</b> {post.text}</p>
        {post.comments?.slice(0, 2).map(({ author, text }) => (
          <p key={author + text} className={styles.caption}><b>{author}</b> {text}</p>
        ))}
        <button className={styles.viewAll} onClick={() => input.current?.focus()}>
          View all {count(numbers.comments + (comment ? 1 : 0))} comments
        </button>
        {comment
          ? <p className={styles.caption}><b>{name || "you"}</b> {comment}</p>
          : (
            <form className={styles.commentForm} onSubmit={(event) => {
              event.preventDefault();
              const text = draft.trim();
              if (!text) return;
              onComment(text);
              input.current?.blur();
            }}>
              <OwnAvatar name={name} size={24} />
              <input ref={input} className={styles.commentInput} value={draft} maxLength={80} placeholder="Add a comment…"
                enterKeyHint="send" autoComplete="off" onChange={(event) => setDraft(event.target.value)} />
              {draft.trim() && <button type="submit" className={styles.commentPost}>Post</button>}
            </form>
          )}
        <p className={styles.ago}>{numbers.ago}</p>
      </div>
    </article>
  );
}
