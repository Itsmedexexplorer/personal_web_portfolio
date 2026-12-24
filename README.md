# dhaneshshetty.in

[![The opening view: my name under a blue sky with a planet drawn in particles](docs/hero.webp)](https://www.dhaneshshetty.in)

My portfolio, live at **[www.dhaneshshetty.in](https://www.dhaneshshetty.in)**. You start on the ground under a blue sky; as you scroll you climb through the clouds into orbit, then fly through each project one by one while a particle form reshapes into a symbol for it.

| Work | Thinking |
| --- | --- |
| ![The NIDAR AirMouse project card beside its particle form](docs/work.webp) | ![The How I decide section](docs/thinking.webp) |

- **Next.js 16** (App Router, server components, ISR) · **Three.js** for the sky and particles · **Lenis** smooth scroll
- **Live GitHub heatmap** and "currently building" pill, refreshed from GitHub every hour
- **How I decide**: one sentence that lights up as you scroll, then the principles behind the projects, each beside the 3D form of the project that shows it
- **Studio** at `/studio`: edit projects, principles, log, skills, recognition and resume from the browser. Publishing updates the live site in about a second, no redeploy.

## Run it

```bash
npm install
npm run dev
```

Without any environment variables the site runs on the bundled content in `lib/content/defaults.ts`.

## The studio

Content is one JSON document. The studio writes each published version to Vercel Blob as a new immutable file, keeps the last 12 as history (restorable), and expires the page cache with `updateTag`, so every visitor sees the change on their next request.

### Project screenshots

An image uploaded to a project in the studio shows in the case study and the project page. Projects without one use the bundled screenshots in `public/work/`, listed in `lib/content/covers.ts`.

### Set it up once

1. **Storage.** In the Vercel dashboard sidebar: *Storage → Create → Blob*, choose **Public** access, then on the store’s *Projects* tab click *Connect to Project*. That adds `BLOB_READ_WRITE_TOKEN` and `BLOB_STORE_ID`.
2. **Login.** In a terminal, in the project folder:

   ```bash
   npm install
   npm run setup-studio
   ```

   Choose a password, scan the QR code with Google Authenticator (or any authenticator app) and type the code it shows. You get one value. In Vercel, open *Settings → Environment Variables*, add it as `STUDIO_LOGIN` for **Production**, then redeploy.
3. Open `/studio` and sign in. You stay signed in on that browser for 30 days.

If the Vercel CLI is signed in to the account that owns the project, `npm run setup-studio -- --vercel` does the pasting and redeploying for you.

### Forgot the login?

It can't be recovered, only replaced. Run `npm run setup-studio` again and edit `STUDIO_LOGIN` with the new value. The old password, codes and sessions stop working after the redeploy, and your published content is untouched.

`STUDIO_LOGIN` holds the password's scrypt hash, the session signing key, the authenticator key and a checksum, so treat it like a password. A value that was cut off while pasting makes the studio say it isn't set up. The older `ADMIN_PASSWORD_HASH`, `SESSION_SECRET`, `ADMIN_TOTP_SECRET` and `ADMIN_SECRET_KEY` still work when `STUDIO_LOGIN` is not set, and are ignored when it is.

Refused sign-ins are logged on the server with which part was wrong, never the values: look for `sign-in refused` in Vercel → Logs.

Security: scrypt password hashing, constant-time comparisons, a required second step, 5 failed attempts per 15 minutes per IP, a 30-day httpOnly `SameSite=Strict` session, every server action re-checks the session, all saved links are sanitised to http(s)/mailto, and uploads are limited to images, video and PDF up to 25 MB.

## Where things live

| Path | What |
| --- | --- |
| `lib/content/` | Content types, bundled defaults, validation and the Blob-backed store |
| `components/scene/` | Sky shader, particle shapes and the WebGL canvas |
| `components/site/` | Page sections; `Voyage.tsx` is the pinned project flight |
| `app/studio/` | Studio page and server actions |
| `lib/auth.ts` | Password, second step and sessions |
| `scripts/setup-studio.mjs` | Creates or resets the studio login |

## Every device

Checked at 320, 390, 768, 1280 and 1920 px wide, and on phones held sideways. Phones show the 3D form above each card with the problem it solves; the full story is one tap away.

## Performance notes

- Three.js loads after first paint; the hero text is server-rendered.
- Particle count, pixel ratio, cloud detail and frame rate scale down on phones and low-memory devices.
- Particles move by elapsed time, so they settle at the same speed on slow and fast screens.
- Blur on flying panels is desktop-only; phones use opacity and depth.
- `prefers-reduced-motion` turns off smooth scroll, letter animations and particle drift.
