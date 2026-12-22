import CROP_DISEASES from '../data/cropDiseases.json';
import STATE_PLANTATION from '../data/statePlantation.json';

const DB_KEY = 'agroguard_standalone_db_v1';
const AVAILABLE_STATES = Object.keys(STATE_PLANTATION);

function resolveStateKey(rawState) {
  if (!rawState) return 'Maharashtra';
  const lower = String(rawState).trim().toLowerCase();
  return (
    AVAILABLE_STATES.find((k) => k.toLowerCase() === lower) ||
    AVAILABLE_STATES.find((k) => lower.includes(k.toLowerCase()) || k.toLowerCase().includes(lower)) ||
    'Maharashtra'
  );
}

function buildAllRegionalSeeds() {
  const all = [];
  let idx = 1;
  for (const entry of Object.values(STATE_PLANTATION)) {
    for (const s of entry.seeds || []) {
      all.push({
        id: `seed-reg-${idx++}`,
        seller_id: 'system',
        seller_name: s.seller_name,
        seller_type: s.seller_type,
        crop: s.crop,
        variety: s.variety,
        price_per_kg: s.price_per_kg,
        quantity_kg: s.quantity_kg,
        location: s.location,
        description: s.description,
        recommended: s.recommended ? 1 : 0,
        created_at: new Date().toISOString(),
      });
    }
  }
  return all;
}

const FARMING_REGIONS = [
  { name: 'Punjab', state: 'Punjab', district: 'Ludhiana', lat: 30.901, lon: 75.8573, soil: 'Alluvial / Loamy', temp: 25, humidity: 58, rainProb: 15 },
  { name: 'Tamil Nadu', state: 'Tamil Nadu', district: 'Coimbatore', lat: 11.0168, lon: 76.9558, soil: 'Red Loamy', temp: 30, humidity: 72, rainProb: 35 },
  { name: 'Karnataka', state: 'Karnataka', district: 'Mandya', lat: 12.5218, lon: 76.8951, soil: 'Red & Black', temp: 27, humidity: 65, rainProb: 28 },
  { name: 'Maharashtra', state: 'Maharashtra', district: 'Pune', lat: 18.5204, lon: 73.8567, soil: 'Black Cotton', temp: 29, humidity: 64, rainProb: 22 },
  { name: 'Kerala', state: 'Kerala', district: 'Thrissur', lat: 10.5276, lon: 76.2144, soil: 'Laterite Loamy', temp: 28, humidity: 82, rainProb: 55 },
  { name: 'Andhra Pradesh', state: 'Andhra Pradesh', district: 'Guntur', lat: 16.3067, lon: 80.4365, soil: 'Black & Alluvial', temp: 31, humidity: 69, rainProb: 25 },
];

const MARKET_CATALOG = [
  { crop: 'Tomato', mspInr: 1850, pricePerQuintal: 2240, changePct: 6.4, market: 'Pune APMC Mandi', distanceKm: 14, trend: [1980, 2050, 2110, 2090, 2160, 2210, 2240] },
  { crop: 'Rice', mspInr: 2300, pricePerQuintal: 2480, changePct: 2.1, market: 'Karnal Grain Mandi', distanceKm: 18, trend: [2390, 2410, 2405, 2430, 2450, 2465, 2480] },
  { crop: 'Wheat', mspInr: 2275, pricePerQuintal: 2410, changePct: 1.8, market: 'Ludhiana Mandi', distanceKm: 11, trend: [2340, 2350, 2365, 2380, 2390, 2400, 2410] },
  { crop: 'Potato', mspInr: 1350, pricePerQuintal: 1520, changePct: -2.5, market: 'Agra Cold Storage Hub', distanceKm: 22, trend: [1610, 1590, 1575, 1560, 1550, 1535, 1520] },
  { crop: 'Cotton', mspInr: 7121, pricePerQuintal: 7380, changePct: 3.4, market: 'Nagpur Cotton Yard', distanceKm: 19, trend: [7050, 7120, 7190, 7210, 7290, 7340, 7380] },
  { crop: 'Corn', mspInr: 2225, pricePerQuintal: 2310, changePct: 2.9, market: 'Davangere Maize Market', distanceKm: 16, trend: [2200, 2220, 2240, 2260, 2275, 2295, 2310] },
  { crop: 'Banana', mspInr: 1500, pricePerQuintal: 1780, changePct: 4.7, market: 'Jalgaon Banana Mandi', distanceKm: 12, trend: [1650, 1680, 1700, 1720, 1745, 1760, 1780] },
  { crop: 'Mango', mspInr: 3800, pricePerQuintal: 4650, changePct: 5.2, market: 'Ratnagiri Fruit Market', distanceKm: 25, trend: [4300, 4380, 4420, 4490, 4560, 4610, 4650] },
  { crop: 'Chilli', mspInr: 6200, pricePerQuintal: 8950, changePct: -1.2, market: 'Guntur Chilli Yard', distanceKm: 15, trend: [9150, 9120, 9080, 9040, 9000, 8980, 8950] },
  { crop: 'Sugarcane', mspInr: 340, pricePerQuintal: 365, changePct: 1.4, market: 'Kolhapur Sugar Mill', distanceKm: 9, trend: [350, 352, 355, 358, 360, 362, 365] },
];

