# Keepsake

An interactive digital gift and love-letter studio built with Next.js: break the wax seal for a burst of hearts, bloom a rounded 3D **ASCII-digit bouquet** framed by Polaroid snapshots and corner presents, and read (or fold) a handwritten letter on aged parchment — set to music.

## Features

- **Four 3D ASCII bouquets** — roses, lilacs, lilies, and sunflowers — rendered across 12 depth slices with matching dark-toned backgrounds and tap-to-release heart animations.
- **Polaroid photo backdrop** — upload or link up to 4 Polaroid snapshots with optional handwritten captions tucked behind the bouquet.
- **ASCII corner keepsakes** — angled gift boxes, plush toys, and a heart-shaped chocolate box rendered in shaded ASCII digits.
- **Five premade heart stamp seals** and a multi-size heart-burst transition when opening the envelope.
- **Foldable handwritten letter** on textured, deckled old paper — hold and drag from the bottom toward the right to fold it, then click or drag back to open.
- **Music on open** — three bundled ambient WAV presets, a direct audio URL, or an uploaded file (via Supabase Storage), with a mute toggle.
- **Keepsake Studio** at `/admin` — compose the card, inspect a live preview, and share via **link** or **QR code**.
- **Zero-database sharing** — flower, letter, stamp, photos, and music choice are compressed into the URL hash (`/#c=...`), so the site deploys as a static app on Vercel.

## Getting started

```bash
npm install
npm run dev
```

Open http://localhost:3000 for the recipient view and http://localhost:3000/admin to compose a card.

## Generating assets

The procedural assets are checked in, so you don't need to run these unless you want to tweak them:

```bash
node scripts/generate-ascii.mjs      # regenerates src/data/bouquets.ts (12-slice 3D bouquets)
node scripts/generate-keepsakes.mjs  # regenerates src/data/keepsakes.ts (corner gifts & plushies)
node scripts/generate-audio.mjs      # regenerates public/audio/*.wav
```

## Optional: short QR links, music & photo uploads

A compressed `#c=` link works out of the box with no database. When you add very long letters or multiple photos, configuring **Supabase** unlocks:

- **Short QR links (`/#s=<id>`)** stored in a `public.cards` table so the QR code always stays tiny and scannable.
- **Shareable music & Polaroid photo uploads** hosted in the public `card-music` Storage bucket.

1. Create a Supabase project.
2. Run [`supabase/setup.sql`](supabase/setup.sql) in the SQL Editor (creates the `card-music` bucket, the `cards` table, and public policies).
3. Copy `.env.example` to `.env.local` (or `.env`) and fill in:

   ```env
   NEXT_PUBLIC_SUPABASE_URL=...
   NEXT_PUBLIC_SUPABASE_ANON_KEY=...
   ```

4. Restart `npm run dev`, or add the two env vars to your Vercel project settings before deploying.

> For production, consider protecting anonymous uploads (auth, rate limiting, or signed upload URLs) to prevent bucket abuse.

## Deploying to Vercel

Import the repo into Vercel — no build settings or database required. Add the two Supabase env vars only if you want shareable music uploads.

**Link-length note:** the whole card lives in the URL hash. Very long letters produce longer links/QR codes; QR codes remain reliable for roughly ≤ 1,400 characters. Compressed links also work fine in browsers well beyond that, just with denser QR codes.
