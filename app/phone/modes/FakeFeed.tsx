"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import { BANNER_MS, NOTICES, POSTS, feedPage, noticeSchedule, personalize, type CardAction, type Notice } from "@/lib/feed";
import { FEED_MS, WAKE_TEXT, type ClientToServer, type FeedEvent } from "@/lib/protocol";
import { notify, preloadChimes } from "@/app/_components/chimes";
import { loadSound, playSound } from "@/app/_components/sound";
import { useLoop } from "@/app/_components/useLoop";
import { startPiano } from "@/app/_components/piano";
import { MODAL_HOLD_MS, WakeModal } from "../WakeModal";
import { feedPhotoDescriptions } from "./feedPhotos";
import styles from "./FakeFeed.module.css";

type Banner = { notice: Notice; key: string; at: number };
type FeedPost = (typeof POSTS)[number] & { key: string };
type Send = ClientToServer["feed"];
type Log = (event: Omit<FeedEvent, "t" | "id">, id?: string, at?: number) => boolean;

const MIN_DWELL_MS = 300;
const DWELL_SLICE_MS = 1500;
const MORE_PX = 1200;
const TAP_SOUND = "/audio/bubbles/bubble-cluster-phone.mp3";
/** Under the feed's minute: a hum, with the phone's piano (piano.ts, from Phone) over it, as when surfing a feed. */
const FEED_LOOP = "/audio/phone/feed-pad.mp3";
const FEED_LOOP_SECONDS = 64;
const FEED_LOOP_VOLUME = 0.5;
/** The name the visitor gives before the feed; notices use it. Kept on this phone only. */
const NAME_KEY = "betta-name";
const NAME_MAX = 20;

function readName() {
  try {
    return localStorage.getItem(NAME_KEY) ?? "";
  } catch {
    return "";
  }
}

const BANNERS: Banner[] = noticeSchedule(FEED_MS, 40).map((at, i) => ({
  notice: NOTICES[i % NOTICES.length],
  key: `notice-${i}`,
  at,
}));
const ACTION_LABEL: Record<CardAction, string> = { like: "♡ Like", accept: "Accept", decline: "Decline", reply: "Reply" };

function readComments(storageKey: string): Map<string, string> {
  try {
    const saved = JSON.parse(sessionStorage.getItem(`${storageKey}:comments`) ?? "[]");
    if (Array.isArray(saved)) return new Map(saved);
  } catch {}
  return new Map();
}

function readEvents(storageKey: string, roundId: string): FeedEvent[] {
  try {
    const saved = JSON.parse(sessionStorage.getItem(storageKey) ?? "null");
    if (saved?.roundId === roundId && Array.isArray(saved.events)) return saved.events;
  } catch {
    // The session still works if storage is disabled.
  }
  return [];
}

