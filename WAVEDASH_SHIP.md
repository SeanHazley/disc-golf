# Shipping Disc Golf to Wavedash

This project is packaged as a 100% self-contained, offline-ready web bundle (`dist/` and `wavedash-submission/disc-golf-wavedash.zip`) with vendored Three.js `0.170.0` and the Wavedash SDK adapter (`src/platform.js`).

## Option A — Wavedash Developer Portal (Drag & Drop)
1. Run `npm run build:wavedash` (or `node scripts/build-wavedash.mjs`) to generate a fresh `dist/` folder and `wavedash-submission/disc-golf-wavedash.zip`.
2. Open the Wavedash Developer Portal -> **Builds** -> drag and drop `wavedash-submission/disc-golf-wavedash.zip` (`index.html` is at the zip root).
3. Upload `wavedash-submission/cover-16x9.png` as the store cover image, test in the portal preview, and publish.

## Option B — Wavedash CLI
1. Authenticate once:
   ```bash
   wavedash auth login
   ```
2. Set your real `game_id` in `wavedash.toml`.
3. Build and push:
   ```bash
   npm run build:wavedash
   wavedash build push
   ```

## Local Dist Preview
```bash
npm run preview:dist
```
Opens the exact `dist/` production bundle on `http://127.0.0.1:8789`.
