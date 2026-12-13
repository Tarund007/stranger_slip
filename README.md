# STRANGER RECEIPT // TDX-58

A tactile, skeuomorphic thermal receipt printer web app that dispenses anonymous, time-stamped notes left by strangers around the world — featuring procedural Web Audio sound effects, a give-to-get unlock loop, daily streak tracking, and 2x PNG slip exports.

## Features

- **100dvh Dark Studio Desk:** Single-screen retro thermal hardware (`TDX-58 THERMAL`) with realistic 3D shading, paper-exit slot, and serrated tear edge.
- **Procedural Web Audio Engine (`lib/sound.ts`):** Zero external audio files — synthesizes mechanical switch clicks, thermal stepper-motor + printhead buzz, paper tearing, and vault seal stamps natively.
- **Give-to-Get Unlock Loop:** 1 free print on arrival; leave 1 anonymous note (10–140 chars) to unlock 3 more prints.
- **Daily Return Mechanic:** Tracks `visitStreak` and countdown to midnight in `localStorage`.
- **Privacy-First Architecture:**
  - Zero logins, zero tracking cookies, zero raw IP storage.
  - Self-doxx guard blocks URLs, `@handles`, emails, phone numbers, HTML, and slurs.
  - Rate-limiting hashes IPs with SHA-256 + a daily rotating salt.
  - Cumulative `visited` counter uses deduplicated anonymous UUIDs (`SADD stats:visitors`).
- **Share & Export:** Export crisp `2x` PNG receipts via `html-to-image` or share directly to X.

## Tech Stack

- **Framework:** Next.js 14 (App Router), TypeScript, Tailwind CSS
- **Animations:** Framer Motion
- **Database:** Upstash Redis (`@upstash/redis`) with automatic in-memory fallback
- **Export:** `html-to-image`
- **Fonts:** `Space Grotesk`, `JetBrains Mono`, `Caveat` (`next/font/google`)

## Getting Started

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Configure environment variables:**
   Copy `.env.example` to `.env.local` and add your Upstash Redis credentials (optional for local preview — falls back to an in-memory store if omitted):
   ```env
   UPSTASH_REDIS_REST_URL=
   UPSTASH_REDIS_REST_TOKEN=
   NEXT_PUBLIC_APP_URL=http://localhost:3000
   ```

3. **Run the development server:**
   ```bash
   npm run dev
   ```

   Open [http://localhost:3000](http://localhost:3000) in your browser.
