"use client";

// The photo app's frame around the feed (Bettagram, in the manner of a real
// one, dark mode): the top bar with its wordmark, the stories row, the tab bar,
// and the round faces they use. Only the tab bar's + does anything that counts
// (a post); everything else answers a tap with the feed's bubble (onTap).

import Image from "next/image";
import { Grand_Hotel } from "next/font/google";
import { AUTHORS, authorPhoto } from "./fakeCounts";
import { DirectIcon, HeartIcon, HomeIcon, PlusSquareIcon, ReelsIcon, SearchIcon } from "./icons";
import styles from "./Insta.module.css";

const wordmark = Grand_Hotel({ weight: "400", subsets: ["latin"] });

/** A feed author's face (their first post's picture), cut round. */
export function AuthorAvatar({ author, size }: { author: string; size: number }) {
  return (
    <Image className={styles.avatar} src={authorPhoto(author)} alt="" width={size} height={size}
      style={{ width: size, height: size }} unoptimized />
  );
}

/** The visitor's own face: the first letter of their name. */
export function OwnAvatar({ name, size }: { name: string; size: number }) {
  return (
    <span className={styles.ownAvatar} style={{ width: size, height: size, fontSize: size * 0.44 }} aria-hidden>
      {(name.trim()[0] ?? "y").toLowerCase()}
    </span>
  );
}

export function TopBar({ onTap }: { onTap: () => void }) {
  return (
    <header className={styles.topBar}>
      <span className={`${styles.wordmark} ${wordmark.className}`}>Bettagram</span>
      <div className={styles.topIcons}>
        <button className={styles.iconButton} aria-label="Activity" onClick={onTap}>
          <HeartIcon size={26} />
          <span className={styles.dot} />
        </button>
        <button className={styles.iconButton} aria-label="Messages" onClick={onTap}>
          <DirectIcon size={26} />
          <span className={styles.badge}>3</span>
        </button>
      </div>
    </header>
  );
}

/** The row of round faces at the top of the feed: the visitor's own first, then everyone who posts (each opens their story). */
export function Stories({ name, onTap, onOpen }: { name: string; onTap: () => void; onOpen: (index: number) => void }) {
  return (
    <div className={styles.stories}>
      <button className={styles.story} onClick={onTap}>
        <span className={styles.storyOwn}>
          <OwnAvatar name={name} size={62} />
          <span className={styles.storyPlus}>+</span>
        </span>
        <span className={styles.storyName}>Your story</span>
      </button>
      {AUTHORS.map((author, i) => (
        <button key={author} className={styles.story} onClick={() => onOpen(i)}>
          <span className={styles.storyRing}><AuthorAvatar author={author} size={62} /></span>
          <span className={styles.storyName}>{author}</span>
        </button>
      ))}
    </div>
  );
}

export function TabBar({ name, onPost, onTap }: { name: string; onPost: () => void; onTap: () => void }) {
  return (
    <nav className={styles.tabBar}>
      <button className={styles.tab} aria-label="Home" aria-current="page" onClick={onTap}><HomeIcon size={27} filled /></button>
      <button className={styles.tab} aria-label="Search" onClick={onTap}><SearchIcon size={27} /></button>
      <button className={styles.tab} aria-label="New post" onClick={onPost}><PlusSquareIcon size={27} /></button>
      <button className={styles.tab} aria-label="Reels" onClick={onTap}><ReelsIcon size={27} /></button>
      <button className={styles.tab} aria-label="Profile" onClick={onTap}><OwnAvatar name={name} size={27} /></button>
    </nav>
  );
}
