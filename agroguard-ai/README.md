# AgroGuard AI — Full-Stack MVP

Smart farming app: AI-assisted crop disease detection, yield/health monitoring by zone,
live weather, a seed marketplace, statistics, and profile. Built to match the Figma
design ("AgroGuard AI Mobile UI").

## Stack

- **Frontend**: React 18 + Vite + React Router. Plain CSS matching the app's
  green/teal/blue gradient system (see `frontend/src/index.css`).
- **Backend**: Node.js + Express + **sql.js** (a pure WebAssembly build of SQLite —
  no native compiler/build tools required, so it works out of the box on Windows
  without Visual Studio Build Tools). JWT-based sessions.
- **Dataset**: `backend/dataset/crop_diseases.json` — 8 crop/disease entries
  (Tomato, Potato, Wheat, Rice, Cotton, Spinach, Lettuce) with symptoms, treatment,
  and prevention, used as the fallback when live disease detection isn't configured.

## Project structure

```
agroguard-ai/
├── backend/
│   ├── src/
│   │   ├── server.js          # Express app entry
│   │   ├── db/                # sql.js connection, schema, seed scripts
│   │   ├── routes/            # auth, disease, farm, misc, marketplace, yield
│   │   ├── services/otpService.js  # Twilio + Nodemailer OTP delivery
│   │   └── middleware/auth.js # JWT guard
│   ├── dataset/crop_diseases.json
│   └── package.json
└── frontend/
    ├── src/
    │   ├── pages/              # One file per screen (incl. Marketplace, YieldPrediction)
    │   ├── components/BottomNav.jsx
    │   ├── context/AuthContext.jsx
    │   └── api/client.js       # Axios instance, attaches JWT
    └── package.json
```

## Running it locally

Requires Node.js 18+ (tested on Node 22).

```bash
# 1. Backend
cd backend
npm install
npm run seed                # creates demo user/farm/zones
npm run seed:marketplace    # creates sample seed listings
npm run dev                  # http://localhost:4000

# 2. Frontend (in a new terminal)
cd frontend
npm install
npm run dev                  # http://localhost:5173
```

The Vite dev server proxies `/api/*` to `http://localhost:4000`, so just open
`http://localhost:5173` in your browser. Your browser will ask for **location
permission** on the Home screen — allow it for real local weather.

**Demo login**: any email or mobile number. If Twilio/SMTP aren't configured (see
below), the OTP screen shows the real generated code on-screen so you can keep
testing without live credentials.

## What's mocked vs. real

| Feature | Status |
|---|---|
| Auth (OTP flow, JWT sessions, user table) | Real |
| Farm / zone data, activity log | Real (sql.js) |
| Statistics, profile update | Real |
| **Live location** (Home screen) | Real — browser Geolocation API + free reverse-geocoding (BigDataCloud) |
| **Weather** | Real — live current conditions + today's high/low/sunrise/sunset via Open-Meteo (free, no API key), using your device's coordinates. Falls back to a fixed reading if location permission is denied |
| **Disease detection** | Real when `KINDWISE_API_KEY` is set (Kindwise Crop Health API) — falls back to the local mock dataset otherwise, or if the live call fails |
| **Seed marketplace** | Real — farmers/nurseries can post seed listings (crop, variety, price, recommended flag); anyone can browse and filter by crop |
| **Yield prediction** | Real, rule-based estimate (baseline yield × soil/irrigation/rainfall adjustment factors) — transparent formula, not a trained ML model yet |
| OTP delivery (SMS/email) | **Real when configured** (Twilio + SMTP) — falls back to a visible demo code if no credentials are set |

## Setting up real OTP delivery (SMS + Email)

1. Copy `backend/.env.example` to `backend/.env` and fill in:
   - **Twilio (SMS)**: sign up at twilio.com, get your Account SID, Auth Token, and a
     Twilio phone number from the console, and set `TWILIO_ACCOUNT_SID`,
     `TWILIO_AUTH_TOKEN`, `TWILIO_FROM_NUMBER`.
   - **Email**: either Gmail (`SMTP_HOST=smtp.gmail.com`, `SMTP_PORT=587`, your Gmail
     address as `SMTP_USER`, and an **App Password** — not your normal password — as
     `SMTP_PASS`, generated at https://myaccount.google.com/apppasswords) or SendGrid
     (`SMTP_HOST=smtp.sendgrid.net`, `SMTP_USER=apikey`, `SMTP_PASS=<your SendGrid API key>`).
2. Restart the backend (`npm run dev`). It reads `.env` automatically.
3. If either isn't configured, that channel silently falls back to "demo mode" — the
   OTP screen will show the code on-screen instead of failing, so you can keep testing
   without live credentials.

## Setting up real-time disease detection (Kindwise)

1. Sign up at https://kindwise.com and grab an API key for the Crop Health API
   (free tier available).
2. Add `KINDWISE_API_KEY=your-key-here` to `backend/.env`.
3. Restart the backend. Uploaded photos (camera/gallery) now go to the real API;
   "Try Sample Images" still uses the local mock dataset since it doesn't send a
   real photo. If the live call fails for any reason, it automatically falls back
   to the mock dataset rather than breaking the screen.

## Why sql.js instead of better-sqlite3

`better-sqlite3` needs native C++ compilation (via node-gyp), which requires Python
and Visual Studio Build Tools on Windows — a common source of install failures.
`sql.js` is a pure WebAssembly build of SQLite with zero native dependencies, so
`npm install` works the same on every OS. The trade-off: it's slightly slower for
very large datasets, which doesn't matter at this app's scale.

## Next steps to make this production-ready

1. **Swap sql.js → PostgreSQL** for production: the schema in `backend/src/db/index.js`
   is plain SQL and translates almost directly; replace the `prepare()`/`exec()`
   wrapper with a `pg` pool.
2. **Train a dedicated model** if you outgrow Kindwise's rate limits or want
   something tuned to your specific region's crops.
3. **Image storage**: currently uploaded images are only used for the API call and
   not kept. Add S3/Cloud Storage if you want a photo history per report.
4. **Deploy**: frontend → Vercel/Netlify (`npm run build` produces static files);
   backend → Render/Railway/Fly.io.

## Opening in Antigravity

Just point Antigravity at this folder — it's a standard two-package Node/React repo.
Good next prompts:
- "Add pagination and seller contact (phone/email reveal) to the seed marketplace"
- "Add a disease-history screen using the existing `/api/disease/history` endpoint"
- "Move the yield estimator to a trained regression model once I have historical yield data"
