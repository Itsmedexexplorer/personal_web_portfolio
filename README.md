# dhaneshshetty.in

[![The opening view: my name on a painted blue sky, a boy letting a paper boat go on a stream](docs/hero.webp)](https://www.dhaneshshetty.in)

My portfolio, live at **[www.dhaneshshetty.in](https://www.dhaneshshetty.in)**. It is one hand-painted journey: you let a paper boat go, and as you scroll it drifts past every project, down a river of dates and into a lantern village.

| Work | Thinking |
| --- | --- |
| ![CamArt, a wooden camera on a tree stump in a clover field](docs/work.webp) | ![Crossing a river on stepping stones, one principle per stone](docs/thinking.webp) |

- **Next.js 16** (App Router, server components, ISR) and **Three.js** for the layered paintings, grass and light
- **Drawn for this site**: every painting and character is original, and the characters are drawn live in the browser, line by line
- **Live GitHub meadow**: each flower is a day I pushed code, refreshed from GitHub
- **Quick read**: everything on one sheet of paper for people in a hurry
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

An image or video uploaded to a project in the studio shows on its project page. Projects without one use the bundled screenshots in `public/work/`, listed in `lib/content/covers.ts`.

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
| `components/site/` | Page sections, rendered on the server |
| `components/boat/` | The journey: `engine.js` (scroll, camera, WebGL), `places.js` (layers per scene), `flat.js` (the same places without WebGL), `actors.js` and `draw.js` (hand-drawn characters), `loader.js` |
| `lib/scenes.ts` | Which painted scene each project shape stands in |
| `public/art/1/` | The paintings, with phone sizes in `s/`. They are cached for a year, so repainted ones go in a new numbered folder |
| `app/studio/` | Studio page and server actions |
| `lib/auth.ts` | Password, second step and sessions |
| `scripts/setup-studio.mjs` | Creates or resets the studio login |

## Every device

Checked at 320, 390, 768, 1440 and 1920 px wide, and on phones held sideways. On phones the words sit above the painting, and the full story is one tap away.

## Performance notes

- The words are server-rendered. A drawn loading page holds until the paintings are ready.
- Phones load smaller paintings, and sharpness adjusts itself to keep the motion smooth.
- `prefers-reduced-motion` keeps the paintings still.
- Without WebGL, or if a device drops it halfway, `flat.js` keeps painting the same places on a 2D canvas.
- Without JavaScript, the same words sit over still paintings.

## Credits

Fonts: [Yuji Mai](https://fonts.google.com/specimen/Yuji+Mai) and [Klee One](https://fonts.google.com/specimen/Klee+One), SIL Open Font License.
