"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BANNER_MS, HATE_REPLIES, HATE_REPLY_GAP_MS, NOTICES, feedPage, noticeSchedule, personalize, type CardAction, type Notice } from "@/lib/feed";
import { FEED_MS, WAKE_TEXT, type ClientToServer, type FeedEvent, type FeedExit } from "@/lib/protocol";
import { WaterBackdrop } from "@/app/_components/PaintedWater";
import { notify, preloadChimes } from "@/app/_components/chimes";
import { loadSound, playSound } from "@/app/_components/sound";
import { useLoop } from "@/app/_components/useLoop";
import { MODAL_HOLD_MS, WakeModal } from "../WakeModal";
import styles from "./FakeFeed.module.css";
import insta from "./feed/Insta.module.css";
import { FeedPhoto, PostView, type FeedPost, type Log } from "./feed/PostView";
import { Stories, TopBar } from "./feed/InstaChrome";
import { PushBanner } from "./feed/PushBanner";
import { StoryViewer } from "./feed/StoryViewer";
import { CUBE_EXIT_MS, CubeExit } from "./CubeExit";

type Banner = { notice: Notice; key: string; at: number };
type Send = ClientToServer["feed"];

const MORE_PX = 1200;
const TAP_SOUND = "/audio/bubbles/bubble-cluster-phone.mp3";
/** Under the feed's minute: a hum, as when surfing a feed (the piano is the projection's, piano.ts). */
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

/** The notices, one each, in order (lib/feed.ts NOTICES is a timeline: it darkens as the minute goes). */
const BANNERS: Banner[] = noticeSchedule(FEED_MS, NOTICES.length).map((at, i) => ({
  notice: NOTICES[i],
  key: `notice-${i}`,
  at,
}));
/** Push banners shown at once; the rest are "+N more". */
const SHOWN_BANNERS = 4;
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