export function FakeFeed({ send, roundId, storageKey, startedAt, called = true, clockOffset, done, connected }: {
  send: Send;
  roundId: string;
  storageKey: string;
  startedAt: number | null;
  /** The phone has rung: until then it stays black while the room looks at the projection. */
  called?: boolean;
  clockOffset: number;
  done: boolean;
  connected: boolean;
}) {
  const [savedEvents] = useState(() => readEvents(storageKey, roundId));
  const events = useRef(new Map(savedEvents.map((event) => [event.id, event])));
  const [banners, setBanners] = useState<Banner[]>([]);
  const [card, setCard] = useState<Banner | null>(null);
  const cardRef = useRef<Banner | null>(null);
  const [liked, setLiked] = useState(() => new Set(savedEvents.filter((event) => event.kind === "like").map((event) => event.id)));
  const [posted, setPosted] = useState(() => savedEvents.some((event) => event.kind === "post"));
  const [shared, setShared] = useState(() => new Set(savedEvents.filter((event) => event.kind === "share").map((event) => event.id)));
  // The comments' words stay on this phone (the server only counts the reply).
  const [comments, setComments] = useState(() => readComments(storageKey));
  const [over, setOver] = useState(false);
  const [startRequested, setStartRequested] = useState(false);
  const [name, setName] = useState(readName);
  // The name is in: "surf through the app!", and the 45 seconds start when it is tapped away.
  const [named, setNamed] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const scrollRef = useRef<HTMLElement>(null);
  const activeBanners = useRef(new Map<string, Banner>());
  const [feedEnd] = useState(() => new EventTarget());
  const tapX = useRef<number | null>(null);
  const deadline = startedAt === null ? null : startedAt + FEED_MS;
  const ownName = name.trim();
  const submitName = () => {
    if (!ownName) return;
    try {
      localStorage.setItem(NAME_KEY, ownName);
    } catch {
      // The name still works for this visit.
    }
    (document.activeElement as HTMLElement | null)?.blur?.();
    setNamed(true);
  };
  // "surf through the app!" ignores taps and goes by itself; the 45 seconds start then.
  useEffect(() => {
    if (!named || startRequested) return;
    const timer = setTimeout(() => setStartRequested(true), MODAL_HOLD_MS);
    return () => clearTimeout(timer);
  }, [named, startRequested]);
  const intro = startedAt === null && !done && !startRequested;
  const active = deadline !== null && !done && !over;
  const serverTime = useCallback(() => Date.now() + clockOffset, [clockOffset]);

  const changeCard = useCallback((banner: Banner | null) => {
    cardRef.current = banner;
    setCard(banner);
  }, []);

  const log: Log = useCallback((partial, id, at = serverTime()) => {
    if (startedAt === null || deadline === null || done || at > deadline) return false;
    // Multiple visits to a post may create distinct dwell slices. Each user
    // action keeps its id when the journal is replayed after a reconnect.
    const eventId = id ?? Array.from(crypto.getRandomValues(new Uint32Array(2)), (value) => value.toString(36)).join("-");
    if (events.current.has(eventId)) return false;
    const event: FeedEvent = { ...partial, t: Math.max(0, at - startedAt), id: eventId };
    events.current.set(eventId, event);
    try {
      sessionStorage.setItem(storageKey, JSON.stringify({ roundId, events: [...events.current.values()] }));
    } catch {
      // Stay in memory for this visit.
    }
    send({ roundId, events: [event] });
    return true;
  }, [startedAt, deadline, done, roundId, storageKey, send, serverTime]);

  useEffect(() => {
    if (!connected || done) return;
    if (startedAt === null) {
      if (startRequested) send({ roundId, events: [], start: true });
      return;
    }
    // The server deduplicates ids. Replay after hello so a packet lost on a
    // socket handoff or page reload still belongs to the same visit.
    const saved = [...events.current.values()];
    for (let i = 0; i < saved.length; i += 500) {
      send({ roundId, events: saved.slice(i, i + 500) });
    }
    if (over) send({ roundId, events: [], done: true });
  }, [connected, done, over, roundId, send, startedAt, startRequested]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
    if (startedAt !== null && startRequested && !done) scrollRef.current?.focus();
  }, [startedAt, done, startRequested, called, named]);

  useEffect(preloadChimes, []);
  // The phone rings like a notification, so the room looks down at it.
  const rang = useRef(!intro || called);
  useEffect(() => {
    if (!called || rang.current) return;
    rang.current = true;
    notify();
    navigator.vibrate?.([40, 80, 40]);
  }, [called]);

  useEffect(() => {
    if (deadline === null || startedAt === null || done) return;
    const boundaries = BANNERS.flatMap(({ at }) => [startedAt + at, startedAt + at + BANNER_MS])
      .filter((at) => at < deadline)
      .sort((a, b) => a - b);
    let timer: ReturnType<typeof setTimeout>;
    const sync = () => {
      clearTimeout(timer);
      const now = serverTime();
      const visible = document.visibilityState === "visible";
      for (const [key, banner] of activeBanners.current) {
        const expires = startedAt + banner.at + BANNER_MS;
        if (!visible || now >= expires || now >= deadline || events.current.has(key)) {
          if (visible && expires <= now && expires <= deadline) log({ kind: "ignore", tag: banner.notice.tag }, key, expires);
          activeBanners.current.delete(key);
        }
      }
      if (now >= deadline) {
        feedEnd.dispatchEvent(new Event("end"));
        const openCard = cardRef.current;
        if (openCard) log({ kind: "close", tag: openCard.notice.tag }, `card-${openCard.key}`, deadline);
        changeCard(null);
        setBanners([]);
        setOver(true);
        return;
      }
      if (visible) {
        for (const banner of BANNERS) {
          const appears = startedAt + banner.at;
          if (now >= appears && now < appears + BANNER_MS && !events.current.has(banner.key)) {
            activeBanners.current.set(banner.key, banner);
          }
        }
      }
      setBanners([...activeBanners.current.values()].reverse());
      const next = (visible ? boundaries.find((at) => at > now) : undefined) ?? deadline;
      timer = setTimeout(sync, next - now);
    };
    sync();
    document.addEventListener("visibilitychange", sync);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", sync);
    };
  }, [changeCard, deadline, done, feedEnd, log, serverTime, startedAt]);

  const tapSound = useRef<AudioBuffer | null>(null);
  useEffect(() => {
    loadSound(TAP_SOUND)
      .then((buffer) => { tapSound.current = buffer; })
      .catch((error) => console.warn("[betta] tap sound failed to load", error));
  }, []);
  const pop = () => {
    if (!tapSound.current) return;
    const x = tapX.current ?? window.innerWidth / 2;
    playSound(tapSound.current, { rate: 1 + Math.random() * 0.2, gain: 0.8, pan: (x / window.innerWidth - 0.5) });
  };
  // The piano comes in with "surf through the app!" and plays on from there (piano.ts).
  useEffect(() => { if (named || startedAt !== null) startPiano(); }, [named, startedAt]);
  useLoop(FEED_LOOP, active, { seconds: FEED_LOOP_SECONDS, volume: FEED_LOOP_VOLUME, fadeIn: 3, fadeOut: 2.5 });


  const selectBanner = (banner: Banner, kind: "tap" | "ignore") => {
    const now = serverTime();
    if (startedAt === null || now >= startedAt + banner.at + BANNER_MS) return;
    if (!log({ kind, tag: banner.notice.tag, intent: true }, banner.key, now)) return;
    pop();
    activeBanners.current.delete(banner.key);
    setBanners((list) => list.filter((item) => item.key !== banner.key));
    if (kind === "ignore") return;
    if (card) log({ kind: "close", tag: card.notice.tag }, `card-${card.key}`, now);
    changeCard(banner.notice.card ? banner : null);
  };

  const react = (action: CardAction | "close") => {
    if (!card || !log({ kind: action, tag: card.notice.tag, intent: true }, `card-${card.key}`)) return;
    pop();
    changeCard(null);
  };

  const [pages, setPages] = useState(2);
  const feed = useMemo(() => Array.from({ length: pages }, (_, page) =>
    feedPage(page).map((post) => ({ ...post, key: `${post.id}-${page}` })),
  ).flat(), [pages]);

  const like = (post: FeedPost) => {
    if (!log({ kind: "like", tag: post.tag, intent: true }, post.key)) return;
    pop();
    setLiked((set) => new Set(set).add(post.key));
  };
  // Sharing someone's post (➤): counted as `share`, once per post.
  const share = (post: FeedPost) => {
    if (!log({ kind: "share", tag: post.tag, intent: true }, `share-${post.key}`)) return;
    pop();
    setShared((set) => new Set(set).add(`share-${post.key}`));
  };
  // A comment: counted as a reply, once per post.
  const comment = (post: FeedPost, text: string) => {
    if (!text || !log({ kind: "reply", tag: post.tag, intent: true }, `comment-${post.key}`)) return;
    pop();
    setComments((map) => {
      const next = new Map(map).set(post.key, text);
      try { sessionStorage.setItem(`${storageKey}:comments`, JSON.stringify([...next])); } catch {}
      return next;
    });
  };
  const cardContent = active && card ? personalize(card.notice, ownName).card : undefined;

  return (
    <div className={styles.root}>
      <section
        className={styles.app}
        inert={!active}
        onPointerDownCapture={(event) => { tapX.current = event.clientX; }}
      >
        <main
          ref={scrollRef}
          className={styles.feed}
          tabIndex={active ? 0 : undefined}
          onScroll={(event) => {
            const el = event.currentTarget;
            if (active && el.scrollTop + el.clientHeight > el.scrollHeight - MORE_PX) setPages((n) => n + 1);
          }}
        >
          {feed.map((post) => (
            <PostView
              key={post.key}
              post={post}
              liked={liked.has(post.key)}
              onLike={() => like(post)}
              shared={shared.has(`share-${post.key}`)}
              onShare={() => share(post)}
              comment={comments.get(post.key)}
              onComment={(text) => comment(post, text)}
              name={ownName}
              deadline={active ? deadline : null}
              feedEnd={feedEnd}
              serverTime={serverTime}
              log={log}
            />
          ))}
        </main>

        <footer className={styles.footer}>
          <button
            className={styles.postButton}
            onClick={() => {
              if (!log({ kind: "post", tag: "self", intent: true })) return;
              pop();
              setPosted(true);
            }}
          >
            {posted ? "Posted" : "+ Post"}
          </button>
        </footer>

        {active && (
          <div className={styles.banners}>
            {banners.slice(0, 3).map((banner) => (
              <div key={banner.key} className={styles.banner}>
                <button className={styles.bannerBody} onClick={() => selectBanner(banner, "tap")}>
                  <span>{personalize(banner.notice, ownName).text}</span>
                </button>
                <button className={styles.bannerClose} aria-label="Dismiss" onClick={() => selectBanner(banner, "ignore")}>
                  ×
                </button>
              </div>
            ))}
            {banners.length > 3 && <div className={styles.more}>+{banners.length - 3} more</div>}
          </div>
        )}

        {cardContent && (
          <div className={styles.scrim} onClick={() => react("close")}>
            <div className={styles.card} onClick={(e) => e.stopPropagation()}>
              <p className={styles.cardTitle}>{cardContent.title}</p>
              {card && cardContent.photo && <FeedPhoto id={card.notice.id} inCard />}
              {cardContent.body && <p className={styles.cardBody}>{cardContent.body}</p>}
              <div className={styles.cardActions}>
                {cardContent.actions.map((action) => (
                  <button key={action} className={styles.action} onClick={() => react(action)}>
                    {cardContent.labels?.[action] ?? ACTION_LABEL[action]}
                  </button>
                ))}
                <button className={styles.actionGhost} onClick={() => react("close")}>
                  Close
                </button>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Black from the first frame: a fade in would let the feed show through while the projection dives. */}
      {intro && !called && <WakeModal kind="dark" instant />}
      {intro && called && named && <WakeModal kind="surf" />}
      {intro && called && !named && (
        <dialog
          ref={dialogRef}
          className={styles.intro}
          aria-labelledby="feed-intro-title"
          onCancel={(event) => event.preventDefault()}
        >
          <form onSubmit={(event) => { event.preventDefault(); submitName(); }}>
            <label id="feed-intro-title" htmlFor="feed-name">{WAKE_TEXT.name}</label>
            <input id="feed-name" className={styles.name} value={name} maxLength={NAME_MAX} autoComplete="given-name"
              enterKeyHint="go" autoFocus onChange={(event) => setName(event.target.value)} />
            <button type="submit" disabled={!ownName}>ok</button>
          </form>
        </dialog>
      )}
      {/* The moment the 45 seconds are up (before the server has even heard), until the phone goes dark. */}
      {(over || done) && <WakeModal kind="caught" />}
    </div>
  );
}

