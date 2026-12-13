"use client";

// A story, opened from the stories row: full screen, as a photo app plays
// them. Progress bars along the top (one per author), the author's face, name
// and how long ago, and a ×; their first post's picture filling the screen; a
// "Send message" line, a heart and a send at the bottom (only shown). Each
// plays STORY_MS and moves on to the next author; a tap on the right goes on,
// on the left goes back; a pull down, the ×, or the end closes it. The time on
// each story is recorded (`onWatch`): looking in on others counts as comparison.

import { useEffect, useRef, useState } from "react";
import { AUTHORS, authorPhoto, postNumbers } from "./fakeCounts";
import { HeartIcon, SendIcon } from "./icons";
import { AuthorAvatar } from "./InstaChrome";
import { POSTS } from "@/lib/feed";
import type { FeedTag } from "@/lib/protocol";
import styles from "./Insta.module.css";

const STORY_MS = 5000;
/** Pulled down this far, it closes. */
const CLOSE_PX = 90;
const TAP_SLOP = 10;

export function StoryViewer({ start, onClose, onStep, onWatch }: {
  /** Index into AUTHORS of the story opened. */
  start: number;
  onClose: () => void;
  /** Every move to another story (the feed's bubble). */
  onStep: () => void;
  /** Each stretch of a story played (ms), with its post's tag. */
  onWatch: (ms: number, tag: FeedTag) => void;
}) {
  const [index, setIndex] = useState(start);
  const [pull, setPull] = useState(0);
  const drag = useRef<{ x: number; y: number; moved: boolean } | null>(null);
  const author = AUTHORS[index];
  const post = POSTS.find((p) => p.author === author)!;

  const go = (to: number) => {
    if (to < 0) return setIndex(0);
    if (to >= AUTHORS.length) return onClose();
    onStep();
    setIndex(to);
  };

  // Each story plays for STORY_MS, then the next; held down, it waits, and picks up where it was.
  const [held, setHeld] = useState(false);
  const played = useRef({ index: start, ms: 0 });
  useEffect(() => {
    if (played.current.index !== index) played.current = { index, ms: 0 };
    if (held) return;
    const from = performance.now();
    const timer = setTimeout(() => go(index + 1), STORY_MS - played.current.ms);
    return () => {
      clearTimeout(timer);
      const ms = performance.now() - from;
      played.current.ms += ms;
      onWatch(ms, post.tag);
    };
    // go and onWatch read only index, post and the callbacks.
  }, [index, held]);

  return (
    <div
      className={styles.viewer}
      style={{ transform: `translateY(${pull}px)`, opacity: 1 - Math.min(0.5, pull / 400) }}
      data-held={held}
      onPointerDown={(event) => {
        event.currentTarget.setPointerCapture(event.pointerId);
        drag.current = { x: event.clientX, y: event.clientY, moved: false };
        setHeld(true);
      }}
      onPointerMove={(event) => {
        const d = drag.current;
        if (!d) return;
        const dy = event.clientY - d.y;
        if (!d.moved && Math.hypot(event.clientX - d.x, dy) < TAP_SLOP) return;
        d.moved = true;
        setPull(Math.max(0, dy));
      }}
      onPointerUp={(event) => {
        const d = drag.current;
        drag.current = null;
        setHeld(false);
        if (!d) return;
        if (d.moved) {
          if (pull > CLOSE_PX) onClose();
          else setPull(0);
          return;
        }
        // A tap: the right two thirds go on, the left third goes back.
        go(event.clientX > window.innerWidth / 3 ? index + 1 : index - 1);
      }}
      onPointerCancel={() => { drag.current = null; setHeld(false); setPull(0); }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className={styles.viewerPicture} src={authorPhoto(author)} alt="" draggable={false} />

      <div className={styles.viewerTop}>
        <div className={styles.viewerBars}>
          {AUTHORS.map((name, i) => (
            <span key={name} className={styles.viewerBar}>
              <span
                key={i === index ? `playing-${index}` : i}
                className={styles.viewerFill}
                data-state={i < index ? "done" : i === index ? "playing" : "waiting"}
                style={{ animationDuration: `${STORY_MS}ms`, animationPlayState: held ? "paused" : "running" }}
              />
            </span>
          ))}
        </div>
        <div className={styles.viewerHead}>
          <AuthorAvatar author={author} size={32} />
          <b>{author}</b>
          <span>{postNumbers(post).ago.replace(/ (hours?|minutes) ago/, (_, unit: string) => (unit.startsWith("h") ? "h" : "m"))}</span>
          <button className={styles.viewerClose} aria-label="Close"
            onPointerDown={(event) => event.stopPropagation()}
            onPointerUp={(event) => { event.stopPropagation(); onClose(); }}>×</button>
        </div>
      </div>

      <div className={styles.viewerFoot} onPointerDown={(event) => event.stopPropagation()} onPointerUp={(event) => event.stopPropagation()}>
        <span className={styles.viewerReply}>Send message</span>
        <HeartIcon size={28} />
        <SendIcon size={28} />
      </div>
    </div>
  );
}
