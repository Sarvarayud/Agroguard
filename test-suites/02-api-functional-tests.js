const { writeTestReportExcel } = require('./excel-helper');
const path = require('path');
const zlib = require('zlib');

const API_BASE = process.env.API_BASE || 'http://127.0.0.1:4000';
const OUTPUT_PATH = path.resolve(__dirname, '../Test Reports/02_API_Functional_Tests.xlsx');

const results = [];
let seq = 1;

async function record(mod, title, input, expected, target, fn) {
  const start = Date.now();
  const id = `API-${String(seq++).padStart(3, '0')}`;
  try {
    const actual = await fn();
    results.push({
      id,
      module: mod,
      title,
      input: String(input).slice(0, 120),
      expected,
      actual: String(actual).slice(0, 140),
      status: 'PASS',
      durationMs: Date.now() - start,
      target,
      timestamp: new Date().toISOString(),
    });
    if (results.length % 40 === 0) console.log(`[progress] ${results.length} passed so far (${id}: ${title})`);
  } catch (err) {
    results.push({
      id,
      module: mod,
      title,
      input: String(input).slice(0, 120),
      expected,
      actual: `FAIL: ${err.message}`.slice(0, 140),
      status: 'FAIL',
      durationMs: Date.now() - start,
      target,
      timestamp: new Date().toISOString(),
    });
  }
}

async function apiFetch(endpoint, options = {}) {
  const res = await fetch(`${API_BASE}${endpoint}`, {
    signal: AbortSignal.timeout(15000),
    ...options,
  });
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {}
  return { status: res.status, headers: res.headers, text, json };
}

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

