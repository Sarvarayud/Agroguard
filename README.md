# AgroGuard AI — Smart Farming Platform

AgroGuard AI is a responsive Web & Mobile PWA platform for crop disease detection, ML yield & profit prediction, live weather telemetry, farm zone monitoring, mandi MSP prices, government schemes, farm expense tracking, and an AI voice/text farming assistant.

## Active Project Structure
- `web/frontend/`: React + Vite + Tailwind CSS v4 + Leaflet Maps + PWA (`sw.js`, `manifest.webmanifest`)
- `backend/`: Node.js + Express + `sql.js` (SQLite) API server, Nodemailer/Twilio/Fast2SMS OTP service, and static serving of `web/frontend/dist`
- `ai/`:
  - `ai/yield_prediction/`: Scikit-learn `RandomForestRegressor` (`train.py`, `predict.py`, `model/yield_predictor.pkl`) across 12 crops & 3 seasons
  - `ai/disease_detection/`: OpenCV HSV/lesion feature extractor + `RandomForestClassifier` (`train.py`, `predict.py`, `features.py`) across 10+ crops

*(Legacy/reference folders `frontend/`, `agroguard-ai/`, and `backend/app/` are kept in the workspace for reference.)*

## Running Locally

### 1. Train ML Models (Already Pre-trained in `ai/*/model/`)
```powershell
python ai/yield_prediction/train.py
python ai/disease_detection/train.py
```

### 2. Start Backend Server (Port `4000`)
```powershell
cd backend
npm install
npm run seed
npm run seed:marketplace
npm run dev
```
This binds `0.0.0.0:4000` and serves both `/api/*` and the built frontend (`web/frontend/dist`).

### 3. Start Web Frontend Dev Server (Optional Hot Reload on Port `5173`)
```powershell
cd web/frontend
npm install
npm run dev
```
Open `http://localhost:5173/` (or `http://localhost:4000/`).

## Environment Configuration (`backend/.env`)
See `backend/.env.example`:
- `JWT_SECRET`: Secret key for signing auth tokens
- `GEMINI_API_KEY`: Optional Gemini Vision & AI Chat key (falls back to local OpenCV ML + agronomy knowledge base when unset)
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`: Optional Gmail App Password for real email OTP delivery
- `TWILIO_*` or `FAST2SMS_API_KEY`: Optional real SMS OTP delivery
- `DATA_GOV_API_KEY`: Optional data.gov.in Agmarknet API key for live mandi prices