const SCHEMES = [
  { id: 'pm-kisan', name: 'PM-KISAN Samman Nidhi', benefit: '₹6,000 / year direct income support in 3 installments', eligibility: 'All landholding farmer families with cultivable land records', documents: ['Aadhaar Card', 'Land Ownership Record (7/12 / Khatauni)', 'Bank Passbook (DBT enabled)'], deadline: '31 Dec 2026', category: 'Income Support' },
  { id: 'pmfby', name: 'Pradhan Mantri Fasal Bima Yojana (PMFBY)', benefit: 'Subsidized crop insurance against flood, drought, hail & pests (1.5%–2% premium)', eligibility: 'Loanee and non-loanee farmers cultivating notified crops', documents: ['Aadhaar Card', 'Sowing Certificate', 'Land Record / Lease Agreement', 'Bank Account'], deadline: '15 Jan 2027', category: 'Crop Insurance' },
  { id: 'pm-kusum', name: 'PM-KUSUM Solar Pump Subsidy', benefit: 'Up to 60% subsidy for standalone 3HP–7.5HP solar agricultural pumps', eligibility: 'Individual farmers, FPOs, and water user associations', documents: ['Aadhaar Card', 'Land Holding Proof', 'Irrigation Borewell/Water Source Declaration'], deadline: '28 Feb 2027', category: 'Irrigation & Energy' },
  { id: 'per-drop-more-crop', name: 'PDMC Micro-Irrigation (Drip/Sprinkler) Grant', benefit: '45%–55% financial assistance for drip & sprinkler installations', eligibility: 'Small, marginal, and general category farmers with valid water source', documents: ['Aadhaar Card', 'Land Record', 'Quotation from Approved Drip Vendor', 'Bank Details'], deadline: '31 Mar 2027', category: 'Irrigation & Energy' },
  { id: 'soil-health-card', name: 'Soil Health Card & Micronutrient Kit', benefit: 'Free soil NPK + pH lab testing and crop-specific fertilizer advisory', eligibility: 'All registered farmers across every state', documents: ['Farmer ID / Aadhaar', 'Plot Survey Number'], deadline: 'Rolling Open', category: 'Soil & Advisory' },
];

const BASE_YIELD_PER_HECTARE = {
  tomato: 35, potato: 25, wheat: 3.8, rice: 4.8, cotton: 2.1,
  corn: 6.2, banana: 42, mango: 11.5, chilli: 9.8, sugarcane: 78,
  spinach: 13, lettuce: 21,
};