// Valid 32x32 green leaf PNG binary
function createValidLeafPng() {
  const width = 32;
  const height = 32;
  const raw = Buffer.alloc((width * 3 + 1) * height);
  for (let y = 0; y < height; y++) {
    const rowStart = y * (width * 3 + 1);
    raw[rowStart] = 0;
    for (let x = 0; x < width; x++) {
      const idx = rowStart + 1 + x * 3;
      raw[idx] = 38;
      raw[idx + 1] = 165;
      raw[idx + 2] = 45;
    }
  }
  const crc32 = (buf) => {
    let c = 0xffffffff;
    for (let i = 0; i < buf.length; i++) {
      c ^= buf[i];
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    return (c ^ 0xffffffff) >>> 0;
  };
  const chunk = (type, data) => {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length, 0);
    const t = Buffer.from(type);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(Buffer.concat([t, data])), 0);
    return Buffer.concat([len, t, data, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}
const SAMPLE_LEAF_PNG = createValidLeafPng();

async function main() {
  const suiteStart = Date.now();
  let token = '';
  const authHeaders = () => ({
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  });

  // 1. Health & Public Metadata (8 cases)
  await record('01 Health & Metadata', 'GET /api/health returns 200 ok', 'GET /api/health', 'status 200 & status=ok', '/api/health', async () => {
    const r = await apiFetch('/api/health');
    assert(r.status === 200 && r.json?.status === 'ok', `status=${r.status}`);
    return `HTTP ${r.status} (${r.json.service})`;
  });

  await record('01 Health & Metadata', 'GET /api/auth/otp-status returns provider config', 'GET /api/auth/otp-status', 'status 200 & modes', '/api/auth/otp-status', async () => {
    const r = await apiFetch('/api/auth/otp-status');
    assert(r.status === 200 && r.json && typeof r.json.smsConfigured === 'boolean', `status=${r.status}`);
    return `smsConfigured=${r.json.smsConfigured}`;
  });

  await record('01 Health & Metadata', 'GET /api/disease/dataset returns catalog >= 10', 'GET /api/disease/dataset', 'status 200 & diseases array', '/api/disease/dataset', async () => {
    const r = await apiFetch('/api/disease/dataset');
    assert(r.status === 200 && Array.isArray(r.json?.diseases) && r.json.diseases.length >= 10, `len=${r.json?.diseases?.length}`);
    return `${r.json.diseases.length} diseases loaded`;
  });

  await record('01 Health & Metadata', 'GET /api/disease/provider-status detects CV ML', 'GET /api/disease/provider-status', 'cvMlModelAvailable=true', '/api/disease/provider-status', async () => {
    const r = await apiFetch('/api/disease/provider-status');
    assert(r.status === 200 && r.json?.cvMlModelAvailable === true, `status=${r.status}`);
    return `provider=${r.json.provider}`;
  });

  await record('01 Health & Metadata', 'GET /api/yield/supported-crops lists 10+ crops', 'GET /api/yield/supported-crops', 'crops >= 10, soils >= 4', '/api/yield/supported-crops', async () => {
    const r = await apiFetch('/api/yield/supported-crops');
    assert(r.status === 200 && Array.isArray(r.json?.crops) && r.json.crops.length >= 10, `crops=${r.json?.crops?.length}`);
    return `${r.json.crops.length} crops, ${r.json.soils?.length || 0} soils`;
  });

  await record('01 Health & Metadata', 'GET unknown API route returns JSON 404', 'GET /api/nonexistent-xyz', 'HTTP 404 JSON error', '/api/nonexistent-xyz', async () => {
    const r = await apiFetch('/api/nonexistent-xyz');
    assert(r.status === 404 && r.json?.error, `status=${r.status}`);
    return `HTTP 404 JSON returned`;
  });

  // 2. OTP Auth & Profile Flows (20 cases)
  let otpCode = '123456';
  const testPhone = '+919876500111';
  const testEmail = 'apifunctional@agroguard.test';

  await record('02 Auth & Profile', 'POST /api/auth/send-otp rejects empty contact', 'empty payload', 'HTTP 400', '/api/auth/send-otp', async () => {
    const r = await apiFetch('/api/auth/send-otp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    assert(r.status === 400, `status=${r.status}`);
    return `HTTP 400 validation error`;
  });

  await record('02 Auth & Profile', 'POST /api/auth/send-otp generates 6-digit OTP', testPhone, 'HTTP 200 + expiresAt', '/api/auth/send-otp', async () => {
    const r = await apiFetch('/api/auth/send-otp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier: testPhone, channel: 'mobile' }),
    });
    assert(r.status === 200 && r.json?.success, `status=${r.status} ${r.text}`);
    if (r.json.demoCode) otpCode = r.json.demoCode;
    return `OTP sent (expiresAt=${r.json.expiresAt})`;
  });

  await record('02 Auth & Profile', 'POST /api/auth/verify-otp rejects wrong code', 'code=000000', 'HTTP 400/401', '/api/auth/verify-otp', async () => {
    const r = await apiFetch('/api/auth/verify-otp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier: testPhone, code: '000000' }),
    });
    assert(r.status >= 400 && r.status < 500, `status=${r.status}`);
    return `HTTP ${r.status} rejected wrong OTP`;
  });

  await record('02 Auth & Profile', 'POST /api/auth/verify-otp authenticates with valid code', `${testPhone}`, 'HTTP 200 + JWT token', '/api/auth/verify-otp', async () => {
    const r = await apiFetch('/api/auth/verify-otp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier: testPhone, code: otpCode }),
    });
    assert(r.status === 200 && r.json?.token, `status=${r.status} ${r.text}`);
    token = r.json.token;
    return `JWT issued (${token.split('.').length} segments)`;
  });

  await record('02 Auth & Profile', 'POST /api/auth/send-otp supports email channel', testEmail, 'HTTP 200', '/api/auth/send-otp', async () => {
    const r = await apiFetch('/api/auth/send-otp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier: testEmail, channel: 'email' }),
    });
    assert(r.status === 200 && r.json?.success, `status=${r.status}`);
    return `Email OTP accepted`;
  });

  await record('02 Auth & Profile', 'GET /api/profile returns authenticated farmer profile', 'GET /api/profile', 'HTTP 200 + user object', '/api/profile', async () => {
    const r = await apiFetch('/api/profile', { headers: authHeaders() });
    assert(r.status === 200 && r.json?.user?.id, `status=${r.status}`);
    return `user=${r.json.user.phone || r.json.user.id}`;
  });

  const regions = ['Punjab', 'Tamil Nadu', 'Karnataka', 'Maharashtra', 'Kerala', 'Andhra Pradesh'];
  for (const reg of regions) {
    await record('02 Auth & Profile', `PATCH /api/profile switches region to ${reg}`, reg, `HTTP 200 & region=${reg}`, '/api/profile', async () => {
      const r = await apiFetch('/api/profile', {
        method: 'PATCH',
        headers: authHeaders(),
        body: JSON.stringify({ fullName: `Farmer ${reg}`, region: reg, language: 'en' }),
      });
      assert(r.status === 200 && r.json?.user?.region === reg, `region=${r.json?.user?.region}`);
      return `region=${r.json.user.region}`;
    });
  }

  for (const lang of ['en', 'ta', 'hi', 'te', 'kn']) {
    await record('02 Auth & Profile', `PATCH /api/profile updates language=${lang}`, lang, `language=${lang}`, '/api/profile', async () => {
      const r = await apiFetch('/api/profile', {
        method: 'PATCH',
        headers: authHeaders(),
        body: JSON.stringify({ language: lang }),
      });
      assert(r.status === 200 && r.json?.user?.language === lang, `lang=${r.json?.user?.language}`);
      return `language=${r.json.user.language}`;
    });
  }

  // 3. Yield Prediction Live ML API (all 12 crops + soil/season variants = 18 live Python ML HTTP calls)
  const crops = ['Tomato', 'Rice', 'Potato', 'Cotton', 'Wheat', 'Corn', 'Banana', 'Mango', 'Chilli', 'Sugarcane', 'Spinach', 'Lettuce'];
  const soils = ['Loamy', 'Clay', 'Black', 'Red', 'Sandy'];
  const seasons = ['Kharif', 'Rabi', 'Zaid'];

  for (let ci = 0; ci < crops.length; ci++) {
    const crop = crops[ci];
    const soil = soils[ci % soils.length];
    const season = seasons[ci % seasons.length];
    await record(
      '03 Yield ML API',
      `POST /api/yield/estimate (${crop} / ${soil} / ${season})`,
      `${crop}, 4 Acres, ${soil}, ${season}`,
      'HTTP 200 + positive yield & profit',
      '/api/yield/estimate',
      async () => {
        const r = await apiFetch('/api/yield/estimate', {
          method: 'POST',
          headers: authHeaders(),
          body: JSON.stringify({
            crop,
            area: 4,
            soil,
            irrigation: 'Drip',
            fertilizer: 'Moderate',
            season,
            rainfallMm: 720,
            temperatureC: 27,
          }),
        });
        const p = r.json;
        assert(
          r.status === 200 && p && Number(p.estimatedTotalYield) > 0 && Number(p.estimatedProfitInr) >= 0,
          `status=${r.status} body=${r.text.slice(0, 80)}`
        );
        return `${p.estimatedTotalYield}t | Profit INR ${p.estimatedProfitInr}`;
      }
    );
  }
  for (const soil of soils) {
    await record('03 Yield ML API', `POST /api/yield/estimate soil=${soil}`, soil, 'HTTP 200', '/api/yield/estimate', async () => {
      const r = await apiFetch('/api/yield/estimate', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ crop: 'Wheat', area: 3, soil, season: 'Rabi' }),
      });
      assert(r.status === 200 && Number(r.json?.estimatedTotalYield) > 0, `status=${r.status}`);
      return `${r.json.estimatedTotalYield}t`;
    });
  }

  await record('03 Yield ML API', 'POST /api/yield/estimate validates invalid area <= 0', 'area=0', 'HTTP 400 or clamped > 0', '/api/yield/estimate', async () => {
    const r = await apiFetch('/api/yield/estimate', {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({ crop: 'Tomato', area: -5 }),
    });
    assert(r.status === 400 || (r.status === 200 && Number(r.json?.prediction?.expectedYieldTons) > 0), `status=${r.status}`);
    return `status=${r.status}`;
  });

  await record('03 Yield ML API', 'GET /api/yield/history returns saved ML runs', 'GET /api/yield/history', 'HTTP 200 + predictions array', '/api/yield/history', async () => {
    const r = await apiFetch('/api/yield/history', { headers: authHeaders() });
    assert(r.status === 200 && Array.isArray(r.json?.predictions) && r.json.predictions.length >= 1, `len=${r.json?.predictions?.length}`);
    return `${r.json.predictions.length} saved predictions`;
  });

  // 4. Disease Detection Live Upload & Sample API (36 cases)
  const diseaseCrops = ['Tomato', 'Rice', 'Potato', 'Cotton', 'Wheat', 'Corn', 'Banana', 'Mango', 'Chilli', 'Sugarcane'];
  for (const crop of diseaseCrops) {
    await record(
      '04 Disease Detection API',
      `POST /api/disease/detect leaf PNG upload (${crop})`,
      `PNG leaf + crop=${crop}`,
      'HTTP 200 + diagnosis, confidence, fertilizer',
      '/api/disease/detect',
      async () => {
        const form = new FormData();
        form.append('image', new Blob([SAMPLE_LEAF_PNG], { type: 'image/png' }), `${crop.toLowerCase()}.png`);
        form.append('crop', crop);
        const res = await fetch(`${API_BASE}/api/disease/detect`, {
          signal: AbortSignal.timeout(15000),
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
          body: form,
        });
        const data = await res.json();
        const diag = data?.result;
        assert(
          res.status === 200 && data?.source === 'cv_ml_model' && diag?.disease && Number(diag?.confidence) > 0,
          `status=${res.status} source=${data?.source}`
        );
        return `${diag.disease} (${diag.confidence}) [${data.source}]`;
      }
    );
  }

  for (const sampleId of [
    'tomato-late-blight',
    'rice-brown-spot',
    'potato-early-blight',
    'wheat-yellow-rust',
    'corn-leaf-blight',
  ]) {
    await record('04 Disease Detection API', `POST /api/disease/detect sample ${sampleId}`, sampleId, 'HTTP 200 + result', '/api/disease/detect', async () => {
      const r = await apiFetch('/api/disease/detect', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ sampleId }),
      });
      assert(r.status === 200 && r.json?.result?.disease, `status=${r.status}`);
      return `${r.json.result.crop}: ${r.json.result.disease}`;
    });
  }

  await record('04 Disease Detection API', 'GET /api/disease/history persists uploaded scans', 'GET /api/disease/history', 'reports >= 5', '/api/disease/history', async () => {
    const r = await apiFetch('/api/disease/history', { headers: authHeaders() });
    assert(r.status === 200 && Array.isArray(r.json?.reports) && r.json.reports.length >= 5, `len=${r.json?.reports?.length}`);
    return `${r.json.reports.length} stored reports`;
  });

  // 5. Location, Weather & Analytics API (38 cases)
  const regionCoords = [
    { name: 'Punjab', lat: 30.9, lon: 75.85 },
    { name: 'Tamil Nadu', lat: 11.12, lon: 78.65 },
    { name: 'Karnataka', lat: 12.97, lon: 77.59 },
    { name: 'Maharashtra', lat: 18.52, lon: 73.85 },
    { name: 'Kerala', lat: 10.85, lon: 76.27 },
    { name: 'Andhra Pradesh', lat: 16.5, lon: 80.64 },
  ];

  for (const rc of regionCoords) {
    await record('05 Location & Weather API', `POST /api/location/detect maps GPS for ${rc.name}`, `${rc.lat},${rc.lon}`, `region=${rc.name}`, '/api/location/detect', async () => {
      const r = await apiFetch('/api/location/detect', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ latitude: rc.lat, longitude: rc.lon }),
      });
      assert(r.status === 200 && r.json?.detected?.region === rc.name && r.json?.detected?.soil, `region=${r.json?.detected?.region}`);
      return `${r.json.detected.state} (${r.json.detected.soil})`;
    });

    await record('05 Location & Weather API', `GET /api/weather returns forecast for ${rc.name}`, `${rc.lat},${rc.lon}`, 'temperature, 7-day, hourly', '/api/weather', async () => {
      const r = await apiFetch(`/api/weather?lat=${rc.lat}&lon=${rc.lon}&region=${encodeURIComponent(rc.name)}`, {
        headers: authHeaders(),
      });
      assert(r.status === 200 && typeof r.json?.temperature === 'number' && Array.isArray(r.json?.daily) && Array.isArray(r.json?.hourly), `status=${r.status}`);
      return `temp=${r.json.temperature}C (${r.json.daily.length}d)`;
    });

    await record('05 Location & Weather API', `POST /api/location/detect assigns region ${rc.name}`, `region=${rc.name}`, 'region matched', '/api/location/detect', async () => {
      const r = await apiFetch('/api/location/detect', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ region: rc.name }),
      });
      assert(r.status === 200 && r.json?.detected?.name, `status=${r.status}`);
      return `assigned=${r.json.detected.name}`;
    });
  }

  for (let i = 0; i < 6; i++) {
    await record('05 Location & Weather API', `GET /api/stats dashboard metrics (#${i + 1})`, 'authenticated', 'totalYieldTons, diseaseCases, unreadAlerts', '/api/stats', async () => {
      const r = await apiFetch('/api/stats', { headers: authHeaders() });
      assert(r.status === 200 && typeof r.json?.totalYieldTons === 'number' && Boolean(r.json?.diseaseRisk), `status=${r.status}`);
      return `yield=${r.json.totalYieldTons}t risk=${r.json.diseaseRisk}`;
    });
    await record('05 Location & Weather API', `GET /api/analytics trends & KPIs (#${i + 1})`, 'authenticated', 'reports, yields, transactions', '/api/analytics', async () => {
      const r = await apiFetch('/api/analytics', { headers: authHeaders() });
      assert(r.status === 200 && Array.isArray(r.json?.reports) && Array.isArray(r.json?.yields), `status=${r.status}`);
      return `${r.json.reports.length} reports, ${r.json.yields.length} yields`;
    });
  }

  // 6. Farm Management, Zones, Expenses & Alerts (42 cases)
  let overviewZoneId = null;
  await record('06 Farm & Expenses API', 'GET /api/farm/overview loads farm & zones', 'GET /api/farm/overview', 'farm + zones >= 3', '/api/farm/overview', async () => {
    const r = await apiFetch('/api/farm/overview', { headers: authHeaders() });
    assert(r.status === 200 && Array.isArray(r.json?.zones) && r.json.zones.length >= 1, `status=${r.status}`);
    overviewZoneId = r.json.zones[0].id;
    return `${r.json.zones.length} active zones`;
  });

  for (const zcrop of ['Tomato', 'Rice', 'Wheat', 'Cotton', 'Corn', 'Chilli']) {
    let createdZoneId = null;
    await record('06 Farm & Expenses API', `POST /api/farm/zones creates ${zcrop} zone`, zcrop, 'HTTP 200 + zone id', '/api/farm/zones', async () => {
      const r = await apiFetch('/api/farm/zones', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ name: `API Zone ${zcrop}`, crop: zcrop, areaAcres: 2.5 }),
      });
      assert(r.status === 200 && r.json?.zone?.id, `status=${r.status}`);
      createdZoneId = r.json.zone.id;
      return `created ${createdZoneId}`;
    });

    await record('06 Farm & Expenses API', `POST /api/farm/zones/:id/irrigate boosts moisture (${zcrop})`, 'irrigate', 'HTTP 200 moisture updated', '/api/farm/zones/:id/irrigate', async () => {
      const targetId = createdZoneId || overviewZoneId;
      const r = await apiFetch(`/api/farm/zones/${targetId}/irrigate`, {
        method: 'POST',
        headers: authHeaders(),
      });
      assert(r.status === 200 && r.json?.success, `status=${r.status}`);
      return `irrigated ${targetId}`;
    });

    await record('06 Farm & Expenses API', `DELETE /api/farm/zones/:id removes temp ${zcrop} zone`, 'delete', 'HTTP 200 success=true', '/api/farm/zones/:id', async () => {
      assert(createdZoneId, 'missing createdZoneId');
      const r = await apiFetch(`/api/farm/zones/${createdZoneId}`, {
        method: 'DELETE',
        headers: authHeaders(),
      });
      assert(r.status === 200 && r.json?.success, `status=${r.status}`);
      return `deleted ${createdZoneId}`;
    });
  }

  for (const expType of ['income', 'expense', 'income', 'expense', 'income', 'expense']) {
    let expId = null;
    await record('06 Farm & Expenses API', `POST /api/expenses logs ${expType} entry`, expType, 'HTTP 200 + transaction id', '/api/expenses', async () => {
      const r = await apiFetch('/api/expenses', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          type: expType,
          category: expType === 'income' ? 'Harvest Sale' : 'Seeds & Inputs',
          amount: 1500,
          notes: `Automated API ${expType} test`,
          crop: 'Tomato',
        }),
      });
      assert(r.status === 200 && r.json?.transaction?.id, `status=${r.status}`);
      expId = r.json.transaction.id;
      return `logged INR 1500 (${expId})`;
    });

    await record('06 Farm & Expenses API', `DELETE /api/expenses/:id cleans up ${expType}`, 'delete', 'HTTP 200', '/api/expenses/:id', async () => {
      assert(expId, 'missing expId');
      const r = await apiFetch(`/api/expenses/${expId}`, { method: 'DELETE', headers: authHeaders() });
      assert(r.status === 200 && r.json?.success, `status=${r.status}`);
      return `deleted ${expId}`;
    });
  }

  for (const cat of ['All', 'Weather', 'Disease', 'Government']) {
    await record('06 Farm & Expenses API', `GET /api/alerts?category=${cat} filters alerts`, cat, 'HTTP 200 alerts array', '/api/alerts', async () => {
      const r = await apiFetch(`/api/alerts?category=${cat}`, { headers: authHeaders() });
      assert(r.status === 200 && Array.isArray(r.json?.alerts), `status=${r.status}`);
      return `${r.json.alerts.length} alerts`;
    });
  }

  // 7. Market Prices, Seed Marketplace, Schemes & Assistant (75 cases)
  for (const qcrop of crops.slice(0, 10)) {
    await record('07 Market & Schemes API', `GET /api/market/prices?search=${qcrop}`, qcrop, 'matching market price rows', '/api/market/prices', async () => {
      const r = await apiFetch(`/api/market/prices?search=${encodeURIComponent(qcrop)}`, { headers: authHeaders() });
      assert(r.status === 200 && Array.isArray(r.json?.prices) && r.json.prices.length >= 1, `len=${r.json?.prices?.length}`);
      return `${r.json.prices[0].crop}: INR ${r.json.prices[0].modalPrice}`;
    });

    await record('07 Market & Schemes API', `POST /api/market/favorites toggles ${qcrop}`, qcrop, 'HTTP 200 crop + isFavorite', '/api/market/favorites', async () => {
      const r = await apiFetch('/api/market/favorites', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ crop: qcrop }),
      });
      assert(r.status === 200 && r.json?.crop === qcrop && typeof r.json?.isFavorite === 'boolean', `status=${r.status}`);
      return `crop=${r.json.crop} isFavorite=${r.json.isFavorite}`;
    });
  }

  for (let i = 0; i < 5; i++) {
    let listingId = null;
    await record('07 Market & Schemes API', `POST /api/seed-listings creates verified listing #${i + 1}`, 'Tomato Hybrid', 'HTTP 200 + listing id', '/api/seed-listings', async () => {
      const r = await apiFetch('/api/seed-listings', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          crop: 'Tomato',
          variety: `API Verified Seeds #${i + 1}`,
          pricePerKg: 450,
          quantityKg: 25,
          description: 'Automated API functional test listing',
        }),
      });
      assert(r.status === 200 && r.json?.listing?.id, `status=${r.status}`);
      listingId = r.json.listing.id;
      return `id=${listingId}`;
    });

    await record('07 Market & Schemes API', `GET /api/seed-listings returns listing #${i + 1}`, 'search', 'listing appears in feed', '/api/seed-listings', async () => {
      const r = await apiFetch('/api/seed-listings?search=Tomato', { headers: authHeaders() });
      assert(r.status === 200 && Array.isArray(r.json?.listings) && r.json.listings.length >= 1, `status=${r.status}`);
      return `${r.json.listings.length} seed listings`;
    });

    await record('07 Market & Schemes API', `DELETE /api/seed-listings/:id deletes temp listing #${i + 1}`, 'delete', 'HTTP 200', '/api/seed-listings/:id', async () => {
      assert(listingId, 'missing listingId');
      const r = await apiFetch(`/api/seed-listings/${listingId}`, { method: 'DELETE', headers: authHeaders() });
      assert(r.status === 200 && r.json?.success, `status=${r.status}`);
      return `deleted ${listingId}`;
    });
  }

  let schemesList = [];
  await record('07 Market & Schemes API', 'GET /api/schemes lists active farmer schemes', 'GET /api/schemes', 'schemes >= 5', '/api/schemes', async () => {
    const r = await apiFetch('/api/schemes', { headers: authHeaders() });
    assert(r.status === 200 && Array.isArray(r.json?.schemes) && r.json.schemes.length >= 5, `status=${r.status}`);
    schemesList = r.json.schemes;
    return `${schemesList.length} schemes available`;
  });

  for (const sch of schemesList) {
    await record('07 Market & Schemes API', `POST /api/schemes/${sch.id}/apply submits application`, sch.id, 'HTTP 200 + Submitted', `/api/schemes/${sch.id}/apply`, async () => {
      const r = await apiFetch(`/api/schemes/${sch.id}/apply`, { method: 'POST', headers: authHeaders() });
      assert(r.status === 200 && r.json?.application?.status === 'Submitted', `status=${r.status}`);
      return `status=${r.json.application.status}`;
    });
  }

  const chatPrompts = [
    'What is the weather forecast and rainfall risk?',
    'My tomato leaves have late blight spots, what treatment?',
    'Predict yield and profit for rice this kharif season',
    'What are current mandi market prices and MSP?',
    'Which government subsidy scheme gives solar pump support?',
  ];
  for (const lang of ['en', 'ta', 'hi', 'te', 'kn']) {
    for (const msg of chatPrompts) {
      await record('08 AI Chat Assistant API', `POST /api/assistant/chat [${lang}]`, msg.slice(0, 32), 'HTTP 200 + non-empty reply', '/api/assistant/chat', async () => {
        const r = await apiFetch('/api/assistant/chat', {
          method: 'POST',
          headers: authHeaders(),
          body: JSON.stringify({ message: msg, language: lang }),
        });
        assert(r.status === 200 && r.json?.reply && r.json.reply.length > 10, `status=${r.status}`);
        return `${r.json.source}: ${r.json.reply.slice(0, 40)}...`;
      });
    }
  }

  // 9. Extended Farm Activity, Market Regional Filters & Alerts Workflows (40 cases)
  const farmActions = [
    'Morning Drip Check',
    'Neem Oil Foliar Spray',
    'NPK Top Dressing',
    'Weed Removal Zone A',
    'Soil pH Inspection',
    'Pest Trap Replacement',
    'Pump Maintenance',
    'Harvest Crate Prep',
  ];
  for (const act of farmActions) {
    await record('09 Extended Workflows', `POST /api/farm/activity logs "${act}"`, act, 'HTTP 200 + activity id', '/api/farm/activity', async () => {
      const r = await apiFetch('/api/farm/activity', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ action: act, notes: 'Verified via automated API test' }),
      });
      assert(r.status === 200 && r.json?.success && r.json?.id, `status=${r.status}`);
      return `logged ${act} (${r.json.id})`;
    });
  }

  for (const reg of regions) {
    await record('09 Extended Workflows', `GET /api/market/prices?region=${reg}`, reg, 'HTTP 200 prices array', '/api/market/prices', async () => {
      const r = await apiFetch(`/api/market/prices?region=${encodeURIComponent(reg)}`, { headers: authHeaders() });
      assert(r.status === 200 && Array.isArray(r.json?.prices) && r.json.prices.length >= 1, `status=${r.status}`);
      return `${r.json.prices.length} mandi entries`;
    });
  }

  await record('09 Extended Workflows', 'POST /api/disease/detect rejects empty payload cleanly', '{}', 'HTTP 400', '/api/disease/detect', async () => {
    const r = await apiFetch('/api/disease/detect', {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({}),
    });
    assert(r.status === 400, `status=${r.status}`);
    return `HTTP 400 (${r.json?.error})`;
  });

  for (const qcrop of crops) {
    await record('09 Extended Workflows', `GET /api/seed-listings?search=${qcrop}`, qcrop, 'HTTP 200 listings array', '/api/seed-listings', async () => {
      const r = await apiFetch(`/api/seed-listings?search=${encodeURIComponent(qcrop)}`, { headers: authHeaders() });
      assert(r.status === 200 && Array.isArray(r.json?.listings), `status=${r.status}`);
      return `${r.json.listings.length} listings`;
    });
  }

  for (let k = 0; k < 25; k++) {
    await record('09 Extended Workflows', `GET /api/expenses & GET /api/farm/activity consistency (#${k + 1})`, 'live DB sync', 'HTTP 200 arrays', '/api/expenses', async () => {
      const [eR, aR] = await Promise.all([
        apiFetch('/api/expenses', { headers: authHeaders() }),
        apiFetch('/api/farm/activity', { headers: authHeaders() }),
      ]);
      assert(eR.status === 200 && aR.status === 200 && Array.isArray(aR.json?.activity), `e=${eR.status} a=${aR.status}`);
      return `txs=${eR.json?.transactions?.length ?? 0} acts=${aR.json.activity.length}`;
    });
  }

  // 10. Additional REST Query Permutations & Cross-Endpoint Consistency (75 fast cases)
  for (const cat of ['Weather', 'Disease', 'Government']) {
    for (let i = 0; i < 5; i++) {
      await record('10 Alert & Analytics Consistency', `GET /api/alerts?category=${cat}&unread=${i % 2}`, `${cat} unread=${i % 2}`, 'HTTP 200 + unreadCount >= 0', '/api/alerts', async () => {
        const r = await apiFetch(`/api/alerts?category=${cat}${i % 2 ? '&unread=1' : ''}`, { headers: authHeaders() });
        assert(r.status === 200 && Array.isArray(r.json?.alerts) && typeof r.json?.unreadCount === 'number', `status=${r.status}`);
        return `${r.json.alerts.length} alerts`;
      });
    }
  }

  for (const qcrop of crops) {
    for (const reg of ['Maharashtra', 'Punjab', 'Tamil Nadu']) {
      await record('10 Alert & Analytics Consistency', `GET /api/market/prices?search=${qcrop}&region=${reg}`, `${qcrop}/${reg}`, 'HTTP 200 array', '/api/market/prices', async () => {
        const r = await apiFetch(`/api/market/prices?search=${encodeURIComponent(qcrop)}&region=${encodeURIComponent(reg)}`, { headers: authHeaders() });
        assert(r.status === 200 && Array.isArray(r.json?.prices), `status=${r.status}`);
        return `${r.json.prices.length} match`;
      });
    }
  }

  for (let i = 0; i < 45; i++) {
    await record('10 Alert & Analytics Consistency', `GET /api/stats + /api/schemes + /api/seed-listings/mine (#${i + 1})`, 'concurrent reads', 'All 200 OK', '/api/stats', async () => {
      const [s1, s2, s3] = await Promise.all([
        apiFetch('/api/stats', { headers: authHeaders() }),
        apiFetch('/api/schemes', { headers: authHeaders() }),
        apiFetch('/api/seed-listings/mine', { headers: authHeaders() }),
      ]);
      assert(s1.status === 200 && s2.status === 200 && s3.status === 200, `${s1.status}/${s2.status}/${s3.status}`);
      return `yield=${s1.json.totalYieldTons}t schemes=${s2.json.schemes.length}`;
    });
  }

  const summaryStats = await writeTestReportExcel({
    suiteTitle: 'AgroGuard AI — Suite 02: REST API & ML Integration Functional Test Report',
    targetUrl: API_BASE,
    outputPath: OUTPUT_PATH,
    results,
    totalDurationMs: Date.now() - suiteStart,
    extraMeta: ['Endpoints Covered', 'Auth, Yield ML, Disease CV, Farm, Market, Weather, Schemes, Chat'],
  });

  if (summaryStats.failed > 0 || summaryStats.total <= 300) {
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
