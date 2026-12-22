import http from 'k6/http';
import { check, sleep } from 'k6';

const BASE_URL = __ENV.BASE_URL || 'http://127.0.0.1:4000';
const VUS = Number(__ENV.VUS || 100);
const DURATION = __ENV.DURATION || '1m';
const THINK_TIME_SEC = Number(__ENV.THINK_TIME_SEC || 0.2);
const REPORT_DIR = __ENV.REPORT_DIR || 'reports';

export const options = {
  vus: VUS,
  duration: DURATION,
  thresholds: {
    http_req_failed: ['rate<0.01'],
    http_req_duration: ['p(95)<2000'],
    checks: ['rate>0.99'],
  },
};

const ENDPOINTS = [
  { name: 'GET /api/health', path: '/api/health', auth: false },
  { name: 'GET /api/farm/overview', path: '/api/farm/overview', auth: true },
  { name: 'GET /api/market/prices', path: '/api/market/prices', auth: true },
  { name: 'GET /api/seed-listings', path: '/api/seed-listings', auth: false },
  { name: 'GET /api/seed-listings/plantation', path: '/api/seed-listings/plantation', auth: false },
  { name: 'GET /api/yield/supported-crops', path: '/api/yield/supported-crops', auth: false },
  { name: 'GET /api/alerts', path: '/api/alerts', auth: true },
  { name: 'GET /api/schemes', path: '/api/schemes', auth: true },
  { name: 'GET /api/expenses', path: '/api/expenses', auth: true },
  { name: 'GET /api/stats', path: '/api/stats', auth: true },
  { name: 'GET /api/disease/dataset', path: '/api/disease/dataset', auth: false },
];

export function setup() {
  const email = 'loadtest.user@agroguard.ai';
  const sendRes = http.post(
    `${BASE_URL}/api/auth/send-otp`,
    JSON.stringify({ identifier: email, channel: 'email' }),
    { headers: { 'Content-Type': 'application/json' } }
  );
  if (sendRes.status < 200 || sendRes.status >= 300) {
    throw new Error(`Auth send-otp failed (${sendRes.status}): ${sendRes.body}`);
  }

  const sendBody = sendRes.json();
  const verifyRes = http.post(
    `${BASE_URL}/api/auth/verify-otp`,
    JSON.stringify({
      identifier: email,
      code: sendBody.demoCode || '123456',
      fullName: 'Load Test Farmer',
    }),
    { headers: { 'Content-Type': 'application/json' } }
  );
  if (verifyRes.status < 200 || verifyRes.status >= 300) {
    throw new Error(`Auth verify-otp failed (${verifyRes.status}): ${verifyRes.body}`);
  }

  const verifyBody = verifyRes.json();
  if (!verifyBody.token) {
    throw new Error('Auth verify-otp did not return a JWT token');
  }

  return { token: verifyBody.token };
}

export default function (data) {
  const target = ENDPOINTS[(__VU + __ITER) % ENDPOINTS.length];
  const headers = target.auth
    ? { Authorization: `Bearer ${data.token}` }
    : {};

  const res = http.get(`${BASE_URL}${target.path}`, {
    headers,
    tags: { endpoint: target.name },
  });

  check(res, {
    'status is 2xx': (r) => r.status >= 200 && r.status < 300,
  });

  if (THINK_TIME_SEC > 0) {
    sleep(THINK_TIME_SEC);
  }
}

function round(val) {
  return Number((Number(val || 0)).toFixed(2));
}

