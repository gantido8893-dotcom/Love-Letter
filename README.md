# A Little Envelope

A romantic interactive envelope built with Next.js: click the heart seal to zoom in, bloom a shaded **ASCII-digit bouquet**, and read a handwritten letter on aged paper — with music playing on open.

## Features

- **Four flowers** — roses, lilacs, lilies, sunflowers — each with a shaded ASCII-digit bouquet and a matching darker-tone background.
- **Five premade heart stamp designs** on the envelope.
- **Handwritten letter** on textured, deckled old paper.
- **Responsive choreography** — side-by-side bouquet + letter on desktop; on mobile the bouquet stays in view while scrolling down fades it out and fades the letter in (scrolling up reverses).
- **Music on open** — three bundled ambient WAV presets, a direct audio URL, or an uploaded file (via Supabase Storage). Includes a mute toggle.
- **Admin dashboard** at `/admin` — compose the card, see a live preview, and share via **link** or **QR code**.
- **Zero-database sharing** — flower, letter, stamp and music choice are compressed into the URL hash (`/#c=...`), so the site deploys as a static app on Vercel.

## Getting started

```bash
npm install
npm run dev
```

Open http://localhost:3000 for the recipient view and http://localhost:3000/admin to compose a card.

## Generating assets

The procedural assets are checked in, so you don't need to run these unless you want to tweak them:

```bash
node scripts/generate-ascii.mjs   # regenerates src/data/bouquets.ts (digit shading)
node scripts/generate-audio.mjs   # regenerates public/audio/*.wav
```

## Optional: shareable music uploads

A URL cannot embed an MP3, so uploaded music is hosted in a **public Supabase Storage bucket** and its permanent public URL is stored in the share link. Without Supabase, presets and direct audio URLs still share normally, and file uploads act as a local preview only.

1. Create a Supabase project.
2. Run [`supabase/setup.sql`](supabase/setup.sql) in the SQL Editor (creates the public `card-music` bucket + policies).
3. Copy `.env.example` to `.env.local` and fill in:

   ```env
   NEXT_PUBLIC_SUPABASE_URL=...
   NEXT_PUBLIC_SUPABASE_ANON_KEY=...
   ```

4. Restart `npm run dev`, or add the two env vars to your Vercel project settings before deploying.

> For production, consider protecting anonymous uploads (auth, rate limiting, or signed upload URLs) to prevent bucket abuse.

## Deploying to Vercel

Import the repo into Vercel — no build settings or database required. Add the two Supabase env vars only if you want shareable music uploads.

**Link-length note:** the whole card lives in the URL hash. Very long letters produce longer links/QR codes; QR codes remain reliable for roughly ≤ 1,400 characters. Compressed links also work fine in browsers well beyond that, just with denser QR codes.