/** "you're all caught up!" stands alone this long before the feed leaves for the water. */
const EXIT_LEAD_MS = 1500;
/** The flip (CSS, FakeFeed.module.css flipBack) takes this long. */
const FLIP_MS = 1200;
const reducedMotion = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * The way out once the feed is over: "caught" (the box alone), "leaving" (the
 * room's FeedExit: flip or cube, with the deep water behind), then "gone": the
 * water clears to the visitor's cell waiting under the feed (`under`; Phone),
 * or stays, for a visitor without one.
 */
type ExitPhase = "none" | "caught" | "leaving" | "gone";

export function FakeFeed({ send, roundId, storageKey, startedAt, called = true, diveFrom = 0, feedExit = "flip", under = false, clockOffset, done, connected }: {
  send: Send;
  roundId: string;
  storageKey: string;
  startedAt: number | null;
  /** The phone has rung: until then it stays black while the room looks at the projection. */
  called?: boolean;
  /** Local epoch ms the projection's dive began, for "diving…" while the phone waits to ring. */
  diveFrom?: number;
  /** How the feed gives way to the water once it is over (the room's setting). */
  feedExit?: FeedExit;
  /** The visitor's cell is already drawn under the feed: once out, the water clears to it. */
  under?: boolean;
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
  // When the visitor posted their own (ms into the feed): the comments on it come after (HATE_REPLIES).
  const [postedAt, setPostedAt] = useState(() => savedEvents.find((event) => event.kind === "post")?.t ?? null);
  const posted = postedAt !== null;
  const allBanners = useMemo(() => postedAt === null ? BANNERS : [
    ...BANNERS,
    ...HATE_REPLIES.map((notice, i) => ({ notice, key: `reply-${i}`, at: postedAt + HATE_REPLY_GAP_MS * (i + 1) })),
  ], [postedAt]);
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
  // Over: the box, then the way out, then the water. A phone reloaded after its feed goes straight to the water.
  const [exit, setExit] = useState<ExitPhase>(() => (done ? "gone" : "none"));
  const [leftAt, setLeftAt] = useState(0);
  const [caughtBox, setCaughtBox] = useState<DOMRect | null>(null);
  useEffect(() => {
    if (!(over || done) || exit !== "none") return;
    setExit("caught");
  }, [over, done, exit]);
  useEffect(() => {
    if (exit === "caught") {
      const timer = setTimeout(() => {
        setCaughtBox(document.querySelector("[data-kind='caught'] > div")?.getBoundingClientRect() ?? null);
        setLeftAt(performance.now());
        setExit("leaving");
      }, EXIT_LEAD_MS);
      return () => clearTimeout(timer);
    }
    if (exit === "leaving") {
      const timer = setTimeout(() => setExit("gone"), reducedMotion() ? 900 : feedExit === "cube" ? CUBE_EXIT_MS : FLIP_MS);
      return () => clearTimeout(timer);
    }
  }, [exit, feedExit]);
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
    const boundaries = allBanners.flatMap(({ at }) => [startedAt + at, startedAt + at + BANNER_MS])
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
        for (const banner of allBanners) {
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
  }, [allBanners, changeCard, deadline, done, feedEnd, log, serverTime, startedAt]);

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
  // A story opened from the row (only to look at; nothing is recorded).
  const [story, setStory] = useState<number | null>(null);
  // The top bar's +: a post of their own, counted once (its comments follow); a moment of "Shared" each time.
  const [toast, setToast] = useState(0);
  const newPost = () => {
    const at = serverTime();
    if (!posted && startedAt !== null && log({ kind: "post", tag: "self", intent: true }, undefined, at)) setPostedAt(at - startedAt);
    pop();
    setToast((n) => n + 1);
  };
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(0), 1600);
    return () => clearTimeout(timer);
  }, [toast]);
  const cardContent = active && card ? personalize(card.notice, ownName).card : undefined;

  return (
    <div className={styles.root} data-exit={reducedMotion() ? "fade" : feedExit} data-phase={exit} data-under={under}>
      {/* Behind the app from the moment it is over: the deep water it leaves for. */}
      {exit !== "none" && <div className={styles.water}><WaterBackdrop deep /></div>}
      <div className={styles.screen}>
      <section
        className={styles.app}
        inert={!active}
        onPointerDownCapture={(event) => { tapX.current = event.clientX; }}
      >
        <TopBar onPost={newPost} onTap={pop} />
        <main
          ref={scrollRef}
          className={styles.feed}
          tabIndex={active ? 0 : undefined}
          onScroll={(event) => {
            const el = event.currentTarget;
            if (active && el.scrollTop + el.clientHeight > el.scrollHeight - MORE_PX) setPages((n) => n + 1);
          }}
        >
          <Stories name={ownName} onTap={pop} onOpen={(i) => { pop(); setStory(i); }} />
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
              onTap={pop}
              name={ownName}
              deadline={active ? deadline : null}
              feedEnd={feedEnd}
              serverTime={serverTime}
              log={log}
            />
          ))}
        </main>

        {active && story !== null && <StoryViewer start={story} onClose={() => setStory(null)} onStep={pop} />}
        {toast > 0 && <div key={toast} className={insta.toast}>{posted ? "Shared to your feed" : "Sharing…"}</div>}

        {/* Notifications, as the phone's own push banners: tap opens one, a flick up clears it. */}
        {active && (
          <div className={insta.pushes}>
            {banners.slice(0, SHOWN_BANNERS).map((banner) => (
              <PushBanner key={banner.key} text={personalize(banner.notice, ownName).text}
                onTap={() => selectBanner(banner, "tap")} onDismiss={() => selectBanner(banner, "ignore")} />
            ))}
            {banners.length > SHOWN_BANNERS && <div className={insta.pushMore}>+{banners.length - SHOWN_BANNERS} more</div>}
          </div>
        )}

        {cardContent && (
          <div className={styles.scrim} onClick={() => react("close")}>
            <div className={styles.card} onClick={(e) => e.stopPropagation()}>
              <p className={styles.cardTitle}>{cardContent.title}</p>
              {card && cardContent.photo && (
                <FeedPhoto id={cardContent.photo === true ? card.notice.id : cardContent.photo} className={styles.cardImage} eager />
              )}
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
      {intro && !called && <WakeModal kind="diving" instant from={diveFrom} />}
      {/* Dark from the first frame the phone rings until the 45 seconds start: the name and "surf through the app!"
          sit on this one veil, so the feed never flashes bright between them. */}
      {intro && called && <div className={styles.dim} aria-hidden />}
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
      {feedExit === "cube" && (exit === "leaving" || exit === "gone") && caughtBox && !reducedMotion() && <CubeExit from={leftAt} box={caughtBox} />}
    </div>
  );
}
