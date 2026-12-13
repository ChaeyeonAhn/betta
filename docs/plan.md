# Betta Project — Implementation Plan v2

> v0 written 2026-11-18, v1 revised after review the same day. v2 (2026-11-21) is in English and matches the code. v2.1 (same day): Mode A redesigned around the growing betta, born fills the grid, betta card at the end of open. v2.2 (11/22): **Mode B removed**; the feed is the only input. The projection shows no text but the player count.
> v2.3 (11/27): the lobby is a landing page: white pool room, a heavy one-line title, a small join QR with the joined count under it, and SNS icons floating on the water that the camera dives past (§2-6).
> v2.4 (11/29) moves creation onto the projection. Each visitor uses the phone as a full-height feed, and their fish grows up in its own cell (§2-3).
> v2.5 (11/29): new players drop into the landing pool with a splash; feed reactions (scrolling included) rise slowly out of the top of the frame; the placeholder fill and camera pull-back are back in `born`; each cell breaks on its own and freed bettas help the others (§2-3c); the open tank picks every betta up where the grid left it and is steered by tilting the phone; any meeting leaves colour at once (§2-4).
> v2.6 (11/29): **the reveal and the wake** (§2-3d). The phone asks your name first and the feed's notifications use it; the feed has 45 posts. When your feed ends: "you’re all caught up!", black, then your betta shows on the projection and on your phone at the same moment, its cube in a neon colour of its own. The grid then opens with a reason to break out: you swim into your cell and look around, which shakes your cell and cracks its glass by itself; a grey placeholder breaks out on its own (seen on the phones too); then the projection's one line, "inside your grid, all you can do is tap.", and phones ask "why not break it?". All lowercase.
>
> v2.16 (12/6): the feed is **Bettagram**, a photo app in dark mode (`app/phone/modes/feed/`): a top bar with the wordmark (Grand Hotel, via next/font) and ♡ / messages, a row of stories (each author's face is their first post's picture), posts with a face, name and "…", the picture edge to edge (double-tap = like, with a heart that pops), like / comment / share / save, "Liked by … and N others" or "N likes", the caption, "View all N comments", a comment box, "N hours ago" (made-up numbers, fixed per post, `fakeCounts.ts`), and a tab bar whose + is the post. Notifications are the phone's own push banners (frosted, the app's mark: one cell of the grid as a closed neon wireframe cube with a betta inside, "Bettagram · now"): a tap opens one (on `click`, so the opened sheet doesn't catch the tap's click), a flick up clears it (the old ×, `ignore`). An opened one is a sheet from the bottom. Stories, the other tabs and the header icons only bubble; what is recorded is unchanged. The work's own words (name, "surf through the app!", "you're all caught up!") stay in their mono boxes.
>
> v2.22 (12/11), from the run-through of v2.21: **Phone**: "diving…" types slower (360 ms a letter); from the ring until the feed starts one dark veil lies over Bettagram (the name and "surf through the app!" sit on it). **Bettagram** is mostly showing off and mockery: `feedPage` runs a rhythm (`RHYTHM`: about a quarter everyday, half brag posts and milestones, the rest hate posts), with six money posts (`MILESTONES` m11–m16: a watch, business class, a penthouse, an omakase bill, a haul, a yacht) and six candid shots posted behind someone's back (`HATE_POSTS` h4–h9); comments under nearly everything are casually mean, in ordinary people's handles; no left-out notices (they don't read): money, a tagged candid and a story reply instead; the top bar keeps only +. **Coming back follows the room**: from `born` nobody does a feed; a visitor without a betta is settled at once, grown (`settle`): from what they did in the feed so far, or blank (`BLANK_GENOME`, white like the wake's placeholder) if nothing; newcomers after the feed join that way too, helping from outside in the grid; a phone gone past `FADE_MS` leaves the projection but keeps its betta (`departed`) until the round resets. **Grid**: the placeholder breaks out only once half the seated room has cracked its glass (`LOOK_MAX_MS` 90 s only as a backstop); "why not break it?" types on one low thud a letter (`Subtitle voice="thud"`) and stays 16 s; no hint icon on the projection during the grid, and no tapping finger on any phone; neon frames draw each glow layer once (stencil), so corners don't ring. **Helping**: the phone swims to the cell it helps (`OutsideCamera`: out of its own cell, turning to the grid and drawing back over the packed cells, across, in; then cell to cell), and nothing swims in front of that glass. **Open**: threads show only while the two are close (in by 260, gone by 420 px) and come back with a glow when they near again; the drag hint acts out across, then up and down (5 s); no ambient hum. **Sound**: the piano is 8 dB louder and plays short phrases about a second apart; a visitor landing in the lobby is one low knock; the card arrives with a short, sharp three-note chirp. **Card**: bios read as self-introductions ("introvert diaries", "extrovert. people person. never home"). **Feed → water** is the cube only (flip and the setup panel's switch are gone), and slower: 2.1 s. Later the same day: the open tank is steered by dragging only (no tilt) and the phone makes no bubble sounds there; the phone has no background music at all; three banners at once; no posting of one's own; "you're all caught up!" stands 3.5 s (`CAUGHT_MS` 7.5 s); a glass giving way sounds like pieces falling and clinking; the pull back's wind is quiet and muffled; the screen needs no key (the server runs without `ADMIN_KEY`) and the landing says "scan with your phone to join" under the QR.
>
> v2.21 (12/11), from comments on v2.20: **"diving…"** is typed, rests, is erased and typed again for as long as the phone waits (`Subtitle` `loop`). **Bettagram**: others' milestones are photos now, specific and believable (hackathon won, scholarship, paper accepted, award, first day at a big company, wedding, luxury haul, new car, keynote, seed round: `MILESTONES` m1–m10), with three strangers' hate posts mocking someone's warped face (`HATE_POSTS` h1–h3) among them; everyday posts show cruel comments under the caption (`Post.comments`); posting your own (+) brings three such comments as notices, 3 s apart (`HATE_REPLIES`); notices lost their middle dots and like counts, and the comparisons are one plain line ("you have 65% fewer followers than your friends"). Missing photos show a grey placeholder with their id; `docs/feed-images.md` lists what to generate. **Feed → water**: the visitor's cell is drawn under the feed from the moment it ends, and the deep water (no floor; `WaterBackdrop deep`) behind the app clears to it, so there is no veil any more; `cube`: the caught-up box squares up into the cell's back face, seen straight on, and the front face opens out of it (one-point perspective, `outsideDistance`), landing on the cell's own lines; the feed is gone in 0.4 s; `flip` takes 1.2 s. **Breaking out**: no icon on the phone from `escape` on; a tap, a shake (`useShake`, the motion permission asked with orientation at the start) or looking around (every `LOOK_PUSH_DEG` 60°, counted on the server, dragging too) pushes the glass. **Music**: the strings are a two-note pad under a slow line that moves every half bar to a near chord note, within a fifth; the open tank plays its own progression (`GRAND`, the bass stepping down D–C#–B–F#–G–E–G–A), strings doubled at the octave, the piano in twos more often (`setGrand`), each instrument in at 0.6 and the whole swelling to full over 40 s. **Cards**: the profile card has no "Betta fish" line, date or footer (the social card keeps its footer); the card arrives with a brighter rising bell over a soft chord and a buzz; on the projection each carded visitor's betta swims their own steering again (`steerReplay.ts`: the steered moments only, joined up, looped; its hold and speed ease in over 6 s).
>
> v2.20 (12/11), after the 12/7 check with the professor and a senior: **phone** — the start tap also loops a silent `<audio>` (`keepAudioSession`), so the ringer switch doesn't mute the page on phones older than iOS 17's `audioSession`; while the projection dives the phone shows "diving…" typed in its box (the dots pulse); every phone text size is `calc(N * var(--type, 1))` with `--type: 1.2` on `/phone` (a fifth larger); Bettagram has no tab bar (only what does something is drawn; its + is in the top bar). **Bettagram darkens**: others' milestones (`MILESTONES`: a big number on the author's colour, "100K followers", "$8M Series A") are mixed into the feed more and more often (`feedPage`), and the 40 notices are a timeline, one each, that slides from ordinary news to numbers measuring you against others ("your post: 4 likes in 2 hours. @hana.kim's got 2,104") to being left out ("you were removed from …", "5 of your friends are at @jae's birthday right now"); no insults, only what an app can count; four banners at once; answers count on the usual axes. **Feed → water**: two ways, chosen for the room in the setup panel (`FeedExit`, `feedExit` admin command, kept across resets): `flip` (the app tips over backwards on its bottom edge, the water behind) or `cube` (the caught-up box opens into a wireframe cube and the phone moves into it, `CubeExit`); the black before the reveal is now the water (`waterVeil`). **Grid**: `go` starts the moment the placeholder breaks out (`WAKE_BEAT_MS.escape = ESCAPE_BREAK_MS`); the projection types "why not break it?" and the phones can tap at once (the "inside your grid…" line and the phone's question are gone). **Open**: steer by dragging first (tilt when the finger is off; the `drag` hint on phone and projection); meeting bubbles 1.6× and clear of the head; alike bettas that met are joined by a thread of light in both their colours that stays while the tank is open (`MeetThreads`). **Music** (`ensemble.ts`): one clock, four instruments on the same chords, growing by scene: piano over the pull back; piano + strings (violin) as the glass breaks (`escape`, `go`); piano + strings + harp + bass in the open tank (harp after 6 s, bass after 12 s); silent through the feed and while the phones look around.
>
> v2.19 (12/7): the piano moves from the phones to the projection (the room's one piano, not one per phone), a note about every 3 s, at -30 dB. Silent through the feed; it fades in (4 s) as the camera pulls back over the filling grid (born), fades out (6 s) as the phones swim into their own cells (the grid's wake), stays out until the walls are down, and fades in again for the open tank. It keeps playing underneath (`setPianoLevel` only fades it), so it comes back mid-phrase; a reset stops it. The phones keep their own sounds (taps, letters, bells, the adult's and the card's notes, bubbles).
> v2.18 (12/7): the stories open (`StoryViewer`): full screen, progress bars, face, name and "3h", the author's picture; 5s each then the next author, tap right / left to go on / back, pull down or × to close; only to look at (now the time on each counts as comparison, and the posts under it stop counting dwell). `/phone?debug=audio` shows a readout of the phone's sound (context state, the piano's loading and bars, any error) with test buttons, for checking a real phone.
>
> v2.17 (12/7): the card's profile page is drawn as a photo app's profile (dark mode, like the feed: handle, face in a story ring, counts, name, bio, Edit / Share profile, highlights, grid tabs, the betta's posts running off the screen). The social hexagon reads two ways, switched by SCORES | COUNTS on the card: the scores, or the counts behind each axis (`AXIS_COUNT`: answered, kept out, me & posts, on highlights, met, taps); the "?" explains whichever is shown. Still two slides; Save / Share hand out three PNGs (profile, scores, counts).
>
> v2.15 (12/6), after the 12/4 run-through in the room: the projection's setup is a panel `P` opens in the middle (size, position, brightness, volume, player count); prune moves to `X`, `H` and the dock under the display are gone. The phone starts on "turn your sound on / tap to dive in": that tap unlocks sound and iOS motion, then joins (the visitor's icon lands in the pool with one bell). The dive (7.8s) and the placeholder's breakout (break at 10.8s, a slower swim, a 22s beat) are 1.5× slower. In open, bettas reach 16px from the frame's edge; the console takes the phone lying flat as level and steers like a marble, and stops (asking to lay it flat) when held upright; meetings send each betta's own SNS icons up in bubbles (one growing bubble for two alike ones swimming together, a small one each otherwise). The feed lasts a minute (`FEED_MS` 60s, 40 banners). Sound: from "surf through the app!" on, the phone plays a soft real piano to the end without gaps (slow single notes about every 1.9 s, ringing into each other over Dmaj9–Bm7–Gmaj7–Asus2 with soft held low notes; Tone.js Sampler, Salamander samples C3–A5), under a hum during the feed; the phone's typed letters ring, a visitor landing in the pool rings one bell, the adult forming and the card arriving have their own notes, the phone bubbles (the original sounds) when its betta steers round or meets another, and the grid going plays one soft low chord. The escaping placeholder lingers and curves on its way and always ends square in front of a visitor's glass (the nearest closed one, else any visitor's). "look around." sits in the middle of the phone, and once the start screen has asked for motion the phones show turn/tilt icons instead of a tap. (An orthographic grid was tried on 12/6 and dropped: the depth edges collapse and the lattice all but vanishes.) The feed's posts have Instagram's like / comment / share / save row (comment = reply, share = a new `share` event), and the card's deep-water post has real bubbles.
>
> v2.14 (11/29): the card's words are in the phone's own face (system sans, like Instagram), only the date and BETTA PROJECT in mono; the growing icons are smaller; the projection's typed line sits in the middle; the landing's words fade out as they rise on the dive; the projection has no edge line.
>
> v2.13 (11/29): the growing icons circle level about the fish's vertical axis (a carousel). The landing is "Betta" and "find your social media self" (mono, white on black boxes) and the QR, no count. The card's labels are capitals (POSTS, FOLLOWERS, FOLLOWING, the six axes, BETTA PROJECT), the name and bio lowercase; bios are written in the betta's own voice.
>
> v2.12 (11/29): the growing is plain and slow (8s): up to six icons on a flat circle turning slowly, then shrinking into the middle in one move, and the adult forming slowly; no flash. The profile shows the visitor's name, and its post grid is the betta's own six pictures made on the spot (`bettaPosts.ts`).
>
> v2.11 (11/29): the dive is slower (5.2s) and never flashes white: the white room is gone once the camera is under, the water clears into the grid's empty deep, and the cages (with their fry) appear there one by one; phones ring at 20s. Cracks are drawn on the 3D glass, so they shake with their cell. "surf through the app!" and "why not break it?" ignore taps and go by themselves (5s, the question 5s after it is typed). The feed has real photos.
>
> v2.10 (11/29): the card is plainer: page 1 is only the Instagram profile, page 2 only the hexagon with its scores, a "?" for what the axes mean; no handle or labels.
>
> v2.9 (11/29): the betta grows on the phone: after the black, the visitor's own icons circle the fry, faster and closer, and sink into it; then the adult and the neon, at the same moment on the projection.
>
> v2.8 (11/29): the betta card is two pages to swipe: an Instagram-style profile (handle = the typed name, follower counts and a bio from the betta, a row of posts, what the visitor did, counted) and a six-axis social hexagon with the live betta in the middle; both are saved and shared. The feed's accounts are @handles with mixed names. The phone's loader is the typed box, looping "connecting to the tank".
>
> v2.7 (11/29): slower throughout, and the phone is called to. The input stage opens on the projection's grid of fry for 10s while phones stay black, then each phone rings like a notification; after the name, "surf through the app!". Reveal glow and hold 12s+, a slower fill (24s + 12s), and on the phone only your own cell until the fill brings the rest. The breakout cracks line by line before it gives way, with real glass sounds, and every tap on your glass cracks audibly. The wake's words are typed slowly in a black box with a white border that grows with each letter, on the projection and the phones. No neon on the phone's edges.
> Sources: pitch deck (Team3_ChaeyeonAhn_FinalProject.pdf), Notion "Final Project idea / plan" (latest), "Betta project" and "Summary" (latest wins where they overlap).
> Goal: **a skeleton demo of the full flow by 11/23.** Everything from joining to the shared tank must run end to end over sockets. Visuals can stay rough.

## 0. Decisions

| Topic | Decision |
| --- | --- |
| Betta creation input | Visitors browse a mock SNS for a minute (`FEED_MS`) after pressing OK. The existing behavioural genome determines the adult in their projection cell (§2-3). |
| Breaking the partitions | **Each cell on its own, then together.** A cell breaks at 30 taps; its betta swims out to the glass of another closed cell and its visitor helps break that one (tilting the phone picks which). The tank opens when the last cell breaks, or when the time limit runs out. |
| Fighting | **No fighting.** Bettas relate only by drifting together or keeping their distance. The genome's `aggression` axis was replaced by **`boundary`**. |
| Ending | **None for the tank.** `open` is the exhibition loop: late visitors join, and the bettas of visitors who left fade out (§1-1). **Each visitor** steers for 90s, then their phone shows a **betta card** to save or share; their betta stays in the tank. |
| 11/23 scope | Full flow skeleton. Intro video and sound are left as slots. |
| Hosting | **Cloud.** Next.js → Vercel (`betta-sigma.vercel.app`), socket server → **EC2 Seoul** (`3-37-110-43.sslip.io`, Caddy HTTPS). Railway was dropped because KAIST DNS can't resolve `*.up.railway.app`. Local dev still works (`pnpm dev`, `dev:mobile`, `dev:tunnel`). The socket URL comes from runtime env (`SOCKET_URL`). The join QR is the static `public/qr-code.svg`: regenerate it when the phone URL changes (`PUBLIC_URL` is no longer read). |
| Projection | **Fixed 1920 × 602 stage** (about 3.2 : 1). `Screen.tsx` letterboxes it into the window. `P` opens and closes a setup panel in the middle of the window (width, height, X, Y, brightness 50–200%, volume 0–150%, and the player count `online/total`), in the work's black-and-white mono style; it writes the frame's CSS variables directly, so dragging re-renders only itself. No other text, **except the wake's one typed question** (§2-3d): the only words the projection ever shows. |
| Visitor-facing copy | **English.** |

## 1. Experience flow = state machine

```
lobby ──▶ input ──▶ born ──▶ grid ──▶ open ⟲ (no end)
 (join)   (feed)    (birth)  (cages)  (one tank)
```

| stage | Projection (`/screen`) | Phone (`/phone`) | Next |
| --- | --- | --- | --- |
| `lobby` | Landing (`app/screen/Landing.tsx`): white pool room, "Betta" (mono, medium, 40px) and under it "find your social media self" (mono), each white on a black box, the line closer to the title than the QR is to it, the join QR (no count); SNS icons float on the water (§2-6). `next` dives the camera into the water | First "turn your sound on" / "tap to dive in" (`StartGate`): the tap unlocks audio and iOS motion, then joins (the icon lands with one bell, `joined(id)`: the letter bell on the visitor's own note, the same one their fry rings when its cell appears after the dive, so a room joining runs up and down). Then no words: turn the phone to look around the water; a rocking-phone icon every 3s | Admin key |
| `input` | After the dive, a room-wide lattice with one grey fry per participating phone. An action produces an icon at that fish. Each completed adult stays in its cell. | Square invitation over a full-height feed. OK starts that visitor’s 45 seconds. The finished feed stays visible. | When the connected participants finish, hold the adults in `born`. |
| `born` | Everyone is grown: grey placeholder bettas fade into every other cell while the camera pulls back to 2.2× (14s), the full grid holds (8s), then the camera eases back in | Completed visitors see their feed. Later arrivals finish their own feed. | Auto after fill + hold, or admin advance → `grid` |
| `grid` | **Wake first** (§2-3d): cells shaking as visitors look around, a grey placeholder breaking out, one small typed line. Then the same cages, no gauge (a tapping-finger icon only). Each cell cracks with taps and breaks on its own; its betta swims out to the glass of the cell its visitor helps | Wake: own cell from outside, swim in, look around, then a "why not break it?" modal whose tap is the first on the glass. Inside the cell, tap the front glass. Once out: the helped cell's glass seen from outside; tap to crack it, tilt hard (or swipe) to move to the next closed cell | Last cell broken, or the 60s grid timer (which starts at the wake's last line) |
| `open` | The grid stays as it was until the open tank has drawn its first frame, then fades away (2.2s) over it; each betta swims on from exactly where the grid showed it (in its cell, or wherever it had swum to) in one 3D tank; then, as the grid fades, the intro (`OPEN_INTRO_MS` 2.5s, nobody steers): each spreads out from where the grid left it, at its own speed and angle, curving a little (no gathering first: gathered, visitors lost sight of their own); meetings count from its end; a `tilt` icon for its first 8s (and when a betta joins); meeting bubbles (§2-4); `release` plays as the grid fades | Tilt console for 90s: lay the phone flat and tilt to steer, like a marble; a dot in a ring shows the tilt like a spirit level; held upright it stops and a large `tilt` icon asks to lay it flat. Then the betta card (Save / Share) | None (admin reset only) |

Admin keys on `/screen` (only with `?key=<ADMIN_KEY>` when the server has one; shown nowhere): `Space`/`→` next stage (in `grid`, first the wake's next beat), `Shift+Space` skip `input` to `born`, `R` reset, `X` drop disconnected phones, `P` open or close the setup panel. `main[data-stage]` carries the stage for tests.

### 1-1. Endless open: joining and leaving

- **Late visitors** get their own OK prompt and feed clock. Those seated during creation appear as fry in available cells. Visitors joining the open tank complete the feed and enter from a side edge.
- **Completion** happens in the assigned cell when the feed ends. Everyone can see an individual adult while others continue creating.
  - A late visitor who finishes with no seat has no cell to break: in `grid` they help break the others' (Helper view). Not built yet: a single cube of their own to break out of.
- **Rejoining** with the same phone identity resumes its active feed and seat during the reconnect window. Disconnected phones do not block the group from advancing.
  - Not built yet: the visual fade on the screen.
- **Admin reset**: between rounds. Reset keeps connected phones and clears what they did.

## 2. Architecture

```
 Phones ─┐                                ┌─ Projection screen (/screen)
 /phone  ├── Socket.IO ── session server ─┤
         ┘   (EC2 :4000 behind Caddy,     └─ (admin = keyboard on the screen)
              or the laptop in dev)
      Next.js on Vercel (or the laptop :3000 in dev)
      Phones that can't reach the laptop: pnpm dev:tunnel (Cloudflare quick tunnels)
```

**The server owns the session; the screen owns the physics.**

- **Server (authoritative)**: stage, players, each player's raw input and genome, each cell's taps and who is helping which cell, timers. **Genomes are computed on the server only.** A sleeping phone or a reloaded screen recovers from the next `state`.
- **Screen**: betta positions, schooling, personal space, water current, rendering. The server doesn't know positions; it only relays steering.
- **Phone**: input device. `playerId` lives in localStorage, so a reconnect returns to the same betta.

The server runs with Node 24 type stripping (`node server/index.ts`). It imports `lib/protocol.ts`, `lib/genome.ts`, `lib/stats.ts`, `lib/gridLayout.ts` and `lib/lan.ts` at runtime, so those use `.ts` import paths (`allowImportingTsExtensions`) and only erasable TypeScript (no enums).

### 2-1. `Genome`

Five axes, all from the feed (`genomeFromFeed`, server only).

```ts
type Genome = {
  hue: number;          // 0–1 body colour = warmth: cold blue → violet → warm red-orange
  saturation: number;   // 0–1 colour strength: always 1, every betta vivid
  finLength: number;    // 0–1 fins flaring = comparing with others and showing off
  boundary: number;     // 0–1 personal space radius (partitioned tank)
  sociability: number;  // 0–1 pull toward similar bettas
};
```

`genomeDistance` (used for schooling) looks at all five. Mode B's extra axes (markings, reactivity, glide) went with it; the fish use their middle values.

### 2-3. Creating a betta in its cell

The phone shows a full-height mock SNS feed (Bettagram, dark mode; see v2.16 above). A square white-outlined dialog says **Do whatever you want!** and offers **OK**. Until the visitor accepts, the feed is inert and the server clock, dwell measurements and notification schedule have yet to start. Each visitor gets the full minute.

The server keeps each visitor’s seat, start time and feed events for the round. An accepted action is attributed to the player bound to that socket. Passive dwell and unattended notices still contribute to the five genome axes below. A screen joining mid-round reconstructs the fish from the current state and displays subsequent reactions live.

| Axis | Behaviour observed |
| --- | --- |
| `hue` | the card's **warmth** (`lib/stats.ts` `feedAxes`): friends answered vs let go, or joining in on a `hate` post (liked, shared, commented); 0 blue (0.62) → ½ violet → 1 red-orange (0.05) |
| `saturation` | always 1: every betta vivid, whatever it did (white bettas stay white) |
| `finLength` | the card's **comparison** (seconds on `brag` posts and on stories, likes and opens there) 60%, **visibility** (opening `self` notifications) 40% |
| `boundary` | declining or ignoring `stranger` requests vs accepting |
| `sociability` | answering `friend` notifications vs ignoring everything |

### 2-3b. Projection rendering rules

1. Reveal the full cage lattice as the camera finishes entering the water. Draw the empty cages too. Reserve one front cell per participant and put one neutral-grey fry at 30% of adult length inside it, including while their OK prompt is open.
2. Render an interaction at the acting fish’s position (`GridReaction.tsx`). Use the matching cut-out from the landing pool’s icon set, small (15% of a cell), preserve its aspect ratio and keep it facing the audience. It pops out and drifts up like a bubble (42px/s, swaying) all the way out of the top of the frame, toward the surface; it never fades in place.
3. Map likes to hearts, positive interest to a happy face, replies to messages and posts to share icons. An explicit rejection or dismissal uses its corresponding negative expression. **Just scrolling counts too**: dwell samples show a blank face (`serious`), at most one per 1.8s per visitor (server-side). Expired notifications have no visual effect. At most 240 icons at once; old reactions are discarded on a reset.
4. At completion, apply the genome computed from the visitor’s feed and ease from fry size and grey colour to the full adult over about one second. Keep the same fish identity and cell throughout. The phone can observe the finished feed until the group enters the wall-breaking stage.

### 2-3c. grid · open

- **Visual**: the bettas are 3D (`BettaModel`, procedural mesh in `bettaMesh.ts`, UV atlas texture `/betta-uv.webp`, `bettaMaterial.ts`). The water is a shader of moving surfaces and scattered light (`PaintedWater`, `waterSurfaces.ts`; the modelled light shafts were removed 11/21), the same "bottomless ocean" across born, grid and open. The SVG `BettaShape` remains as a fallback without WebGL.
- **Inside the cell, on the phone** (`app/phone/Cell.tsx`, `GridTank` `pov`, `useDeviceLook.ts`): while the walls can be pushed, the phone renders the same lattice and occupied slots from inside its own cell, without its own fish. The betta faces **out of the grid, toward the room**, so turning the phone right looks toward −x: the cells to its left on the projection, as a fish looking back at the room would see them. Yaw is a full turn (behind it, the grid goes on), pitch ±70°, both relative to how the phone was held at first; without a sensor (desktop, plain http) dragging looks around. The water shader follows the turning camera (`PaintedWater` `followCamera`), so the sea continues all round.
- **born · the fill** (`GridTank` `buildGrid`, `GridFillerFish`, `ProjectionCamera`): once every betta is an adult (see §2-3d: the room waits only for feeds started within `START_WINDOW_MS`), the server sets `fillAt` and the deadline `fillAt + FILL_MS (24s) + FILL_HOLD_MS (12s)`. Placeholders fade into the empty cells in view first, then the camera pulls back to 2.2× and each cube fills as it comes into frame (their cage lines fade in with them; the cages near the resting frame are there from the start). After the hold the camera eases back in for `grid`.
- **Grid, cell by cell** (server `breakCell`, `GridTank` `FreeBetta`, `app/phone/Helper.tsx`): each grown betta with a seat has a cell to break at `TAPS_PER_PLAYER` (30) taps; no leak. A tap goes to the visitor's own glass, or once they are out (`broken`, or a late visitor with no seat) to the cell they are `helping`. On a break the server points the owner and that cell's helpers at the nearest closed cell. On the projection a broken cell loses its front edges and cracks, and its betta swims out to a spot in front of the helped cell's glass (`helperSpot`, spread by id). On the phone, the Helper view looks at the helped cell from outside (with its cracks); a hard tilt (60% of the range, re-armed when level) or a swipe moves to the nearest closed cell that way (`help { slot }`), and chevrons show where there is one. The tank opens when the last cell breaks, or after 60s.
- **Icons, not words** (`app/_components/Hint.tsx`): a white-line icon fades in every 3s and acts out what to do: `turn` (phone rocking: lobby, inside the cell, the wake's look on the projection), `tap` (finger: grid, phone and projection), `steer` (dot circling a ring: open on the projection). An icon shows only while its action is due. The wake's words are the one exception (§2-3d).
- **open** (`Open.tsx`, `WaterTank.tsx`, `waterCurrent.ts`, `app/phone/controls/TiltConsole.tsx`, `app/phone/useTilt.ts`): **the handoff**: `Screen.tsx` keeps the same grid element (same canvas, nothing reloads) over the open tank. The grid's freed bettas write where they show on the projection and how big into a shared map (`GridHandoff`); the open tank starts each betta there (or at its cell's centre), at the depth that keeps its size, and holds everyone still until it has drawn its first frames (`onReady`). Only then does the grid drop its water, its bettas fade out (0.7s) over their open-tank copies and its cages fade away (2.2s), so nothing jumps back to its cell. **The intro** (`OPEN_INTRO_MS`, 2.5s from the tank's first frame, as the grid fades): no steering; each betta leaves the middle of where they all are on the projection along its own line (±0.5 rad, speed ±40%, turning up to 0.6 rad/s, flatter up and down), slowing to 30% so it hands over to its own swimming; alike ones don't pull together meanwhile; the phones' consoles stay dim until it ends, and `openUntil` counts OPEN_MS from there. **Wakes** (`waterCurrent.ts`) are `WAKE_SCALE` (1.4×) their first tuning: wider and longer, pushing the other bettas harder, and their traces drawn thicker. **Tilt steering** (`useTilt({ flat: true })`): level is always the phone lying flat, screen to the ceiling, whatever the pose at the start; it steers like a marble on the screen: right edge down → right, top edge down → up, full at 20°, dead zone 8%. Held more than 55° off flat it reads as upright (until laid back under 50°): no steering, the level dims and a large `tilt` icon asks to lay it flat. `useTilt` reads the direction of "up" in the phone's frame (not raw beta/gamma, which flip when upright). The console shows a dot in a ring like a spirit level, and the chevron on the side it leans to lights up; without a sensor, dragging the ring steers. −1…1 at ~20Hz, the strongest force. Late bettas enter from a side edge.
- **Betta card** (`app/phone/card/`): 90s after a visitor enters `open` (`openUntil`), the tilt console is replaced by their card: two 1080 × 1350 pages to swipe between (scroll snap, two dots). A hidden canvas renders the betta once (`CardSnapshot`); `composeCard.ts` draws both pages and the phone shows those pictures, so the screen and the saved PNGs match. Pages are redrawn when the numbers change (meetings keep counting while the betta swims). Meanwhile on the projection their betta swims their own steering again (`steerReplay.ts`), easing in over 6s.
  - **profile**, the Instagram profile and nothing else, filling the frame (no date or footer): the betta in a ring as the avatar; posts / followers / following (`lib/stats.ts` `followCounts`: following grows with sociability, likes and meetings, followers with sociability, fin length, meetings and posts, ±10–15% per betta); the name the visitor typed before the feed, as typed, and a one-line bio in the betta's own voice, the line someone like that would write (`bio`: from the most marked of the six social axes, whichever way it leans); a 3 × 2 grid of the betta's own posts, made on the spot from its picture and hue (`bettaPosts.ts`: selfie, close-up, with its mirror image, small in the deep, pop art, silhouette at sunset). No handle and no page labels.
  - **social**: the six social axes as a hexagon with the live betta in the middle and each axis's score (out of 100) big at its corner, its name under it. A "?" on the card (not in the PNG) opens what each axis means (`AXIS_MEANING`). Each axis reads a different part of what the visitor did, so none moves with another by construction (`socialAxes`): **warmth** (friends' notices answered vs let go or joining in on a `hate` post: a like, share or comment there is never counted as a plain like), **guard** (strangers kept out vs let in), **visibility** (news about themselves opened, posts made), **comparison** (attention on brag posts, and seconds on stories), **contact** (meetings in the open tank), **drive** (taps on glass in the grid).
  - Layout: the dots sit right under the card; Save / Share at the bottom, with the same margin below them as above the card.
  - **Where the numbers come from** (`PlayerView.stats`, `BettaStats`): the feed's counts once it ends (`feedStats`; a post coming into view for the first time logs a `scroll` event), taps per tapper in `grid`, the break order (`breakCell`), and meetings: the admin projection reports each `bump`/`near` in the open tank (`encounters.ts`) with `met`, which counts for both bettas.
  - Save downloads both PNGs; Share sends both with the Web Share API (on iOS Save also goes through the share sheet, which has "Save Image").

### 2-3d. The reveal and the wake: a reason to break the grid

The phone and the projection keep one timeline. **Every word is lowercase**, and words only explain: an action's icon appears only when that action is due.

**Before the feed** (`FakeFeed`): as `input` begins (`SessionState.stageAt`), the projection dives in (`WATER_ENTRY_MS` 7.8s); from `DIVE_REVEAL_MS` its water clears into the grid's empty deep and the cages appear there one by one, front first, each visitor's fry with its cage (`GridTank` `buildStart`, the lattice's `build` delays). The phones stay black, with "diving…" typed in the middle (typed, erased and typed again, as the loading motion), for `CALL_MS` (20s). Then each phone rings like a notification (`notify()`, two bright FM notes, and a vibration) and asks "what is your name?" (kept on the phone, `localStorage`); then "surf through the app!", which ignores taps and goes by itself after `MODAL_HOLD_MS` (5s); the minute starts then. Notifications use the name (`NOTICES` `{name}`, `personalize()`). The feed scrolls through 45 posts, 10 milestone photos and 3 hate posts, each page in an order of its own (`feedPage`), the inserts closer and closer together; everyday posts show cruel comments under the caption; the 40 notices come in their order, darkening over the minute, and a post of the visitor's own brings `HATE_REPLIES`. Late arrivals get the name at once.

**The reveal, per visitor** (`PlayerView.revealAt`, set by the server when the feed ends):

| time | Phone | Projection |
| --- | --- | --- |
| feed ends | "you’re all caught up!" over the feed, at once (a modal that can't be closed) | their fry, still grey |
| + 1.5s | the feed leaves for the deep water (`CubeExit`, 2.1s: the box becoming the back of their cell, seen straight on, the app fading over 0.65s); then the water clears (0.7s) to their cell, which has waited under the feed since it ended | |
| + `DARK_MS` (4s) = `revealAt` | their own cell from outside, alone (no other cage or fish yet), the grey fry in it. Up to six of the icons their feed gave (`growIcons`: likes → heart, opened → happy, replies → message, posts → share, strangers kept out → mad, × pressed → sad, scrolling → serious) fade in on a level circle about the fry's vertical axis and turn slowly, passing in front of it and behind; for the last 3s they shrink into the middle in one move (`GrowOrbit`) | the same, small, in their cell |
| + `GROW_MS` (8s) | the icons have gone into the fry; it slowly becomes the adult (a few seconds), and the cube's every edge glows in their neon colour for `REVEAL_GLOW_MS` (12s) (`PlayerView.neon`, picked by the server as the feed ends: the hue, in 5° steps, farthest from every neon given out this round, a neon counting for more the more alike that betta's body colour is, two white ones alike; it never changes after) | the same moment: the adult, its cube's every edge in the same neon (`neonColor`: by seat, golden-ratio hues from a start the round picks, so no two match) |

The room moves on to `born` `REVEAL_HOLD_MS` (15.5s) after the last betta has grown (`revealAt + GROW_MS`): never before every neon has faded out (`REVEAL_GLOW_MS` 12s, then gone within `NEON_FADE_MS` 3s), with half a second to spare. A betta grown at once glows from that moment like everyone's. It waits only for the visitors here who started their feed within `START_WINDOW_MS` (30s) of the call (or for everyone here, once all have started); the moment the last of their bettas is an adult, everyone else grows up at once (`finishFeed(…, true)`: a dropped phone, a late start cut short, a phone that never started), from what they did by then or white, so from the pull back on the room goes together. Phones keep their cell from outside through `born`, and the fill comes in around it on the projection's clock (`fillAt`): the neighbouring cages and placeholders fade in at the same moments, the other visitors' cells with it.

**The wake, at the start of `grid`** (`SessionState.wake`, beats `WAKE_BEATS`, timings `WAKE_BEAT_MS`, server tick; `Space` steps them):

| beat | Projection | Phone | Ends |
| --- | --- | --- | --- |
| `enter` | camera back in from `born` | its cell from outside, then (after 2.5s) the camera swims in through the glass and turns round to face the room (`PovCamera` `enterAt`); the look recentres there | 10s |
| `look` | `turn` icon. Each cell shakes as its visitor turns (`look` relay → `VisitorCell` spring, ±6% of a cell, the way the fish turned); a hard turn creaks. The view trembles with the room's pressure; a pressure drone (`03-pressure.mp3`) swells | "look around." (typed in its box, then gone), `turn` icon; turning sends `look` (~10Hz). After `LOOK_CRACK_DEG` (240°) of looking around, the glass cracks by itself the moment the visitor faces it again (`stirred`, `STIR_TAPS` = one crack line), with a tick and a vibration | ≥ `LOOK_PRESSURE` (half) of the seated, connected visitors cracked and ≥ `LOOK_MIN_MS` (16s), or `LOOK_MAX_MS` (30s) |
| `escape` | the empty front cell nearest the middle cracks line by line (`ESCAPE_CRACKS_MS`: six cracks over 5.6s, coming faster and faster, each a little louder), then at `ESCAPE_BREAK_MS` (6s) gives way (shatter, its front edges go), and its grey placeholder (`Escape`, a `FreeBetta` drawn grey, `ESCAPE_SLOWER` 1.5× slower, lingering: its goal wanders in slow loops that narrow onto the glass over `LINGER_S` 8s) swims to the glass of the nearest closed visitor cell (else the nearest visitor cell at all), square in front of it, and stays there as the example | the same breakout, from inside the cell: every phone builds every front cell, so the visitor it swims to sees it arrive at their glass | `ESCAPE_BREAK_MS` (6s): it ends as the glass gives way |
| `go` | the placeholder swims on to the glass; "why not break it?" typed small in the middle of the projection (190ms a letter, after 1.2s), then the `tap` icon; the line holds 8s | no icon; "why not break it?" typed in the middle with the projection's (same clock, thud a letter), held 5s; a tap, a shake (`useShake`) or looking around (every `LOOK_PUSH_DEG`, 60°, counted on the server) pushes the glass at once | pushes count from the start of `go`; the `GRID_MS` deadline starts there |

- **Sound** (`app/_components/chimes.ts`, Tone.js on the page's shared `AudioContext`): each typed letter is a soft FM bell, low (C4–C5, the last G3) and through a 1.3kHz low-pass; glass cracks (a snap of high-passed noise, a run of clicks, the pane ringing), the shatter (burst, thump, then shards for 1.5s), the creak and the phone's notification are synthesised too. `useWakeAudio.ts` runs the drone and the projection's cracks. On the phone each tap on the glass cracks (louder as it goes) and the glass giving way shatters; the adult forming plays `bloom` and the card arriving `cardIn` (the notification's bright bell rising A–C#–E–A over a soft chord, a high glint, and a buzz). As the grid fades over the open tank the projection plays `release`: one low, soft chord that breathes in and fades (about 3 s).
- **Typed lines** (`Subtitle`): black box, white 1px border, mono; it starts as the caret and grows letter by letter from the finished line's left edge. Projection: "why not break it?" in the middle. Phone: "look around." and "diving…" in the middle; the phone's letters ring like the projection's (the "connecting to the tank" loader stays silent).
- **Phone modals** (`WakeModal`): `caught`, `diving` (the typed box on black), `surf`, mono 14px (× `--type`).
- Late visitors with no cell (Helper) see the breakout; their taps (and shakes) also wait for `go`. The Helper shows no icon either.

### 2-4. Behaviour in open (built)

- Steering: velocity is pulled toward the phone's tilt direction (lying flat = level, like a marble; §2-3c open).
- Wander when not steered; `reactivity` makes it turn more often, `glide` makes it wider.
- Personal space radius = `70 + boundary × 160` px (3D distance). Others inside it get pushed away, harder for high `boundary`.
- Schooling: within 480px, bettas with `genomeDistance < 0.7` attract and match velocity, scaled by `sociability`.
- Walls: each fish's body (as projected) stays 16px (`MARGIN`) inside the frame at any depth (`tankLimits`, so deeper fish may go further out in the tank). A soft push starts 80px inside that while wandering, only 14px while steered, so a visitor reaches the edge. Each betta keeps a preferred depth. A shared water current, stirred by the swimmers, carries everyone.
- No fighting, no collisions as drama.
- **Colour on meeting** (`encounters.ts`, `takeOn`/`meet`): any meeting (drifting within 220 or colliding) leaves a vivid patch of each other's colour at once (saturation ≥ 0.9, fades in over 0.7s). (A burst of coloured wake at the meeting point was tried and removed: it read as fireworks. The wakes keep their softer 11/28 look.) Swimming together adds another patch every 3.5s and grows that partner's patches (up to 2.3×). Up to 12 patches; a full fish loses its oldest. Visual only, genome unchanged.
- **Meeting bubbles** (`meetBubbles.ts`): each meeting also sends the bettas' own SNS icons (`growIcons`) up in clear bubbles. Two alike (`genomeDistance < 0.7`): one bubble between them with an icon from each; while they swim together it follows them, grows (48 → 128px) and takes another icon every 2.2s (up to 6); when they part it floats up and fades. Two unlike: a small bubble each, one icon, rising and fading; they never merge. At most 12 on screen. Each phone also bubbles (the server relays `met` to both).

### 2-5. Socket protocol (`lib/protocol.ts`)

| Direction | Event | Payload |
| --- | --- | --- |
| phone → server | `hello` | `{ role: "phone", room, playerId }` |
| phone → server | `feed` | `{ roundId, events, start?, done? }` |
| server → screen | `reaction` | `{ roundId, playerId, kind }` for a deliberate SNS action |
| phone → server | `effort` | `{ amount }` (clamped to 0–3): own cell, or the helped one once out |
| phone → server | `help` | `{ slot }`: once out, crack this closed cell instead |
| phone → server → screen | `steer` | `{ x, y }`, relayed with `playerId`; server only relays |
| phone → server → screen | `look` | `{ yaw, pitch }` (degrees, useDeviceLook) from inside a closed cell in `grid`, relayed with `playerId`; during the wake's `look`/`escape` the server also adds it up and cracks the glass (§2-3d) |
| screen → server | `met` | `{ a, b }` player ids: two bettas met in the open tank (bump or near); admin screens only, counted on both for the card |
| server → phone | `met` | `{ with }`: to both phones of a pair that met, for a bubble |
| screen → server | `hello` | `{ role: "screen", room, adminKey? }` |
| screen → server | `admin` | `next` / `goto` / `reset` / `prune` |
| server → all | `state` | `SessionState`: `{ roundId, serverNow, room, stage, players[], effort{total, threshold}, deadline, fillAt, gridSize, wake }`; `wake` = `{ beat, at, pressure }` in `grid`, else null (throttled to 100ms) |
| server → phone | `rejected` | `{ reason }` (wrong room) |

- `players[]`: `{ id, connected, phase, feedStartedAt, done, genome, released, slot, openUntil, effort, broken, helping, stirred, revealAt }`. `effort` = taps on that player's cell (from anyone); `effort.total/threshold` in `SessionState` sum the cells.
- The server supplies `serverNow` and each player’s `feedStartedAt` so a phone can resume its own clock. `gridSize` controls the front lattice capacity. `fillAt` is the born stage's fill clock (server epoch; the screen subtracts its clock offset), null in every other stage.
- `phase`: `waiting` / `input` / `caged` / `free` / `fading`. Players can be in different phases because of late joiners.

### 2-6. Lobby: SNS icons on the water (planned 11/27)

The landing pool has thin picture panels floating on its surface (`public/surface-icons/`, cut from the 1x icon set: white background removed, outlines and fills kept). **Ambient** icons (30 at start: heart, happy, laugh, share, message, mad, sad, serious) are decoration. **Each joined player** adds a person icon that drops in from above the frame, splashes into the water (rings spread on the waves), bobs back up and then drifts with the rest. It never fades.

- **Render**: each picture stacked 7 times through a thin depth (10% of its height; the layers behind the front are its darker edge), in the entry Canvas, mostly facing the camera (±15° yaw plus a slow sway). The camera is the shader's: `eye`, pitch (incl. the `-0.32·sin(π·move)` dip) and ray scale move out of the GLSL into `waterEntry.ts` (`entryCamera(diveProgress)`, printed into the GLSL as float literals), and the three camera copies them every frame in `useFrame` with a custom projection matrix (half-tan 1.35 × 0.62). Set it per frame: R3F rewrites the projection on resize.
- **Stretch**: the shader's rays span 2.7 × 1.24 (2.18:1) over a 1920 × 602 frame (3.19:1), so the whole pool is drawn ~1.47× wider than true. The matched camera stretches the icons the same way; each panel is scaled `x × (2.7/1.24) / (STAGE_W/STAGE_H)` (≈0.68) so hearts stay heart-shaped while their positions still land on the water.
- **Waves on the GPU**: split `wsHash`, `wsNoise`, `wsRoof` out of `waterSurfaces` into their own chunk (`waterSurfaces` includes it). The rest of `waterSurfaces` uses `fwidth`, which doesn't exist in a vertex shader. Vertex: lift each icon to `wsRoof` at its anchor and tilt it by the broad slope (clamped to ±0.3 rad). Fragment: below the local `wsRoof` → water tint and fade, thin meniscus line at contact. Not a JS port: `wsHash` (`fract(sin)`) differs between GPU float32 and CPU float64, so icons would sit off the visible waves. The icons read the **same `waterTime` uniform** as `EntryWater` (it caps delta and freezes under reduced motion), not a clock of their own.
- **Colour**: the pictures are sampled with no colour space and written raw like the water shader (no tone mapping), so they show as drawn.
- **Motion**: each icon drifts on its own slowly turning current inside the visible water and rocks a little; soft repulsion keeps them apart, and each one starts at the most open of 12 random spots. Baseline = the first `SessionState` that arrives after mount (state comes after the socket connects), and those ids start on the surface. A later new `player.id` falls from 2.6 above the water (gravity 7, tumbling a little), keeps a third of its speed as it hits, plunges under and springs back to float; a splash (`splashMaterial`: two rings and foam on the same wave surface, 1.7s) starts where it lands. **Leaving**: the server deletes a lobby player on disconnect (no genome yet), so `connected: false` never happens here. The client keeps a vanished id's icon half-sunk for 60s instead; if the id comes back (same `playerId` from localStorage) it rises back to the surface, otherwise it sinks away. The count under the QR is `players.length` and drops at once. Dive: the icons stay where they float and only the camera moves, so they slide up out of the frame as it goes down; once the dive ends they are no longer drawn. Reduced motion: placed, no drift or rise; `invalidate()` on every players change, since the demand frameloop doesn't tick then.
- **Capacity**: the water is the bottom ~148px of the frame (far wall at y ≈ 454px, near edge z ≈ 0.19). A 0.15-tall panel at the far wall is ~24px. 30 ambient + up to ~40 players is tight; tune ambient size and count if player icons get lost. The canvas sits above the DOM (`.ocean` z-index 1), but the QR and count end around y ≈ 295px, clear of the water.
- **Files**: `waterEntry.ts` (camera), `waterSurfaces.ts` (roof chunk split), `entryWaterShader.ts` (uses both), `PaintedWater.tsx` (shared dive progress and `waterTime`, `floaters` prop on `WaterBackdrop`), new `SurfaceIcons.tsx`, `surfaceIconImages.ts`, `surfaceIconMaterial.ts`, `Screen.tsx` + `Landing.tsx/.css` (count). No server or protocol change.
- **Not covered**: icons don't show in the water's reflection (a mirrored fake copy could come later). Without WebGL there are no icons; the count still shows.

## 3. Files

```
app/
  page.tsx                   landing: just the links to /phone and /screen over the water
  _components/               BettaShape (SVG fallback), ExhibitionBetta (cover), PaintedWater + water shaders, Hint (icons),
                             waterEntry (entry camera, shared by shader and icons), entryWaterShader (pool + dive),
                             SurfaceIcons + surfaceIconImages + surfaceIconMaterial (lobby icons on the water)
  screen/
    page.tsx  Screen.tsx     projection, admin keys, player count
    Landing.tsx              lobby: title, join QR, joined count over the pool room
    ProjectionControls.tsx   projection size calibration
    scenes/                  Grid (input, born, grid), GridTank, GridFillerFish, GridReaction, cracks, Open (+ WaterTank),
                             BettaCanvas, BettaModel, bettaMesh, bettaMaterial,
                             gridLayout, waterCurrent, swimmingPitch, steerReplay (carded bettas swim their steering)
  phone/
    page.tsx  Phone.tsx      phone UI switch by stage/phase
    BettaPreview(.Scene)     reusable 3D betta preview
    LookAround.tsx           lobby: look around the water by turning the phone
    modes/FakeFeed.tsx       creation and completed feed, with a personal OK start
    Cell.tsx                 grid: inside my cell (first person), until it breaks
    Helper.tsx               grid, once out: the helped cell from outside; tilt/swipe picks it
    useDeviceLook.ts         orientation sensor → yaw/pitch, drag fallback, taps
    useTilt.ts               tilt from a resting pose → x/y −1…1 (Helper, TiltConsole)
    useShake.ts              a shake as a push on the glass (Cell, Helper)
    controls/                TiltConsole (open: tilt to steer)
    card/                    BettaCard, CardSnapshot, composeCard (two pages), traits (end of open)
  lib/stats.ts               card numbers: feedStats, socialAxes, followCounts, bio
lib/
  protocol.ts                events and state types (server + pages)
  genome.ts                  A/B → Genome, distance (runs on the server)
  feed.ts                    feed posts, milestones, hate posts and comments, notifications (images: docs/feed-images.md)
  gridLayout.ts              stage size + grid cells (screen and server)
  playerId.ts  lan.ts
hooks/useBetta.ts            socket connect + state subscription
server/
  index.ts                   Socket.IO session server, stage machine
  ec2/setup.sh               one-time EC2 setup
scripts/
  deploy-server.sh           pnpm deploy:server
  dev-tunnel.mjs             pnpm dev:tunnel
```

`public/surface-icons/` holds the icon pictures (cut from the 1x icon set, background removed).

Not created yet: `scripts/bots.ts` (N fake phones for a 15–20 person test alone).

## 4. Schedule (11/18 → 11/23)

| Date | Work | Status |
| --- | --- | --- |
| 11/19 | protocol, server stage machine, room code, dev scripts; Mode A v0; born; grid + open v0; Vercel + EC2 deploy | Done |
| 11/20 | Mode B dial pad, 3D wide-angle grid, phone preview matching the screen betta | Done |
| 11/21 | 3D bettas in all stages, shader water, English copy, plan v2; Mode A redesign (growing betta, bubbles), random cells + placeholder fill, betta card | Done |
| 11/22 | First-person cell view on the phone, icon hints, camera pull-back fill, card polish, Mode B removed; real-device check of the feed, motion access and the card (iOS share sheet) | In progress |
| 11/23 | `bots.ts` with 15–20 phones, real iOS and Android devices, leave → fade, repeated resets | Demo: repeated rounds without breaks |
| 11/27 | Landing page (title, small QR, joined count), SNS icons floating on the lobby water with the dive, review fixes (projection outline above the entry layer, lobby before the first snapshot) | Done |
| 11/29 | Creation on the projection (Codex); landing drop + splash, rising reactions incl. scrolling, fill restored, cell-by-cell breaking with helpers (no gauge), seamless grid → open handoff, tilt steering, colour on any meeting. Deployed (EC2 + Vercel, `52421e9`) | Done (headless check; real phones not yet) |

If time runs short, drop in this order: late-joiner single cube (join only in the lobby instead) → number of axes the feed covers.

## 5. Risks / notes

- **Networks**
  - Campus Wi‑Fi blocks device-to-device traffic (AP isolation, confirmed 11/18). An iPhone hotspot doesn't work either (IPv6-only; the laptop gets a fake IPv4 `192.0.0.2` via clat46).
  - With the cloud deploy, phones only need internet. For local tests: `pnpm dev:tunnel` (two Cloudflare quick tunnels, new URLs every run, open to anyone who knows them), or an Android hotspot / travel router.
  - `dev:mobile` uses a self-signed cert: each phone has to open `:3000` and `:4000` once and pass the warning.
- **Server redeploy = session reset.** State is in memory only; don't redeploy during the exhibition.
- **Room code and admin key**: the server rejects other rooms; admin commands need `ADMIN_KEY` (`/screen?key=…`). Without it the screen is read-only. CORS allows only `ALLOWED_ORIGINS` (the Vercel URL).
- **Sound files** (`public/audio`): `phone/feed-pad` (64s loop, rendered offline on 12/6) was the feed's hum; since 12/11 the phone plays no background music at all (only its one-shot sounds), so it is unused. The projection's music (`app/_components/ensemble.ts`, driven by scene in `Screen.tsx`: `startEnsemble` / `setLevels` / `stopEnsemble`) is four Tone.js `Sampler`s on one clock: `piano/` holds twelve Salamander Grand Piano samples (C3–A5; Alexander Holm, **CC-BY 3.0**, from tonejs.github.io/audio/salamander); `strings/` (violin, G3–G5), `harp/` (C3–E5) and `bass/` (contrabass, G1–A2) come from nbrosowsky/tonejs-instruments (**CC-BY 3.0**; recorded for VSO2). Bubbles everywhere are the original two (`bubble-cluster`, `bubble-gulp`, and their `-phone` octave-up renders): six DSP bubbles were tried on 12/6 and dropped. The ambient `01…10` in `ambient/` (other than 03 and 09) are unused.
- **Load**: `state` is broadcast at most every 100ms. Each 3D betta is its own mesh; check frame rate on the projection machine with 20+ bettas.
- **Orientation sensor** (looking around in the lobby and the cell, picking a cell in the Helper view, steering in open) needs HTTPS (the Vercel URL; not the LAN `http://` dev URL) and, on iOS, a tap to grant motion access: the start screen's tap asks (`motion.ts`), before any page that listens mounts (a listener added before the grant can stay silent until a reload: the likely cause of the 12/4 iPhone whose water didn't move). The old ask-on-first-tap stays as a fallback; the tilt console shows a tap icon until the sensor speaks. Tilt steering and the Helper's tilt thresholds (24° full range, 60% to move a cell) are untested on real phones. Check on real devices, along with the frame rate of the cell view (hundreds of placeholder cubes + every visitor's betta) on mid-range phones.
- **Haptics**: `navigator.vibrate` works on Android Chrome only.
- **Next 16.4.3 security notice**: check for a patch release before the exhibition.
- **R3F copies shader uniforms.** `<shaderMaterial uniforms={u}>` copies each entry into the material's own objects (R3F `applyProps`), so mutating `u` afterwards changes nothing on that material. `EntryWater` keeps one shared clock (`waterTime`, `diveProgress`), updates it first each frame, and copies it into the pool material; the icon materials are built with `new ShaderMaterial` and hold the clock's objects directly. Sharing the prop object instead left the icons frozen at time 0 and never diving (fixed 11/27).

## 6. Backlog after the demo

- Intro video (polish the existing video 1 with AI)
- Sound: Tone.js ambience (low hum, neutral) + bubble samples with PitchShift/Distortion, different per genome
- Water affecting behaviour: rules where the space changes how bettas move
- Labyrinth organ: rising to the surface to breathe = "stepping off the network"
- Running totals: "today this tank holds n% of this kind of betta" (no ending, a quiet corner display)
- Projection mapping (see ID412 W3 experiment)

## 7. Open decisions

- [x] **Mode A redesign**: the betta grows above the feed; bubbles carry each action to it (§2-3)
- [ ] Feed copy; whether 30 banners over 45s feels right
- [ ] Card wording (`lib/stats.ts` bios, `composeCard.ts` labels), the axis scales, and whether the 90s in open is the right length
- [ ] Effort threshold, timeout, fade time: settle by running it with real people
- [ ] Exhibition date, projector resolution and aspect, expected maximum visitors
- [ ] Connection on the exhibition day: cloud (current) vs local router fallback
- [x] Tilt steering, held flat, in `open` (TiltConsole): done 12/6 (marble-style, upright stops). Still open: the same for when a visitor is out of their cell and moves between closed cells (Helper), take the phone lying flat (level) as neutral and make steering easier from there
- [ ] Looking around, held upright: inside the cell (the wake's look and after), take the phone held upright as neutral and make looking around easier from there
- [x] Phone → laptop on the demo Wi‑Fi: doesn't work → cloud deploy / `dev:tunnel`
- [x] Cloud move: done 11/19 (Vercel + EC2)
