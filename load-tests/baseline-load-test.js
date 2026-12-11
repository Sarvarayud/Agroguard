const fs = require('fs');
const http = require('http');
const https = require('https');
const path = require('path');

const BASE_URL = process.env.BASE_URL || 'http://127.0.0.1:4000';
const VUS = Number(process.env.VUS || 100);
const DURATION_SEC = Number(process.env.DURATION_SEC || 60);
const THINK_TIME_MS = Number(process.env.THINK_TIME_MS || 200);
const REPORT_DIR = path.resolve(__dirname, 'reports');

const parsedBase = new URL(BASE_URL);
const isHttps = parsedBase.protocol === 'https:';
const clientLib = isHttps ? https : http;
const agent = new clientLib.Agent({ keepAlive: true, maxSockets: VUS + 50 });

function requestOnce(method, routePath, token = null, bodyObj = null) {
  return new Promise((resolve) => {
    const start = process.hrtime.bigint();
    const payload = bodyObj ? JSON.stringify(bodyObj) : null;
    const headers = { Connection: 'keep-alive' };
    if (token) headers.Authorization = `Bearer ${token}`;
    if (payload) {
      headers['Content-Type'] = 'application/json';
      headers['Content-Length'] = Buffer.byteLength(payload);
    }

    const req = clientLib.request(
      {
        hostname: parsedBase.hostname,
        port: parsedBase.port || (isHttps ? 443 : 80),
        path: routePath,
        method,
        headers,
        agent,
        timeout: 10000,
      },
      (res) => {
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => {
          const ms = Number(process.hrtime.bigint() - start) / 1e6;
          resolve({
            ok: res.statusCode >= 200 && res.statusCode < 300,
            status: res.statusCode,
            ms,
            body: Buffer.concat(chunks).toString('utf8'),
          });
        });
      }
    );

    req.on('timeout', () => {
      req.destroy(new Error('Request timeout'));
    });

    req.on('error', (err) => {
      const ms = Number(process.hrtime.bigint() - start) / 1e6;
      resolve({ ok: false, status: 0, ms, error: err.message });
    });

    if (payload) req.write(payload);
    req.end();
  });
}

function percentile(sorted, p) {
  if (!sorted.length) return 0;
  const idx = Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1);
  return sorted[idx];
}

function summarizeLatencies(samples) {
  if (!samples.length) {
    return { count: 0, min: 0, avg: 0, p50: 0, p95: 0, p99: 0, max: 0 };
  }
  const sorted = samples.slice().sort((a, b) => a - b);
  const sum = sorted.reduce((a, b) => a + b, 0);
  return {
    count: sorted.length,
    min: Number(sorted[0].toFixed(2)),
    avg: Number((sum / sorted.length).toFixed(2)),
    p50: Number(percentile(sorted, 50).toFixed(2)),
    p95: Number(percentile(sorted, 95).toFixed(2)),
    p99: Number(percentile(sorted, 99).toFixed(2)),
    max: Number(sorted[sorted.length - 1].toFixed(2)),
  };
}

async function authenticate() {
  const email = 'loadtest.user@agroguard.ai';
  const sendRes = await requestOnce('POST', '/api/auth/send-otp', null, { identifier: email, channel: 'email' });
  if (!sendRes.ok) throw new Error(`Auth send-otp failed (${sendRes.status})`);
  const sendJson = JSON.parse(sendRes.body);
  const verifyRes = await requestOnce('POST', '/api/auth/verify-otp', null, {
    identifier: email,
    code: sendJson.demoCode || '123456',
    fullName: 'Load Test Farmer',
  });
  if (!verifyRes.ok) throw new Error(`Auth verify-otp failed (${verifyRes.status})`);
  return JSON.parse(verifyRes.body).token;
}

