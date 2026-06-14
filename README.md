# Musiai Backend — Cloudflare Worker

Serves song metadata from `metadata.json` as a REST API for the Musiai Android app.

## Why JavaScript (not Python)?

Cloudflare Workers run on V8 isolates — the native runtime is JavaScript/TypeScript.
While Cloudflare does support Python via Pyodide, it's experimental and has limitations.
This JS Worker is production-ready, uses <1 MB memory, and never hits the free-tier CPU limit.

**Your Android app doesn't care what language the backend is written in** — it just
gets JSON. This approach is zero-maintenance and costs $0/month.

## Endpoints

| Method | Path                          | Description           |
|--------|-------------------------------|-----------------------|
| GET    | `/public/songs`               | List all songs        |
| GET    | `/public/songs/search?q=`     | Search songs          |
| GET    | `/public/songs/:id`           | Get song by ID (1-based) |
| GET    | `/health`                     | Health check          |

The response format matches the Android app's `SongResponse` model exactly:

```json
{
  "id": 1,
  "title": "Bangle Bangari (From \"Ekka\")",
  "artist": "Charan Raj, Nagarjun Sharma, Anthony Daasan",
  "file_url": "https://github.com/coDeiNject7/testingsong/releases/download/batch-1/...mp3",
  "album_art_url": "https://github.com/coDeiNject7/testingsong/releases/download/batch-1/...jpg",
  "audio_lang": "kannada",
  "lyrics": [],
  "created_at": "2025"
}
```

## Deployment (Free Tier)

### Prerequisites
1. [Cloudflare account](https://dash.cloudflare.com/sign-up) (free)
2. [Node.js](https://nodejs.org/) v18+ installed locally
3. npm installed

### Steps

```bash
# 1. Install wrangler globally
npm install -g wrangler

# 2. Login to Cloudflare
wrangler login

# 3. Install dependencies
cd musiaibackend
npm install

# 4. Test locally
npx wrangler dev

# 5. Deploy to Cloudflare
npx wrangler deploy
```

After deployment, you'll get a URL like:
```
https://musiai-backend.YOUR_SUBDOMAIN.workers.dev
```

### 6. Update the Android app

Edit `RetrofitInstance.kt` in the Android project and replace:
```kotlin
private const val BASE_URL = "https://musiai-backend.YOUR_SUBDOMAIN.workers.dev/"
```
with your actual deployed URL (keep the trailing `/`).

### Verify it's working

```bash
curl https://musiai-backend.YOUR_SUBDOMAIN.workers.dev/public/songs
curl https://musiai-backend.YOUR_SUBDOMAIN.workers.dev/health
```

## Updating songs

Just edit `metadata.json` with your full song list and re-deploy:

```bash
npx wrangler deploy
```

No database, no servers, no costs. 🚀