function FeedPhoto({ id, inCard = false }: { id: string; inCard?: boolean }) {
  return (
    <Image
      className={inCard ? styles.cardImage : styles.image}
      src={`/feed-photos/${id}.webp`}
      alt={feedPhotoDescriptions[id]}
      width={900}
      height={675}
      loading={inCard ? "eager" : "lazy"}
      unoptimized
    />
  );
}

function PostView({ post, liked, onLike, shared, onShare, comment, onComment, name, deadline, feedEnd, serverTime, log }: {
  post: FeedPost;
  liked: boolean;
  onLike: () => void;
  shared: boolean;
  onShare: () => void;
  /** The visitor's own comment on it, once posted. */
  comment?: string;
  onComment: (text: string) => void;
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
      <p className={styles.author}>@{post.author}</p>
      <FeedPhoto id={post.id} />
      {/* The row under a post, as on the real thing: like, comment, share; save on the right. */}
      <div className={styles.actions}>
        <button className={styles.icon} aria-label="Like" aria-pressed={liked} data-on={liked} onClick={onLike}>
          <svg viewBox="0 0 24 24"><path d="M12 20.5 C 5 15.6 2.5 12.2 2.5 8.7 A 4.7 4.7 0 0 1 12 6.4 A 4.7 4.7 0 0 1 21.5 8.7 C 21.5 12.2 19 15.6 12 20.5 Z" /></svg>
        </button>
        <button className={styles.icon} aria-label="Comment" onClick={() => input.current?.focus()}>
          <svg viewBox="0 0 24 24"><path d="M20.6 16.2 A 9.2 9.2 0 1 0 17 19.6 L 21.3 21 Z" /></svg>
        </button>
        <button className={styles.icon} aria-label="Share" aria-pressed={shared} data-on={shared} onClick={onShare}>
          <svg viewBox="0 0 24 24"><path d="M21.5 3 L 2.5 10.2 L 10 13.6 L 13.6 21.2 Z M 21.5 3 L 10 13.6" /></svg>
        </button>
        <button className={`${styles.icon} ${styles.save}`} aria-label="Save" aria-pressed={saved} data-on={saved} onClick={() => setSaved((v) => !v)}>
          <svg viewBox="0 0 24 24"><path d="M5.5 3 H 18.5 V 21 L 12 15.2 L 5.5 21 Z" /></svg>
        </button>
      </div>
      <p className={styles.caption}><b>{post.author}</b> {post.text}</p>
      {comment
        ? <p className={styles.comment}><b>{name || "you"}</b> {comment}</p>
        : (
          <form className={styles.commentForm} onSubmit={(event) => {
            event.preventDefault();
            const text = draft.trim();
            if (!text) return;
            onComment(text);
            input.current?.blur();
          }}>
            <input ref={input} className={styles.commentInput} value={draft} maxLength={80} placeholder="add a comment…"
              enterKeyHint="send" autoComplete="off" onChange={(event) => setDraft(event.target.value)} />
            {draft.trim() && <button type="submit" className={styles.commentPost}>post</button>}
          </form>
        )}
    </article>
  );
}
