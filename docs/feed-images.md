# Bettagram images to make (handoff)

These are the fake feed's own pictures (`lib/feed.ts`). All of m1–m16 and h1–h9 were generated on 12/11 with Figma's image generation (gpt-image-2.5-flare, in the Figma file "Bettagram feed photos") from the prompts below, and resized to 900×675 WebP; regenerate one by its row if it needs changing. Until a file exists, the feed shows a grey placeholder with the picture's id and description (`FeedPhoto` in `app/phone/modes/feed/PostView.tsx`).

## Files

- Path: `public/feed-photos/{id}.webp`. Drop each file in and it shows; no code change is needed.
- Size: 900×675 (4:3), WebP at quality about 80, sRGB.
- Look: like the existing `p1`–`p45`. A real photo taken on a phone, natural light, slightly imperfect framing, no text overlays unless the description asks for them, no watermarks.
- The alt text for each id is in `app/phone/modes/feedPhotos.ts`. Keep the two in step if a description changes.

## Milestones (others' achievements, tag `brag`)

These are meant to make the visitor feel behind. They should be specific and believable, and read as someone's proud post, not an ad.

| id | author | caption | picture |
|---|---|---|---|
| m1 | jae | 1st place out of 212 teams. 48 hours, zero sleep. | A team of four students on a stage holding an oversized check for first place at a hackathon, confetti in the air. |
| m2 | olivia.j | Full scholarship, all four years. Mom cried. | A scholarship certificate in a navy folder on a desk, beside an acceptance letter with a gold seal. |
| m3 | minjun.c | Paper accepted. First author, first try. | A laptop screen showing an email titled "Decision: Accept" for a research paper, in a dark room. |
| m4 | yuna.park | Grand prize at the national design awards. | A glass trophy and a framed award certificate on a stage, under a spotlight. |
| m5 | daniel.ok | Day one. Badge picked up. | A new employee badge on a lanyard, held up in a bright tech office lobby. |
| m6 | kelly.moore | Married my best friend. | A bride and groom under a white flower arch, guests throwing petals. |
| m7 | luna.gram | Little treat for myself. | Designer shopping bags lined up on a marble counter in a luxury boutique. |
| m8 | sam.carter | Picked her up today. | A hand holding a luxury car key in front of a brand-new sports car in a showroom. |
| m9 | hana.kim | Gave my first keynote. 2,000 people. | A young woman speaking on a big conference stage, her name on the screen behind her, a full hall in front. |
| m10 | rio | We raised our seed round. $3M. | A startup team cheering with champagne in an office, "SEED ROUND" written on a whiteboard. |

Money, shown off as if it were nothing (also `brag`):

| id | author | caption | picture |
|---|---|---|---|
| m11 | daniel.ok | Didn't even want it. They had one left. | A wrist wearing a gold luxury watch resting on the steering wheel of an expensive car, city lights outside. |
| m12 | yuna.park | Upgraded again 🥂 they know me by now | A wide business-class seat on a plane, a glass of champagne on the armrest, the window showing clouds. |
| m13 | luna.gram | New place. The view never gets old. | A penthouse living room at night, floor-to-ceiling windows over a glittering skyline, a woman's silhouette holding a wine glass. |
| m14 | jae | Dinner for two. Worth every cent. | An omakase counter with a long itemized receipt laid next to the last plate; the total, $1,240, is legible. |
| m15 | olivia.j | Spent my whole bonus lol no regrets | A bed covered in designer shopping bags and boxes, tissue paper spilling out, shot from above. |
| m16 | rio | Monaco, last minute. | The sunny deck of a white yacht in a harbor full of yachts, sunglasses and a drink on the cushion. |

Notification cards also reuse `m1` (`n33`), `m3` (`n28`), `m8` (`n43`), `m11` (`n50`) and `m12` (`n34`).

## Hate posts (pages posting someone without their consent, tag `stranger`)

These show the cruel side of the app. The people in them are invented. Never use or resemble a real person, and keep it to ridicule, nothing sexual or violent.

| id | author | caption | picture |
|---|---|---|---|
| h1 | lmao.archive | found this one's old pic 💀💀 | An old selfie of a young man, his face stretched and warped by a filter, with red circles drawn around his nose and teeth. |
| h2 | ratemyface.daily | rate the glow up 1-10. we'll wait | A side-by-side of a young woman's photo, her face pinched and distorted, with "BEFORE / AFTER" and crying-laughing emojis over it. |
| h3 | campus.exposed | eating alone again lol. every day | A candid photo of a student eating alone in a cafeteria, taken from behind a pillar, his face circled in red. |
| h4 | subway.sleepers | bro missed 6 stops 😭 | A candid shot of a young man asleep on a subway seat, head tipped back and mouth open, taken by someone across the car. |
| h5 | campus.exposed | crying in the café again. every finals week | A candid photo through a café window of a young woman crying over her laptop, a red arrow drawn pointing at her. |
| h6 | fitcheck.fails | who let him leave the house like this | A young man photographed from behind on a campus path in a mismatched outfit, mismatched socks circled in red. |
| h7 | lmao.archive | the way she went DOWN 💀 | A blurry candid of a young woman mid-fall on outdoor stairs, her bag flying, other people laughing in the background. |
| h8 | groupchat.leaks | sent to the wrong chat lmaooo | A phone screenshot of a group chat making fun of someone (names blurred), laughing emojis, “wrong chat” in red. |
| h9 | ratemyface.daily | found her dating profile 💀 thoughts? | A dating-app profile photo of a young woman, screenshotted, with a heavy beauty filter and red scribbles mocking it. |

The notification card `n36` ("tagged you in a photo") reuses `h6`.

## Check

Open `/phone?room=…` and go through the feed. A picture that is missing shows its grey placeholder with the id in mono.