export function handleSummary(data) {
  const reqs = data.metrics.http_reqs?.values || {};
  const dur = data.metrics.http_req_duration?.values || {};
  const failed = data.metrics.http_req_failed?.values || {};
  const checksMetric = data.metrics.checks?.values || {};

  const totalRequests = Number(reqs.count || 0);
  const rps = round(reqs.rate);
  const errorRatePct = round((failed.rate || 0) * 100);
  const failedCount = Number(failed.passes || 0);
  const passedCount = Math.max(0, totalRequests - failedCount);

  const latency = {
    min: round(dur.min),
    avg: round(dur.avg),
    med: round(dur.med),
    p90: round(dur['p(90)']),
    p95: round(dur['p(95)']),
    max: round(dur.max),
  };

  const durationSec = round((data.state?.testRunDurationMs || 0) / 1000);
  const executedAt = new Date().toISOString();

  const consoleLines = [
    '',
    '=== AGROGUARD AI — k6 BASELINE LOAD TEST RESULTS ===',
    `Target         : ${BASE_URL}`,
    `Virtual Users  : ${VUS} concurrent | Configured Duration: ${DURATION} | Actual: ${durationSec}s`,
    `Total Requests : ${totalRequests} (${passedCount} OK, ${failedCount} Failed, ${errorRatePct}% Error Rate)`,
    `Checks Passed  : ${checksMetric.passes || 0} / ${(checksMetric.passes || 0) + (checksMetric.fails || 0)}`,
    `Requests/sec   : ${rps} req/sec (RPS)`,
    `Response Time  : Min ${latency.min}ms | Avg ${latency.avg}ms | Med ${latency.med}ms | P95 ${latency.p95}ms | Max ${latency.max}ms`,
    '====================================================',
    '',
  ].join('\n');

  const jsonReport = {
    tool: 'k6',
    config: {
      baseUrl: BASE_URL,
      virtualUsers: VUS,
      duration: DURATION,
      thinkTimeSec: THINK_TIME_SEC,
    },
    summary: {
      durationSec,
      totalRequests,
      ok: passedCount,
      fail: failedCount,
      errorRatePct,
      rps,
      latencyMs: latency,
    },
    timestamp: executedAt,
  };

  const loadStatus = errorRatePct < 1 && latency.p95 < 2000 && totalRequests > 0 ? '✅ Pass' : '❌ Fail';

  const mdReport = [
    '# ⚡ AgroGuard AI — k6 Baseline Load Test Report',
    '',
    `**Tool:** k6 | **Status:** ${loadStatus}  `,
    `**Target:** \`${BASE_URL}\`  `,
    `**Virtual Users:** ${VUS} concurrent  `,
    `**Duration:** ${durationSec}s (Configured: \`${DURATION}\`)  `,
    `**Executed At:** ${executedAt}`,
    '',
    '## Overall Performance Summary',
    '',
    '| Metric | Measured Value | Status |',
    '|---|---|---|',
    `| **Total Requests** | ${totalRequests} (${passedCount} OK, ${failedCount} failed) | ${failedCount === 0 ? '✅ Pass' : '❌ Fail'} |`,
    `| **Error Rate** | ${errorRatePct}% | ${errorRatePct < 1 ? '✅ Pass' : '❌ Fail'} |`,
    `| **Throughput (RPS)** | **${rps} req/sec** | ${rps > 0 ? '✅ Pass' : '❌ Fail'} |`,
    `| **Min Response Time** | ${latency.min} ms | ✅ Pass |`,
    `| **Average Response Time** | **${latency.avg} ms** | ✅ Pass |`,
    `| **Median Response Time** | ${latency.med} ms | ✅ Pass |`,
    `| **P90 Response Time** | ${latency.p90} ms | ✅ Pass |`,
    `| **P95 Response Time** | ${latency.p95} ms | ${latency.p95 < 2000 ? '✅ Pass' : '❌ Fail'} |`,
    `| **Max Response Time** | ${latency.max} ms | ✅ Pass |`,
  ].join('\n');

  return {
    stdout: consoleLines,
    [`${REPORT_DIR}/baseline-load-report.json`]: JSON.stringify(jsonReport, null, 2),
    [`${REPORT_DIR}/baseline-load-report.md`]: mdReport,
  };
}