function genId(prefix = 'loc') {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function createInitialDb() {
  const today = new Date().toISOString().slice(0, 10);
  return {
    pendingOtp: null,
    user: {
      id: 'farmer-local-1',
      full_name: 'Kisan Farmer',
      email: 'farmer@agroguard.ai',
      phone: '+91 9876543210',
      role: 'Farmer',
      location: 'Pune, Maharashtra',
      state_name: 'Maharashtra',
      district: 'Pune',
      region: 'Maharashtra',
      soil_type: 'Black Cotton',
      latitude: 18.5204,
      longitude: 73.8567,
      language: 'en',
      dark_mode: 0,
      safety_accepted: 0,
    },
    farm: {
      id: 'farm-local-1',
      name: 'Green Horizon Farm',
      cultivatedAcres: 12.5,
      totalPanels: 16,
      operational: 15,
      offline: 1,
    },
    zones: [
      { id: 'zone-a', farm_id: 'farm-local-1', name: 'Zone A', crop: 'Tomato', status: 'Healthy', health_pct: 94, temperature: 26.5, humidity: 64, moisture: 68, disease_risk: 'Low', note: 'Drip irrigation active • optimal canopy' },
      { id: 'zone-b', farm_id: 'farm-local-1', name: 'Zone B', crop: 'Rice', status: 'Caution', health_pct: 73, temperature: 29.2, humidity: 81, moisture: 76, disease_risk: 'Medium', note: 'High humidity — monitor for Rice Blast' },
      { id: 'zone-c', farm_id: 'farm-local-1', name: 'Zone C', crop: 'Wheat', status: 'Needs Attention', health_pct: 58, temperature: 31.4, humidity: 52, moisture: 39, disease_risk: 'High', note: 'Low soil moisture — schedule irrigation today' },
    ],
    activity: [
      { id: 'act-1', action: 'Drip irrigation cycle completed (Zone A)', notes: '45 mins • 1,200 L', created_at: new Date().toISOString() },
      { id: 'act-2', action: 'Foliar NPK 19-19-19 applied (Zone B)', notes: 'Morning schedule', created_at: new Date().toISOString() },
    ],
    alerts: [
      { id: 'al-1', category: 'Weather', priority: 'red', title: 'Heavy Rain Warning', location: 'Maharashtra', severity: 'Critical', description: '45–65 mm rainfall expected over the next 18 hours with gusty winds.', recommended_action: 'Clear field drainage channels and postpone pesticide spraying.', is_read: 0, created_at: new Date().toISOString() },
      { id: 'al-2', category: 'Disease', priority: 'orange', title: 'Disease Outbreak Risk: Late Blight', location: 'Maharashtra Belt', severity: 'High', description: 'Elevated night humidity (>80%) increases fungal blight risk on Tomato & Potato.', recommended_action: 'Inspect lower leaves and prepare preventive copper/mancozeb spray.', is_read: 0, created_at: new Date().toISOString() },
      { id: 'al-3', category: 'Weather', priority: 'orange', title: 'High Temperature Advisory', location: 'Maharashtra', severity: 'Medium', description: 'Afternoon heat expected to reach 36°C between 1 PM and 4 PM.', recommended_action: 'Shift irrigation to early morning or dusk to minimize evaporation.', is_read: 0, created_at: new Date().toISOString() },
      { id: 'al-4', category: 'Government', priority: 'blue', title: 'PM-KISAN e-KYC Verification Reminder', location: 'All Districts', severity: 'Advisory', description: 'Complete biometric or OTP e-KYC before installment release.', recommended_action: 'Verify status in Government Schemes tab.', is_read: 0, created_at: new Date().toISOString() },
    ],
    transactions: [
      { id: 'tx-1', type: 'income', category: 'Harvest Sale', crop: 'Tomato', amount: 42500, notes: 'Pune APMC Grade-A lot', tx_date: today, created_at: new Date().toISOString() },
      { id: 'tx-2', type: 'expense', category: 'Drip & Fertilizer', crop: 'Tomato', amount: 11200, notes: 'NPK 19-19-19 + mulch', tx_date: today, created_at: new Date().toISOString() },
      { id: 'tx-3', type: 'income', category: 'Mandi Auction', crop: 'Wheat', amount: 31800, notes: '13 Quintals @ ₹2,446/q', tx_date: today, created_at: new Date().toISOString() },
      { id: 'tx-4', type: 'expense', category: 'Seeds & Labor', crop: 'Rice', amount: 9400, notes: 'Transplanting crew', tx_date: today, created_at: new Date().toISOString() },
    ],
    favorites: ['Tomato', 'Wheat'],
    seedListings: buildAllRegionalSeeds(),
    schemeApplications: {},
    diseaseReports: [],
    yieldPredictions: [],
  };
}

function loadDb() {
  try {
    const raw = localStorage.getItem(DB_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // ignore corrupted local storage
  }
  const fresh = createInitialDb();
  saveDb(fresh);
  return fresh;
}

function saveDb(db) {
  try {
    localStorage.setItem(DB_KEY, JSON.stringify(db));
  } catch {
    // storage quota guard: trim disease image thumbnails if needed
    if (db.diseaseReports?.length > 4) {
      db.diseaseReports = db.diseaseReports.slice(0, 4);
      try { localStorage.setItem(DB_KEY, JSON.stringify(db)); } catch {}
    }
  }
}

function weatherCodeToLabel(code) {
  if (code === 0) return 'Clear';
  if ([1, 2, 3].includes(code)) return 'Cloudy';
  if ([45, 48].includes(code)) return 'Foggy';
  if ([51, 53, 55, 56, 57].includes(code)) return 'Drizzle';
  if ([61, 63, 65, 66, 67, 80, 81, 82].includes(code)) return 'Rainy';
  if ([71, 73, 75, 77, 85, 86].includes(code)) return 'Snowy';
  if ([95, 96, 99].includes(code)) return 'Stormy';
  return 'Humid';
}

function nearestRegion(lat, lon) {
  let best = FARMING_REGIONS[3];
  let bestDist = Infinity;
  for (const r of FARMING_REGIONS) {
    const d = Math.hypot(Number(lat) - r.lat, Number(lon) - r.lon);
    if (d < bestDist) {
      bestDist = d;
      best = r;
    }
  }
  return best;
}

async function fetchDirectWeather(user) {
  const regFallback = FARMING_REGIONS.find((r) => r.name === user.region) || FARMING_REGIONS[3];
  const lat = Number(user.latitude ?? regFallback.lat);
  const lon = Number(user.longitude ?? regFallback.lon);

  try {
    const weatherUrl =
      `https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(lat)}&longitude=${encodeURIComponent(lon)}` +
      `&current=temperature_2m,relative_humidity_2m,precipitation,surface_pressure,wind_speed_10m,weather_code` +
      `&hourly=temperature_2m,precipitation_probability,weather_code` +
      `&daily=sunrise,sunset,temperature_2m_max,temperature_2m_min,precipitation_probability_max,uv_index_max,weather_code&timezone=auto`;
    const aqiUrl = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${encodeURIComponent(lat)}&longitude=${encodeURIComponent(lon)}&current=us_aqi`;

    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 5000);
    const [apiRes, aqiRes] = await Promise.all([
      fetch(weatherUrl, { signal: ctrl.signal }),
      fetch(aqiUrl, { signal: ctrl.signal }).catch(() => null),
    ]);
    clearTimeout(timer);
    if (!apiRes.ok) throw new Error(`Open-Meteo HTTP ${apiRes.status}`);
    const data = await apiRes.json();
    const aqiData = aqiRes && aqiRes.ok ? await aqiRes.json() : null;

    const fmtTime = (iso) => new Date(iso).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }).toLowerCase();
    const nowIndex = Math.max(0, new Date().getHours());
    const hourly = (data.hourly?.time || []).slice(nowIndex, nowIndex + 12).map((t, idx) => {
      const i = nowIndex + idx;
      return {
        time: new Date(t).toLocaleTimeString([], { hour: 'numeric' }),
        temp: Math.round(data.hourly.temperature_2m[i]),
        rainProb: data.hourly.precipitation_probability?.[i] ?? 0,
        condition: weatherCodeToLabel(data.hourly.weather_code?.[i]),
      };
    });
    const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const daily = (data.daily?.time || []).slice(0, 7).map((t, i) => ({
      day: i === 0 ? 'Today' : dayNames[new Date(t).getDay()],
      high: Math.round(data.daily.temperature_2m_max[i]),
      low: Math.round(data.daily.temperature_2m_min[i]),
      rainProb: data.daily.precipitation_probability_max?.[i] ?? 0,
      condition: weatherCodeToLabel(data.daily.weather_code?.[i]),
    }));

    return {
      location: user.location || regFallback.district,
      region: user.region || regFallback.name,
      soilType: user.soil_type || regFallback.soil,
      temperature: Math.round(data.current.temperature_2m),
      high: Math.round(data.daily.temperature_2m_max[0]),
      low: Math.round(data.daily.temperature_2m_min[0]),
      condition: weatherCodeToLabel(data.current.weather_code),
      humidity: Math.round(data.current.relative_humidity_2m),
      precipitationMl: data.current.precipitation,
      rainProbability: data.daily.precipitation_probability_max?.[0] ?? 10,
      pressurePa: Math.round(data.current.surface_pressure),
      windKmh: Math.round(data.current.wind_speed_10m),
      uvIndex: Math.round(data.daily.uv_index_max?.[0] ?? 5),
      aqi: Math.round(aqiData?.current?.us_aqi ?? 45),
      sunrise: fmtTime(data.daily.sunrise[0]),
      sunset: fmtTime(data.daily.sunset[0]),
      hourly,
      daily,
      live: true,
    };
  } catch {
    const nowHour = new Date().getHours();
    const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    return {
      location: user.location || `${regFallback.district}, ${regFallback.state}`,
      region: user.region || regFallback.name,
      soilType: user.soil_type || regFallback.soil,
      temperature: regFallback.temp,
      high: regFallback.temp + 3,
      low: regFallback.temp - 7,
      condition: regFallback.rainProb > 45 ? 'Rainy' : 'Humid',
      humidity: regFallback.humidity,
      precipitationMl: 4.2,
      rainProbability: regFallback.rainProb,
      pressurePa: 1011,
      windKmh: 14,
      uvIndex: 6,
      aqi: 48,
      sunrise: '6:05 am',
      sunset: '6:28 pm',
      hourly: Array.from({ length: 12 }, (_, i) => {
        const hr = (nowHour + i) % 24;
        return {
          time: `${hr % 12 || 12} ${hr >= 12 ? 'PM' : 'AM'}`,
          temp: Math.round(regFallback.temp + Math.sin((i / 12) * Math.PI) * 3 - 1),
          rainProb: Math.max(5, Math.min(90, regFallback.rainProb + (i % 3) * 5)),
          condition: regFallback.rainProb > 45 ? 'Rainy' : 'Partly Cloudy',
        };
      }),
      daily: Array.from({ length: 7 }, (_, i) => {
        const d = new Date();
        d.setDate(d.getDate() + i);
        return {
          day: i === 0 ? 'Today' : dayNames[d.getDay()],
          high: regFallback.temp + 3 - (i % 2),
          low: regFallback.temp - 7 + (i % 2),
          rainProb: Math.max(5, Math.min(85, regFallback.rainProb + (i % 4) * 6)),
          condition: regFallback.rainProb + (i % 4) * 6 > 45 ? 'Rainy' : 'Clear',
        };
      }),
      live: false,
    };
  }
}

async function analyzeLeafPixels(file, cropHint) {
  let greenRatio = 0.65;
  let yellowRatio = 0.10;
  let brownRatio = 0.08;
  let thumbUrl = '';

  if (file && typeof File !== 'undefined' && file instanceof Blob) {
    try {
      const objUrl = URL.createObjectURL(file);
      const stats = await new Promise((resolve) => {
        const img = new Image();
        img.onload = () => {
          const w = 96;
          const h = 96;
          const c = document.createElement('canvas');
          c.width = w;
          c.height = h;
          const ctx = c.getContext('2d');
          ctx.drawImage(img, 0, 0, w, h);
          const pixels = ctx.getImageData(0, 0, w, h).data;
          let gCnt = 0;
          let yCnt = 0;
          let bCnt = 0;
          const total = w * h;
          for (let i = 0; i < pixels.length; i += 4) {
            const r = pixels[i];
            const g = pixels[i + 1];
            const b = pixels[i + 2];
            if (g > r + 15 && g > b + 10) gCnt++;
            else if (r > 130 && g > 110 && b < 95) yCnt++;
            else if (r > b + 10 && g < 120 && r < 160) bCnt++;
          }
          const thumb = c.toDataURL('image/jpeg', 0.65);
          URL.revokeObjectURL(objUrl);
          resolve({ greenRatio: gCnt / total, yellowRatio: yCnt / total, brownRatio: bCnt / total, thumb });
        };
        img.onerror = () => {
          URL.revokeObjectURL(objUrl);
          resolve(null);
        };
        img.src = objUrl;
      });
      if (stats) {
        greenRatio = stats.greenRatio;
        yellowRatio = stats.yellowRatio;
        brownRatio = stats.brownRatio;
        thumbUrl = stats.thumb;
      }
    } catch {
      // Fallback to default ratios
    }
  }

  const lesionScore = yellowRatio + brownRatio;
  const cropFiltered = cropHint
    ? CROP_DISEASES.filter((d) => d.crop.toLowerCase() === String(cropHint).toLowerCase())
    : CROP_DISEASES;
  const pool = cropFiltered.length ? cropFiltered : CROP_DISEASES;

  let chosen;
  if (lesionScore < 0.14 && greenRatio >= 0.45) {
    chosen = pool.find((d) => d.disease === 'Healthy') || CROP_DISEASES.find((d) => d.id === 'tomato_healthy');
  } else {
    chosen = pool.find((d) => d.disease !== 'Healthy') || pool[0];
  }

  const severity =
    chosen.disease === 'Healthy'
      ? 'None'
      : lesionScore > 0.34
        ? 'High'
        : lesionScore > 0.18
          ? 'Medium'
          : 'Low';

  const band = chosen.confidenceBand || [0.76, 0.94];
  const conf = Math.min(band[1], Math.max(band[0], 0.8 + (greenRatio > 0.5 ? 0.08 : 0.04)));

  return { entry: chosen, severity, confidence: Number(conf.toFixed(2)), thumbUrl };
}

function makeResponse(config, status, data) {
  return {
    data,
    status,
    statusText: status >= 200 && status < 300 ? 'OK' : 'Error',
    headers: {},
    config,
  };
}

function makeError(config, status, message, extra = {}) {
  const err = new Error(message);
  err.config = config;
  err.response = { status, data: { error: message, ...extra } };
  return err;
}

function parseJsonBody(raw) {
  if (!raw) return {};
  if (typeof raw === 'object' && !(raw instanceof FormData)) return raw;
  try {
    return JSON.parse(raw);
  } catch {
    return {};
  }
}

export async function handleStandaloneRequest(config) {
  const method = String(config.method || 'get').toUpperCase();
  const rawUrl = String(config.url || '');
  const qIdx = rawUrl.indexOf('?');
  const path = qIdx >= 0 ? rawUrl.slice(0, qIdx) : rawUrl;
  const searchParams = new URLSearchParams(qIdx >= 0 ? rawUrl.slice(qIdx + 1) : '');
  const body = config.data instanceof FormData ? config.data : parseJsonBody(config.data);
  const db = loadDb();

  if (path === '/api/health') {
    return makeResponse(config, 200, { status: 'ok', service: 'agroguard-ai-standalone', standalone: true });
  }

  // AUTH
  if (path === '/api/auth/send-otp' && method === 'POST') {
    const identifier = String(body.identifier || '').trim();
    if (!identifier) throw makeError(config, 400, 'Please enter your mobile number or email address.');
    const otpArr = new Uint32Array(1);
    crypto.getRandomValues(otpArr);
    const code = String(100000 + (otpArr[0] % 900000));
    db.pendingOtp = { identifier, code, expiresAt: Date.now() + 5 * 60 * 1000 };
    saveDb(db);
    return makeResponse(config, 200, {
      success: true,
      demoCode: code,
      message: `On-device verification code generated for ${identifier}.`,
    });
  }

  if (path === '/api/auth/verify-otp' && method === 'POST') {
    const identifier = String(body.identifier || '').trim();
    const code = String(body.code || '').trim();
    if (!db.pendingOtp || db.pendingOtp.identifier !== identifier || Date.now() > (db.pendingOtp.expiresAt || 0)) {
      throw makeError(config, 400, 'Verification code expired or not requested. Click Resend OTP.');
    }
    if ((db.pendingOtp.attempts || 0) >= 5) {
      throw makeError(config, 429, 'Too many incorrect verification attempts. Request a new code.');
    }
    if (db.pendingOtp.code !== code) {
      db.pendingOtp.attempts = (db.pendingOtp.attempts || 0) + 1;
      saveDb(db);
      if (db.pendingOtp.attempts >= 5) {
        throw makeError(config, 429, 'Too many incorrect verification attempts. Request a new code.');
      }
      throw makeError(config, 400, 'Incorrect verification code.');
    }
    if (body.fullName) db.user.full_name = String(body.fullName).trim();
    if (identifier.includes('@')) db.user.email = identifier;
    else db.user.phone = identifier;
    db.pendingOtp = null;
    saveDb(db);
    return makeResponse(config, 200, {
      token: `standalone-jwt-${Date.now()}`,
      user: db.user,
    });
  }

  if (path === '/api/auth/social-demo' && method === 'POST') {
    const provider = String(body.provider || 'google');
    db.user.full_name = db.user.full_name || `${provider.charAt(0).toUpperCase() + provider.slice(1)} Farmer`;
    saveDb(db);
    return makeResponse(config, 200, {
      token: `standalone-jwt-${Date.now()}`,
      user: db.user,
    });
  }

  // PROFILE
  if (path === '/api/profile' && method === 'GET') {
    return makeResponse(config, 200, { user: db.user });
  }
  if (path === '/api/profile' && method === 'PATCH') {
    if (body.location !== undefined) db.user.location = body.location;
    if (body.fullName !== undefined) db.user.full_name = body.fullName;
    if (body.latitude !== undefined) db.user.latitude = body.latitude;
    if (body.longitude !== undefined) db.user.longitude = body.longitude;
    if (body.region !== undefined) db.user.region = body.region;
    if (body.stateName !== undefined) db.user.state_name = body.stateName;
    if (body.district !== undefined) db.user.district = body.district;
    if (body.soilType !== undefined) db.user.soil_type = body.soilType;
    if (body.language !== undefined) db.user.language = body.language;
    if (body.darkMode !== undefined) db.user.dark_mode = body.darkMode ? 1 : 0;
    if (body.safetyAccepted !== undefined) db.user.safety_accepted = body.safetyAccepted ? 1 : 0;
    saveDb(db);
    return makeResponse(config, 200, { success: true, user: db.user });
  }

  // LOCATION
  if (path === '/api/location/detect' && method === 'POST') {
    if (body.region) {
      const picked = FARMING_REGIONS.find((r) => r.name.toLowerCase() === String(body.region).toLowerCase()) || FARMING_REGIONS[3];
      Object.assign(db.user, {
        location: `${picked.district}, ${picked.state}`,
        state_name: picked.state,
        district: picked.district,
        region: picked.name,
        soil_type: picked.soil,
        latitude: picked.lat,
        longitude: picked.lon,
      });
      const stateData = STATE_PLANTATION[resolveStateKey(picked.state)];
      if (stateData?.zoneCrops) {
        stateData.zoneCrops.forEach((zc) => {
          const z = db.zones.find((item) => item.name === zc.name);
          if (z) Object.assign(z, zc);
        });
      }
      saveDb(db);
      return makeResponse(config, 200, { detected: picked, user: db.user });
    }
    if (body.latitude !== undefined && body.longitude !== undefined) {
      const lat = Number(body.latitude);
      const lon = Number(body.longitude);
      const near = nearestRegion(lat, lon);
      let stateName = near.state;
      let district = near.district;
      let city = near.district;
      try {
        const ctrl = new AbortController();
        const t = setTimeout(() => ctrl.abort(), 3500);
        const geoRes = await fetch(
          `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${encodeURIComponent(lat)}&longitude=${encodeURIComponent(lon)}&localityLanguage=en`,
          { signal: ctrl.signal }
        );
        clearTimeout(t);
        if (geoRes.ok) {
          const geo = await geoRes.json();
          stateName = geo.principalSubdivision || stateName;
          district = geo.locality || geo.city || district;
          city = geo.city || district;
        }
      } catch {
        // offline fallback to nearest region
      }
      const matched = FARMING_REGIONS.find((r) => stateName.toLowerCase().includes(r.name.toLowerCase())) || near;
      Object.assign(db.user, {
        location: `${city}, ${stateName}`,
        state_name: stateName,
        district,
        region: matched.name,
        soil_type: matched.soil,
        latitude: lat,
        longitude: lon,
      });
      saveDb(db);
      return makeResponse(config, 200, {
        detected: { state: stateName, district, village: city, region: matched.name, soil: matched.soil, latitude: lat, longitude: lon },
        user: db.user,
      });
    }
    const fb = FARMING_REGIONS[3];
    return makeResponse(config, 200, { detected: fb, user: db.user, fallbackUsed: true });
  }

  // WEATHER (live Open-Meteo directly from phone)
  if (path === '/api/weather' && method === 'GET') {
    const weather = await fetchDirectWeather(db.user);
    return makeResponse(config, 200, weather);
  }

  // DISEASE DETECTION
  if (path === '/api/disease/dataset' && method === 'GET') {
    return makeResponse(config, 200, { diseases: CROP_DISEASES });
  }
  if (path === '/api/disease/history' && method === 'GET') {
    return makeResponse(config, 200, { reports: db.diseaseReports });
  }
  if (path === '/api/disease/detect' && method === 'POST') {
    if (body instanceof FormData) {
      const file = body.get('image');
      const cropHint = body.get('crop') || '';
      const analyzed = await analyzeLeafPixels(file, cropHint);
      const { entry, severity, confidence, thumbUrl } = analyzed;
      const report = {
        id: genId('scan'),
        crop: entry.crop,
        disease_name: entry.disease,
        severity,
        confidence,
        image_name: file?.name || 'captured-leaf.jpg',
        image_url: thumbUrl,
        created_at: new Date().toISOString(),
      };
      db.diseaseReports.unshift(report);
      db.diseaseReports = db.diseaseReports.slice(0, 12);
      saveDb(db);
      return makeResponse(config, 200, {
        source: 'on_device_cv',
        imageUrl: thumbUrl,
        result: {
          ...entry,
          severity,
          confidence,
        },
      });
    }

    const sampleId = body.sampleId;
    const found = CROP_DISEASES.find((d) => d.id === sampleId) || CROP_DISEASES[0];
    const severity = found.disease === 'Healthy' ? 'None' : (found.severityLevels?.[1] || found.severityLevels?.[0] || 'Medium');
    const conf = found.confidenceBand ? Number(((found.confidenceBand[0] + found.confidenceBand[1]) / 2).toFixed(2)) : 0.88;
    const report = {
      id: genId('sample'),
      crop: found.crop,
      disease_name: found.disease,
      severity,
      confidence: conf,
      image_name: `${found.id}.sample`,
      image_url: '',
      created_at: new Date().toISOString(),
    };
    db.diseaseReports.unshift(report);
    db.diseaseReports = db.diseaseReports.slice(0, 12);
    saveDb(db);
    return makeResponse(config, 200, {
      source: 'on_device_cv',
      imageUrl: '',
      result: { ...found, severity, confidence: conf },
    });
  }

  // YIELD PREDICTION
  if (path === '/api/yield/history' && method === 'GET') {
    return makeResponse(config, 200, { predictions: db.yieldPredictions });
  }
  if (path === '/api/yield/estimate' && method === 'POST') {
    const { crop, area, areaHectares, soil, soilQuality, irrigation, fertilizer, season, rainfallMm } = body;
    const rawArea = areaHectares ?? area;
    const numericArea = Number(rawArea);
    const key = String(crop || '').trim().toLowerCase();
    if (!crop || !numericArea || numericArea <= 0 || !BASE_YIELD_PER_HECTARE[key]) {
      throw makeError(config, 400, 'Please enter a supported crop and positive land area.');
    }
    const isAcres = areaHectares === undefined && area !== undefined;
    const areaInHectares = isAcres ? numericArea * 0.404686 : numericArea;
    let factor = 1;
    const s = String(soil || soilQuality || 'average').toLowerCase();
    factor *= s === 'poor' || s === 'sandy' ? 0.85 : s === 'clay' ? 0.94 : 1.12;
    const irr = String(irrigation || 'drip').toLowerCase();
    factor *= irr === 'drip' || irr === 'true' ? 1.15 : irr === 'sprinkler' ? 1.04 : 0.84;
    const fert = String(fertilizer || 'moderate').toLowerCase();
    factor *= fert === 'high' ? 1.1 : fert === 'low' ? 0.88 : 1.0;
    if (rainfallMm !== undefined && rainfallMm !== null && rainfallMm !== '') {
      const rain = Number(rainfallMm);
      if (!Number.isNaN(rain)) factor *= rain < 250 ? 0.82 : rain > 1200 ? 0.91 : 1.05;
    }
    const perHectare = Math.round(BASE_YIELD_PER_HECTARE[key] * factor * 100) / 100;
    const totalYield = Math.round(perHectare * areaInHectares * 100) / 100;
    const estProfit = Math.round(totalYield * 15000);
    const result = {
      crop,
      area: numericArea,
      areaUnit: isAcres ? 'Acres' : 'Hectares',
      areaHectares: Math.round(areaInHectares * 100) / 100,
      season: season || 'Kharif',
      estimatedYieldPerHectare: perHectare,
      estimatedTotalYield: totalYield,
      expectedYield: `${totalYield} Tons`,
      estimatedProduction: `${totalYield} Tons (${perHectare} t/ha)`,
      estimatedProfitInr: estProfit,
      expectedProfit: `₹${estProfit.toLocaleString('en-IN')}`,
      harvestDate: 'In ~100 days',
      accuracy: 89,
      status: factor >= 1.12 ? 'EXCELLENT' : factor >= 0.95 ? 'GOOD' : 'AVERAGE',
      unit: 'tons',
      source: 'on_device_agronomy',
      recommendations: [
        'Maintain balanced soil nutrients and moisture',
        'Monitor crops weekly for early disease symptoms',
      ],
    };
    db.yieldPredictions.unshift({
      id: genId('yld'),
      crop,
      area: numericArea,
      unit_area: result.areaUnit,
      season: result.season,
      expected_yield: totalYield,
      expected_profit: estProfit,
      harvest_date: result.harvestDate,
      confidence: 89,
      yield_category: result.status,
      created_at: new Date().toISOString(),
    });
    db.yieldPredictions = db.yieldPredictions.slice(0, 15);
    saveDb(db);
    return makeResponse(config, 200, { prediction: result });
  }

  // FARM OVERVIEW & ZONES
  if (path === '/api/farm/overview' && method === 'GET') {
    const zones = db.zones;
    const healthScore = zones.length
      ? Math.round(zones.reduce((s, z) => s + z.health_pct, 0) / zones.length)
      : 0;
    const healthLabel = healthScore < 40 ? 'Poor' : healthScore < 70 ? 'Fair' : healthScore >= 90 ? 'Excellent' : 'Good';
    return makeResponse(config, 200, {
      farm: db.farm,
      coordinates: {
        latitude: db.user.latitude ?? 18.5204,
        longitude: db.user.longitude ?? 73.8567,
        region: db.user.region || 'Maharashtra',
        location: db.user.location || 'Pune, Maharashtra',
      },
      health: { score: healthScore, label: healthLabel },
      zones,
      resources: { waterUsagePct: 68, waterLitersToday: 4200, electricityKwh: 34.5, labourActive: 6, equipmentOnline: 4 },
      schedule: [
        { id: 's1', time: '06:30 AM', task: 'Drip irrigation — Zone A (Tomato)', status: 'Completed' },
        { id: 's2', time: '09:00 AM', task: 'Leaf inspection — Zone B (Rice)', status: 'In Progress' },
        { id: 's3', time: '04:30 PM', task: 'Soil moisture check & irrigation — Zone C (Wheat)', status: 'Pending' },
      ],
    });
  }
  if (path === '/api/farm/activity' && method === 'GET') {
    return makeResponse(config, 200, { activity: db.activity });
  }
  if (path === '/api/farm/activity' && method === 'POST') {
    const item = { id: genId('act'), action: String(body.action || ''), notes: body.notes || null, created_at: new Date().toISOString() };
    db.activity.unshift(item);
    saveDb(db);
    return makeResponse(config, 200, { success: true, id: item.id });
  }
  if (/^\/api\/farm\/zones\/([^/]+)\/irrigate$/.test(path) && method === 'POST') {
    const zId = path.split('/')[4];
    const z = db.zones.find((item) => item.id === zId);
    if (!z) throw makeError(config, 404, 'Zone not found');
    z.moisture = Math.min(82, (z.moisture || 50) + 18);
    z.health_pct = Math.min(98, (z.health_pct || 70) + 8);
    z.status = z.health_pct >= 85 ? 'Healthy' : z.health_pct >= 68 ? 'Good' : 'Needs Attention';
    z.disease_risk = z.health_pct >= 80 ? 'Low' : 'Medium';
    db.activity.unshift({ id: genId('act'), action: `Irrigated ${z.name} (${z.crop})`, notes: `Moisture raised to ${z.moisture}%`, created_at: new Date().toISOString() });
    saveDb(db);
    return makeResponse(config, 200, { success: true });
  }
  if (path === '/api/farm/zones' && method === 'POST') {
    if (!body.name || !body.crop) throw makeError(config, 400, 'Zone name and crop are required');
    const hp = Math.max(0, Math.min(100, Number(body.healthPct ?? 88)));
    const zone = {
      id: genId('zone'),
      farm_id: db.farm.id,
      name: String(body.name).trim(),
      crop: String(body.crop).trim(),
      status: hp >= 85 ? 'Healthy' : hp >= 68 ? 'Good' : 'Needs Attention',
      health_pct: hp,
      temperature: Number(body.temperature ?? 27),
      humidity: Number(body.humidity ?? 65),
      moisture: Number(body.moisture ?? 65),
      disease_risk: hp >= 80 ? 'Low' : hp >= 65 ? 'Medium' : 'High',
      note: body.note || `${body.crop} monitoring active`,
    };
    db.zones.push(zone);
    saveDb(db);
    return makeResponse(config, 200, { success: true, zone });
  }
  if (/^\/api\/farm\/zones\/([^/]+)$/.test(path) && method === 'DELETE') {
    const zId = path.split('/')[4];
    db.zones = db.zones.filter((item) => item.id !== zId);
    saveDb(db);
    return makeResponse(config, 200, { success: true });
  }

  // MARKET & SEED LISTINGS
  if (path === '/api/market/prices' && method === 'GET') {
    const favSet = new Set(db.favorites);
    return makeResponse(config, 200, {
      prices: MARKET_CATALOG.map((p) => ({ ...p, favorite: favSet.has(p.crop) })),
      favorites: db.favorites,
      region: db.user.region || null,
      liveSource: false,
      note: 'Reference Indian APMC / Government MSP rates (on-device standalone catalog)',
    });
  }
  if (path === '/api/market/favorites' && method === 'POST') {
    const crop = String(body.crop || '');
    if (db.favorites.includes(crop)) db.favorites = db.favorites.filter((c) => c !== crop);
    else if (crop) db.favorites.push(crop);
    saveDb(db);
    return makeResponse(config, 200, { favorites: db.favorites });
  }
  if (path === '/api/seed-listings' && method === 'GET') {
    const existingKeys = new Set(db.seedListings.map((l) => `${l.location}|${l.variety}`));
    for (const s of buildAllRegionalSeeds()) {
      if (!existingKeys.has(`${s.location}|${s.variety}`)) db.seedListings.push(s);
    }
    const stateParam = searchParams.get('state');
    let filtered = db.seedListings;
    if (stateParam && stateParam !== 'All') {
      const cleanState = resolveStateKey(stateParam).toLowerCase();
      filtered = filtered.filter(
        (l) => String(l.location || '').toLowerCase().includes(cleanState) || l.seller_id === db.user.id
      );
    }
    return makeResponse(config, 200, {
      listings: filtered,
      activeState: stateParam === 'All' ? 'All' : resolveStateKey(stateParam || db.user.state_name || db.user.region),
      availableStates: AVAILABLE_STATES,
    });
  }
  if (path === '/api/seed-listings/plantation' && method === 'GET') {
    const stateParam = searchParams.get('state');
    const key = stateParam && stateParam !== 'All'
      ? resolveStateKey(stateParam)
      : resolveStateKey(db.user.state_name || db.user.region);
    const data = STATE_PLANTATION[key];
    return makeResponse(config, 200, {
      state: data.state,
      soil: data.soil,
      seasons: data.seasons,
      plantationGuide: data.plantationGuide || [],
      availableStates: AVAILABLE_STATES,
    });
  }
  if (path === '/api/seed-listings/mine' && method === 'GET') {
    return makeResponse(config, 200, { listings: db.seedListings.filter((l) => l.seller_id === db.user.id) });
  }
  if (path === '/api/seed-listings' && method === 'POST') {
    const listing = {
      id: genId('seed'),
      seller_id: db.user.id,
      seller_name: db.user.full_name || 'Farmer',
      seller_type: 'Farmer',
      crop: body.crop || 'Tomato',
      variety: body.variety || '',
      price_per_kg: body.pricePerKg ?? null,
      quantity_kg: body.quantityKg ?? null,
      location: body.location || db.user.location,
      description: body.description || '',
      recommended: 0,
      created_at: new Date().toISOString(),
    };
    db.seedListings.unshift(listing);
    saveDb(db);
    return makeResponse(config, 200, { success: true, listing });
  }
  if (/^\/api\/seed-listings\/([^/]+)$/.test(path) && method === 'DELETE') {
    const id = path.split('/')[3];
    db.seedListings = db.seedListings.filter((l) => l.id !== id);
    saveDb(db);
    return makeResponse(config, 200, { success: true });
  }

  // ALERTS
  if (path === '/api/alerts' && method === 'GET') {
    const cat = searchParams.get('category');
    const unread = searchParams.get('unread');
    let list = db.alerts;
    if (cat && cat !== 'All') list = list.filter((a) => a.category.toLowerCase() === cat.toLowerCase());
    if (unread === '1') list = list.filter((a) => !a.is_read);
    const unreadCount = db.alerts.filter((a) => !a.is_read).length;
    return makeResponse(config, 200, { alerts: list, unreadCount });
  }
  if (path === '/api/alerts/read-all' && method === 'POST') {
    db.alerts.forEach((a) => { a.is_read = 1; });
    saveDb(db);
    return makeResponse(config, 200, { success: true });
  }
  if (/^\/api\/alerts\/([^/]+)\/read$/.test(path) && method === 'PATCH') {
    const id = path.split('/')[3];
    const target = db.alerts.find((a) => a.id === id);
    if (target) target.is_read = 1;
    saveDb(db);
    return makeResponse(config, 200, { success: true });
  }

  // EXPENSES
  if (path === '/api/expenses' && method === 'GET') {
    let totalIncome = 0;
    let totalExpenses = 0;
    const byCrop = {};
    for (const tx of db.transactions) {
      const amt = Number(tx.amount) || 0;
      const crop = tx.crop || 'General';
      if (!byCrop[crop]) byCrop[crop] = { crop, income: 0, expense: 0 };
      if (tx.type === 'income') {
        totalIncome += amt;
        byCrop[crop].income += amt;
      } else {
        totalExpenses += amt;
        byCrop[crop].expense += amt;
      }
    }
    const cropComparison = Object.values(byCrop).map((c) => ({ ...c, profit: c.income - c.expense }));
    return makeResponse(config, 200, {
      transactions: db.transactions,
      summary: { totalIncome, totalExpenses, netProfit: totalIncome - totalExpenses },
      cropComparison,
    });
  }
  if (path === '/api/expenses' && method === 'POST') {
    const tx = {
      id: genId('tx'),
      type: String(body.type || 'expense').toLowerCase(),
      category: String(body.category || 'Farm Input'),
      crop: String(body.crop || 'General'),
      amount: Number(body.amount) || 0,
      notes: body.notes || null,
      tx_date: body.txDate || new Date().toISOString().slice(0, 10),
      created_at: new Date().toISOString(),
    };
    db.transactions.unshift(tx);
    saveDb(db);
    return makeResponse(config, 200, { success: true, transaction: tx });
  }
  if (/^\/api\/expenses\/([^/]+)$/.test(path) && method === 'DELETE') {
    const id = path.split('/')[3];
    db.transactions = db.transactions.filter((t) => t.id !== id);
    saveDb(db);
    return makeResponse(config, 200, { success: true });
  }

  // SCHEMES
  if (path === '/api/schemes' && method === 'GET') {
    return makeResponse(config, 200, {
      schemes: SCHEMES.map((s) => ({ ...s, application: db.schemeApplications[s.id] || null })),
    });
  }
  if (/^\/api\/schemes\/([^/]+)\/apply$/.test(path) && method === 'POST') {
    const id = path.split('/')[3];
    const appRec = { id: genId('app'), scheme_id: id, status: 'Submitted', applied_at: new Date().toISOString() };
    db.schemeApplications[id] = appRec;
    saveDb(db);
    return makeResponse(config, 200, { success: true, application: appRec });
  }

  // STATS & ANALYTICS
  if (path === '/api/stats' && method === 'GET') {
    const diseaseCases = db.diseaseReports.length;
    const highRiskCases = db.diseaseReports.filter((r) => ['High', 'Critical'].includes(r.severity)).length;
    const latestY = db.yieldPredictions[0];
    const unreadAlerts = db.alerts.filter((a) => !a.is_read).length;
    return makeResponse(config, 200, {
      totalYieldTons: latestY ? latestY.expected_yield : 4.8,
      latestYieldCrop: latestY?.crop || null,
      yieldChangePct: 15,
      diseaseCases,
      highRiskCases,
      unreadAlerts,
      diseaseRisk: highRiskCases > 0 ? 'Elevated' : diseaseCases > 0 ? 'Moderate' : 'Low',
    });
  }
  if (path === '/api/analytics' && method === 'GET') {
    return makeResponse(config, 200, {
      reports: db.diseaseReports,
      yields: db.yieldPredictions,
      transactions: db.transactions,
    });
  }

  // AI ASSISTANT
  if (path === '/api/assistant/chat' && method === 'POST') {
    const q = String(body.message || '').toLowerCase();
    const region = db.user.region || db.user.location || 'your region';
    let reply = '';
    if (q.includes('weather') || q.includes('rain') || q.includes('temp')) {
      reply = `Live Open-Meteo telemetry for ${region} is available on the Weather screen. Keep drainage channels clear ahead of rain advisories.`;
    } else if (q.includes('disease') || q.includes('blight') || q.includes('spot') || q.includes('leaf') || q.includes('pest')) {
      const last = db.diseaseReports[0];
      reply = last
        ? `Your latest on-device scan recorded ${last.crop} (${last.disease_name}, ${last.severity} severity). Open Detect Disease for treatment & pesticide guidance.`
        : `Open Detect Disease to scan Tomato, Rice, Potato, Cotton, Wheat, Corn, Banana, Mango, Chilli, or Sugarcane leaves with your rear camera.`;
    } else if (q.includes('yield') || q.includes('profit') || q.includes('harvest')) {
      reply = `Open Predict Yield to estimate tonnage per hectare/acre and expected profit (₹) for your ${db.user.soil_type || 'Loamy'} soil.`;
    } else if (q.includes('price') || q.includes('market') || q.includes('msp')) {
      reply = `Check Market Prices for reference APMC mandi & MSP rates (Tomato ₹2,240/q, Rice ₹2,480/q, Wheat ₹2,410/q, Cotton ₹7,380/q).`;
    } else if (q.includes('scheme') || q.includes('kisan') || q.includes('subsidy') || q.includes('insurance')) {
      reply = `Browse Government Schemes for PM-KISAN (₹6,000/yr), PMFBY Crop Insurance, PM-KUSUM Solar Pump, and Micro-Irrigation grants.`;
    } else {
      reply = `Hello from AgroGuard AI! Your farm (${db.user.location}, ${db.zones.length} active zones) is running smoothly. Ask me about crop diseases, weather, yield estimates, mandi prices, or schemes.`;
    }
    return makeResponse(config, 200, { reply, source: 'on_device_assistant' });
  }

  throw makeError(config, 404, `Unknown endpoint in standalone mode: ${path}`);
}
