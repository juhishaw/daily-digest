# daily-digest

A GitHub Action that saves a short digest every day: popular new TypeScript repos and recent Neovim plugin releases.
The commits here are automated. Digests are in [`digests/`](digests), one file per day.

Run it locally with `node scripts/digest.mjs` (Node 18 or newer). Edit `PLUGINS` in that script to change what is tracked.
