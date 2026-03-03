# Locator

A minimal location-sharing webapp for **Cloudflare Pages**. Password-protected, shows your GPS location on a map, and sends it to **Telegram**, **Matrix**, and/or **Signal** with one tap.

## Quick Start (local dev)

```bash
cd locator
npm install
npm run dev          # starts Wrangler Pages dev server
```

The dev server uses the bindings in `package.json` scripts (`PASSWORD=changeme`). Edit `.dev.vars` to add Telegram/Matrix/Signal credentials locally.

## Deploy to Cloudflare Pages

1. Push this repo (or just the `locator/` folder) to GitHub/GitLab.
2. In the [CF dashboard](https://dash.cloudflare.com/) → Pages → Create a project → connect your repo.
3. Build settings:
   - **Build command:** _(leave empty)_
   - **Build output directory:** `public`
4. Go to **Settings → Environment Variables** and add:

| Variable | Required | Description |
|---|---|---|
| `PASSWORD` | **Yes** | The password users must enter |
| `SESSION_SECRET` | **Yes** | Random string for signing tokens (`openssl rand -hex 32`) |
| `TELEGRAM_BOT_TOKEN` | No | Bot token from [@BotFather](https://t.me/BotFather) |
| `TELEGRAM_CHAT_ID` | No | Target chat/group ID |
| `MATRIX_WEBHOOK_URL` | No | Webhook URL for your room (via [Hookshot](https://github.com/matrix-org/matrix-hookshot)) |
| `SIGNAL_API_URL` | No | Base URL of [signal-cli REST API](https://github.com/bbernhard/signal-cli-rest-api) |
| `SIGNAL_SENDER` | No | Your registered Signal phone number |
| `SIGNAL_RECIPIENTS` | No | Comma-separated recipient numbers |

At least one messaging service must be configured for sharing to work.

## CLI Deploy

```bash
npm run deploy
```

## How It Works

1. **Password screen** – server-side constant-time comparison via CF Pages Function, returns HMAC-signed token (1h expiry).
2. **Location screen** – browser Geolocation API + embedded OpenStreetMap.
3. **Share** – POSTs coordinates to a Pages Function that fans out to every configured service.

## Project Structure

```
locator/
  public/              ← static assets (served by CF Pages)
    index.html
  functions/           ← CF Pages Functions (Workers runtime)
    api/
      verify.js        ← POST /api/verify
      share.js         ← POST /api/share
      config.js        ← GET /api/config
    lib/
      helpers.js       ← shared crypto & response helpers
  .dev.vars            ← local env vars for wrangler dev
  package.json
```
