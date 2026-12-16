# betta

## Setup

Requires Node.js 24+ and pnpm.

```bash
pnpm install
pnpm dev
```

## Scripts

| Script            | What it does                                                                 |
| ----------------- | ---------------------------------------------------------------------------- |
| `pnpm dev`        | Next.js on http://localhost:3000 + betta server on port 4000.                |
| `pnpm dev:mobile` | Next.js over HTTPS on all interfaces + betta server on port 4000. For phones. |
| `pnpm dev:tunnel` | Next + betta server behind two Cloudflare quick tunnels. Phones on any network. |
| `pnpm deploy:server` | Push `server/` + `lib/` to the EC2 box over SSM and restart it.         |
| `pnpm build`      | Production build.                                                            |
| `pnpm server`     | Betta server alone (`node server/index.ts`).                                 |
| `pnpm typecheck`  | `tsc --noEmit`.                                                              |

`pnpm dev:mobile` generates a self-signed certificate into `certificates/` on first run. On the phone, open both `https://<laptop-ip>:3000` and `https://<laptop-ip>:4000` once and pass the warning.

## Routes

- `/screen?room=betta` — projection. Keys: `Space`/`→` next stage, `R` reset, `X` drop disconnected phones, `P` setup panel, `F` pause for filming (phones too), `1`–`5` start a scene over on the screen and every phone (feed, growing up, pull back, breaking out, open tank; while paused it waits on its first frame), `B` 8 bots come in (they feed, look around and tap like phones, so one `Space` from the lobby runs the whole work), `Shift+B` bots leave. From `Space` out of the lobby until `R`, the screen records the room's sound and downloads it as `betta-session-<start time>.mp3` (a pause leaves no gap).
- `/phone?room=betta` — what visitors open on their phones.

Phones can't reach the laptop on school Wi‑Fi or an iPhone hotspot. Use `pnpm dev:tunnel` (needs `cloudflared`) and open the `phone` URL it prints. Env read at request time: `SOCKET_URL` (betta server). The join QR on the screen is the static `public/qr-code.svg`; regenerate it if the phone URL changes.

Plan: `docs/plan.md`.

## Deploy

| Part | Where | How |
| --- | --- | --- |
| Next.js pages | Vercel, https://betta-sigma.vercel.app | `vercel deploy --prod` |
| betta server | EC2 Seoul (t4g.micro), https://3-37-110-43.sslip.io | `pnpm deploy:server` |

- The server box has no SSH port; `scripts/deploy-server.sh` goes through AWS Systems Manager. Needs `aws login --profile betta` (any region; the script works in ap-northeast-2).
- Caddy on the box terminates HTTPS (Let's Encrypt for the `sslip.io` name) and proxies to the server on :4000. Provisioning: `server/ec2/setup.sh`.
- Server env (`/etc/betta.env`, written by the deploy script): `ALLOWED_ORIGINS` = the Vercel URL. No `ADMIN_KEY`: the screen needs no key.
- Vercel env: `SOCKET_URL` = the EC2 URL.
- Projection: `https://betta-sigma.vercel.app/screen`. No key: any screen can drive the room.
- Why not Railway: KAIST DNS returns SERVFAIL for `*.up.railway.app`, so phones on campus Wi‑Fi couldn't reach it.

## On site

1. Open the projection (`/screen`) in **Chrome**, not Safari.
2. Plug in the Scarlett and make it the Mac's sound output (System Settings › Sound › Output) before opening the page.
3. Press `P`: Sound test plays the tank's hum and the strings while the panel is open. Set the Volume there (100% is already twice the mix; the page limits the peaks).
4. After a change to `lib/` or `server/`, `pnpm deploy:server`; after a change to the pages, deploy them to Vercel.