async function main() {
  console.log(`Starting Baseline Load Test -> ${BASE_URL}`);
  console.log(`Virtual Users: ${VUS} | Duration: ${DURATION_SEC}s | Think Time: ${THINK_TIME_MS}ms`);

  const token = await authenticate();

  const endpoints = [
    { name: 'GET /api/health', path: '/api/health', auth: false },
    { name: 'GET /api/farm/overview', path: '/api/farm/overview', auth: true },
    { name: 'GET /api/market/prices', path: '/api/market/prices', auth: true },
    { name: 'GET /api/alerts', path: '/api/alerts', auth: true },
    { name: 'GET /api/schemes', path: '/api/schemes', auth: true },
    { name: 'GET /api/expenses', path: '/api/expenses', auth: true },
    { name: 'GET /api/stats', path: '/api/stats', auth: true },
    { name: 'GET /api/disease/dataset', path: '/api/disease/dataset', auth: false },
  ];

  const allLatencies = [];
  const perEndpoint = new Map();
  endpoints.forEach((e) => perEndpoint.set(e.name, { ok: 0, fail: 0, latencies: [] }));

  let totalOk = 0;
  let totalFail = 0;
  const endTime = Date.now() + DURATION_SEC * 1000;
  const testStart = Date.now();

  async function runVirtualUser(vuId) {
    let step = vuId % endpoints.length;
    while (Date.now() < endTime) {
      const target = endpoints[step % endpoints.length];
      step++;
      const res = await requestOnce('GET', target.path, target.auth ? token : null);
      allLatencies.push(res.ms);
      const bucket = perEndpoint.get(target.name);
      bucket.latencies.push(res.ms);
      if (res.ok) {
        totalOk++;
        bucket.ok++;
      } else {
        totalFail++;
        bucket.fail++;
      }
      if (THINK_TIME_MS > 0 && Date.now() < endTime) {
        await new Promise((r) => setTimeout(r, THINK_TIME_MS));
      }
    }
  }

  await Promise.all(Array.from({ length: VUS }, (_, i) => runVirtualUser(i)));
  const elapsedSec = (Date.now() - testStart) / 1000;
  agent.destroy();

  const totalReqs = totalOk + totalFail;
  const rps = Number((totalReqs / Math.max(0.1, elapsedSec)).toFixed(2));
  const errorRate = Number(((totalFail / Math.max(1, totalReqs)) * 100).toFixed(2));
  const overall = summarizeLatencies(allLatencies);

  console.log('\n=== BASELINE LOAD TEST RESULTS ===');
  console.log(`Elapsed Time : ${elapsedSec.toFixed(2)}s`);
  console.log(`Total Requests: ${totalReqs} (${totalOk} OK, ${totalFail} Failed, ${errorRate}% Error Rate)`);
  console.log(`Throughput   : ${rps} req/sec (RPS)`);
  console.log(`Response Time: Min ${overall.min}ms | Avg ${overall.avg}ms | P95 ${overall.p95}ms | P99 ${overall.p99}ms | Max ${overall.max}ms`);

  const breakdown = endpoints.map((e) => {
    const b = perEndpoint.get(e.name);
    const s = summarizeLatencies(b.latencies);
    return {
      endpoint: e.name,
      requests: b.ok + b.fail,
      ok: b.ok,
      fail: b.fail,
      rps: Number(((b.ok + b.fail) / Math.max(0.1, elapsedSec)).toFixed(2)),
      ...s,
    };
  });

  fs.mkdirSync(REPORT_DIR, { recursive: true });
  const jsonReport = {
    config: { baseUrl: BASE_URL, virtualUsers: VUS, durationSec: DURATION_SEC, thinkTimeMs: THINK_TIME_MS },
    summary: { elapsedSec: Number(elapsedSec.toFixed(2)), totalRequests: totalReqs, ok: totalOk, fail: totalFail, errorRatePct: errorRate, rps, latencyMs: overall },
    endpoints: breakdown,
    timestamp: new Date().toISOString(),
  };
  fs.writeFileSync(path.join(REPORT_DIR, 'baseline-load-report.json'), JSON.stringify(jsonReport, null, 2), 'utf8');

  const md = [
    '# AgroGuard AI — Baseline Load Test Report',
    '',
    `**Target:** \`${BASE_URL}\`  `,
    `**Virtual Users:** ${VUS} concurrent  `,
    `**Duration:** ${elapsedSec.toFixed(2)}s (Target: ${DURATION_SEC}s)  `,
    `**Executed At:** ${jsonReport.timestamp}`,
    '',
    '## Overall Performance Summary',
    '',
    '| Metric | Measured Value |',
    '|---|---|',
    `| **Total Requests** | ${totalReqs} (${totalOk} passed, ${totalFail} failed) |`,
    `| **Error Rate** | ${errorRate}% |`,
    `| **Throughput (RPS)** | **${rps} req/sec** |`,
    `| **Min Response Time** | ${overall.min} ms |`,
    `| **Average Response Time** | **${overall.avg} ms** |`,
    `| **P95 Response Time** | ${overall.p95} ms |`,
    `| **P99 Response Time** | ${overall.p99} ms |`,
    `| **Max Response Time** | ${overall.max} ms |`,
    '',
    '## Per-Endpoint Breakdown',
    '',
    '| Endpoint | Requests | Errors | RPS | Min (ms) | Avg (ms) | P95 (ms) | Max (ms) |',
    '|---|---:|---:|---:|---:|---:|---:|---:|',
    ...breakdown.map(
      (b) => `| \`${b.endpoint}\` | ${b.requests} | ${b.fail} | ${b.rps} | ${b.min} | ${b.avg} | ${b.p95} | ${b.max} |`
    ),
  ];
  fs.writeFileSync(path.join(REPORT_DIR, 'baseline-load-report.md'), md.join('\n'), 'utf8');
  console.log(`Saved report: ${path.join(REPORT_DIR, 'baseline-load-report.md')}`);
}

main().catch((err) => {
  console.error('Load test failed:', err);
  process.exit(1);
});
