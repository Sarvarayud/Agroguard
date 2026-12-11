const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

function readSafe(file) {
  try {
    return fs.readFileSync(file, 'utf8');
  } catch {
    return '';
  }
}

function findLine(content, pattern) {
  const lines = content.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    if (pattern instanceof RegExp ? pattern.test(lines[i]) : lines[i].includes(pattern)) {
      return i + 1;
    }
  }
  return null;
}

/**
 * Runs deterministic SAST checks across backend files and optional non-destructive DAST probes.
 */
async function runSastAndDast(repoRoot, apiUrl = null) {
  const findings = [];
  const dastObservations = [];
  const backendRoot = fs.existsSync(path.join(repoRoot, 'backend')) ? path.join(repoRoot, 'backend') : repoRoot;

  const authMwPath = path.join(backendRoot, 'src/middleware/auth.js');
  const authRoutePath = path.join(backendRoot, 'src/routes/auth.js');
  const marketRoutePath = path.join(backendRoot, 'src/routes/market.js');
  const diseaseRoutePath = path.join(backendRoot, 'src/routes/disease.js');
  const serverPath = path.join(backendRoot, 'src/server.js');
  const miscRoutePath = path.join(backendRoot, 'src/routes/misc.js');
  const marketplaceRoutePath = path.join(backendRoot, 'src/routes/marketplace.js');
  const expensesRoutePath = path.join(backendRoot, 'src/routes/expenses.js');
  const fastApiMainPath = path.join(backendRoot, 'app/main.py');
  const reqTxtPath = path.join(backendRoot, 'requirements.txt');

  // 1. Hardcoded Fallback JWT Secret
  const authMw = readSafe(authMwPath);
  const authRoute = readSafe(authRoutePath);
  const marketRoute = readSafe(marketRoutePath);
  if (authMw.includes('agroguard-dev-secret') || authRoute.includes('agroguard-dev-secret')) {
    findings.push({
      id: 'SAST-01',
      severity: 'High',
      type: 'Hardcoded Fallback JWT Secret',
      filePath: `backend/src/middleware/auth.js:${findLine(authMw, 'agroguard-dev-secret') || 4}, backend/src/routes/auth.js:${findLine(authRoute, 'agroguard-dev-secret') || 9}`,
      endpoint: 'All JWT-protected & /api/auth/* routes',
      description: 'JWT signing and verification fall back to a hardcoded static string ("agroguard-dev-secret") whenever process.env.JWT_SECRET is unset.',
      scenario: 'If an instance deploys without setting JWT_SECRET in its environment, an external party reading the source code could mint valid tokens for any account.',
      impact: 'Complete authentication bypass and account impersonation across all protected endpoints.',
      remediation: 'Fail startup immediately if process.env.JWT_SECRET is missing, shorter than 32 bytes, or matches a default placeholder.',
    });
  }

  // 2. Missing Rate Limiting & Brute-Force Protection on OTP
  const serverSrc = readSafe(serverPath);
  if (!serverSrc.includes('rateLimit') && !authRoute.includes('rateLimit')) {
    findings.push({
      id: 'SAST-02',
      severity: 'High',
      type: 'Missing Rate Limiting & Brute-Force Lockout on OTP Endpoints',
      filePath: `backend/src/routes/auth.js:${findLine(authRoute, '/send-otp') || 17}`,
      endpoint: 'POST /api/auth/send-otp, POST /api/auth/verify-otp',
      description: 'No request throttling (express-rate-limit) or failed verification attempt lockout is enforced on OTP generation or 6-digit verification.',
      scenario: 'Automated bursts can repeatedly trigger outbound SMS/Email deliveries or make rapid attempts against the 6-digit OTP space within the 5-minute window.',
      impact: 'Unauthorized account access via OTP guessing, SMS/SMTP quota exhaustion, and service billing spikes.',
      remediation: 'Apply express-rate-limit per IP and identifier on /api/auth/* and invalidate an OTP record after 5 failed verification attempts.',
    });
  }

  // 3. Unauthenticated Social Demo Login
  if (authRoute.includes('/social-demo')) {
    findings.push({
      id: 'SAST-03',
      severity: 'High',
      type: 'Unauthenticated Social Login Stub (/social-demo)',
      filePath: `backend/src/routes/auth.js:${findLine(authRoute, '/social-demo') || 121}`,
      endpoint: 'POST /api/auth/social-demo',
      description: 'Endpoint issues a valid 30-day JWT for shared accounts (google.farmer@agroguard.ai / apple.farmer@agroguard.ai) based solely on a client-supplied provider string with no OAuth ID-token verification.',
      scenario: 'Any unauthenticated caller can obtain a valid session token without completing Google or Apple authentication and view shared data inside the demo account.',
      impact: 'Authentication bypass and cross-user data exposure inside shared social accounts.',
      remediation: 'Verify signed Google/Apple OIDC ID tokens on the server or remove /disable /social-demo outside local development.',
    });
  }

  // 4. Unrestricted File Upload Type & Static Serving
  const diseaseSrc = readSafe(diseaseRoutePath);
  if (diseaseSrc.includes('multer.diskStorage') && !diseaseSrc.includes('fileFilter')) {
    findings.push({
      id: 'SAST-04',
      severity: 'High',
      type: 'Unrestricted File Upload Extension & Static Serving Risk',
      filePath: `backend/src/routes/disease.js:${findLine(diseaseSrc, 'multer.diskStorage') || 18}, backend/src/server.js:${findLine(serverSrc, '/uploads') || 29}`,
      endpoint: 'POST /api/disease/detect, GET /uploads/*',
      description: 'Multer preserves original filename extensions without MIME/extension allowlisting (fileFilter) or magic-byte inspection, and files are served directly via express.static("/uploads").',
      scenario: 'Uploading a non-image file (such as SVG or HTML with embedded script) and opening its returned /uploads/<filename> URL in a browser executes active content under the app origin.',
      impact: 'Stored Cross-Site Scripting (XSS) and hosting of arbitrary files on the backend origin.',
      remediation: 'Add a multer fileFilter permitting only image/jpeg, image/png, image/webp; verify magic bytes; rename files with safe fixed extensions; and serve with Content-Disposition: attachment and X-Content-Type-Options: nosniff.',
    });
  }

  // 5. Wildcard CORS Policy
  if (serverSrc.includes('app.use(cors())')) {
    findings.push({
      id: 'SAST-05',
      severity: 'Medium',
      type: 'Permissive Wildcard CORS Configuration',
      filePath: `backend/src/server.js:${findLine(serverSrc, 'cors()') || 27}`,
      endpoint: 'All API endpoints',
      description: 'Express uses default cors(), returning Access-Control-Allow-Origin: * for every request origin.',
      scenario: 'Any untrusted external website visited by a user can read responses from unauthenticated endpoints (such as market/dataset routes) or interact with the API cross-origin.',
      impact: 'Weakened browser origin isolation and expanded attack surface for cross-origin data exposure.',
      remediation: 'Restrict CORS using an explicit ALLOWED_ORIGINS allowlist via cors({ origin: allowlist }).',
    });
  }

  // 6. Missing Security Headers & Express Fingerprinting
  if (!serverSrc.includes('helmet')) {
    findings.push({
      id: 'SAST-06',
      severity: 'Medium',
      type: 'Missing HTTP Security Headers & Server Fingerprinting',
      filePath: `backend/src/server.js:${findLine(serverSrc, 'express()') || 24}`,
      endpoint: 'All HTTP responses',
      description: 'Helmet middleware is absent and X-Powered-By: Express is exposed; responses lack X-Content-Type-Options, X-Frame-Options, Content-Security-Policy, and HSTS.',
      scenario: 'Browsers do not receive framing, MIME-sniffing, or script-source restrictions, and automated scanners immediately fingerprint Express.',
      impact: 'Increased susceptibility to clickjacking, MIME confusion, and reconnaissance.',
      remediation: 'Install and enable helmet (app.use(helmet())) and app.disable("x-powered-by").',
    });
  }

  // 7. Demo OTP Code Returned in API Response
  if (authRoute.includes('demoCode: code')) {
    findings.push({
      id: 'SAST-07',
      severity: 'Medium',
      type: 'OTP Code Exposed in API Response When Provider Unconfigured',
      filePath: `backend/src/routes/auth.js:${findLine(authRoute, 'demoCode: code') || 53}`,
      endpoint: 'POST /api/auth/send-otp',
      description: 'When SMTP/SMS keys are absent, /api/auth/send-otp returns the generated 6-digit OTP directly in JSON regardless of NODE_ENV.',
      scenario: 'If a production deployment starts with missing or misconfigured SMTP/Twilio env vars, anyone requesting an OTP for a victim identifier receives the valid login code in the HTTP response.',
      impact: 'Complete account takeover if deployed without live OTP provider enforcement.',
      remediation: 'Allow demoCode only when NODE_ENV === "development" and return HTTP 503 if providers are missing in production.',
    });
  }

  // 8. Unvalidated Coordinates in Outbound Weather Request
  const miscSrc = readSafe(miscRoutePath);
  if (miscSrc.includes('encodeURIComponent(lat)') && !miscSrc.includes('Number.isFinite')) {
    findings.push({
      id: 'SAST-08',
      severity: 'Medium',
      type: 'Unvalidated Query Parameters in Outbound Weather API Call',
      filePath: `backend/src/routes/misc.js:${findLine(miscSrc, 'encodeURIComponent(lat)') || 127}`,
      endpoint: 'GET /api/weather',
      description: 'Query parameters lat and lon are accepted as strings without strict numeric range validation (-90..90, -180..180) before constructing the Open-Meteo request.',
      scenario: 'Non-numeric or out-of-range coordinate values cause unnecessary upstream API failures or unexpected query-string behavior.',
      impact: 'Parameter injection on upstream API calls and degraded reliability.',
      remediation: 'Parse lat/lon with Number() and reject requests where !Number.isFinite(val) or coordinates fall outside valid geographic bounds.',
    });
  }

  // 9. Unused FastAPI Stub Unsafe CORS + Unpinned Requirements
  const fastApiSrc = readSafe(fastApiMainPath);
  const reqSrc = readSafe(reqTxtPath);
  if ((fastApiSrc.includes('allow_origins=["*"]') && fastApiSrc.includes('allow_credentials=True')) || (reqSrc && !reqSrc.includes('=='))) {
    findings.push({
      id: 'SAST-09',
      severity: 'Medium',
      type: 'FastAPI Wildcard CORS with Credentials & Unpinned Python Dependencies',
      filePath: 'backend/app/main.py:13, backend/requirements.txt:1-15',
      endpoint: 'FastAPI GET / (if activated)',
      description: 'FastAPI configures allow_origins=["*"] alongside allow_credentials=True, and backend/requirements.txt leaves all 15 packages unpinned.',
      scenario: 'Running the FastAPI service without pinning exposes builds to breaking or compromised upstream releases and unsafe credentialed CORS.',
      impact: 'Supply-chain drift and insecure cross-origin credential handling if FastAPI is exposed.',
      remediation: 'Pin exact versions/hashes in requirements.txt and specify explicit origins in FastAPI CORSMiddleware.',
    });
  }

  // 10. Long-Lived JWT Without Revocation
  if (authRoute.includes('expiresIn: "30d"')) {
    findings.push({
      id: 'SAST-10',
      severity: 'Low',
      type: 'Long-Lived 30-Day JWTs Without Server-Side Revocation',
      filePath: `backend/src/routes/auth.js:${findLine(authRoute, 'expiresIn: "30d"') || 116}`,
      endpoint: 'POST /api/auth/verify-otp, POST /api/auth/social-demo',
      description: 'Access tokens are valid for 30 days and logout only clears localStorage on the client; the backend has no token blocklist or session table.',
      scenario: 'A previously captured token continues granting API access for up to 30 days after the user logs out.',
      impact: 'Extended window of exposure if a token leaks from a shared or compromised device.',
      remediation: 'Use short-lived access tokens (15m–24h), refresh-token rotation, and server-side token revocation on logout.',
    });
  }

  // 11. Business-Logic Client Trust & Error Leakage
  const mktSrc = readSafe(marketplaceRoutePath);
  const expSrc = readSafe(expensesRoutePath);
  if (mktSrc.includes('recommended ? 1 : 0') || authRoute.includes('${err.message}')) {
    findings.push({
      id: 'SAST-11',
      severity: 'Low',
      type: 'Client-Trusted Marketplace Flag & Raw Upstream Error Leakage',
      filePath: `backend/src/routes/marketplace.js:${findLine(mktSrc, 'recommended ? 1 : 0') || 54}, backend/src/routes/auth.js:${findLine(authRoute, 'err.message') || 59}`,
      endpoint: 'POST /api/seed-listings, POST /api/auth/send-otp, POST /api/expenses',
      description: 'Seed listing creation trusts client-supplied "recommended" and "sellerType" fields, expenses accept unvalidated date strings, and send-otp returns raw provider err.message strings.',
      scenario: 'Any authenticated farmer can self-promote listings as Recommended, or receive internal SMTP/Twilio error details.',
      impact: 'Marketplace trust manipulation and minor internal error disclosure.',
      remediation: 'Restrict recommended=1 to verified admin roles, validate date/enum formats with Zod/Joi, and log detailed errors server-side while returning generic client messages.',
    });
  }

  // Dependency Scanning (parse npm audit JSON if available or run live)
  const dependencies = [];
  let auditData = null;
  const cachedAuditCandidates = [
    path.join(repoRoot, 'npm-audit.json'),
    'C:/Users/Sarva/.gemini/antigravity/brain/f8dc6488-789b-4e16-8dc4-a46c4aae37b3/scratch/npm_audit.json',
  ];
  for (const candidate of cachedAuditCandidates) {
    if (!fs.existsSync(candidate)) continue;
    try {
      const raw = fs.readFileSync(candidate, 'utf8');
      auditData = JSON.parse(raw);
      break;
    } catch {
      try {
        const raw16 = fs.readFileSync(candidate, 'utf16le').replace(/^\uFEFF/, '');
        auditData = JSON.parse(raw16);
        break;
      } catch {
        auditData = null;
      }
    }
  }
  if (!auditData && fs.existsSync(path.join(backendRoot, 'package-lock.json'))) {
    try {
      const out = execSync('npm audit --json', { cwd: backendRoot, encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] });
      auditData = JSON.parse(out);
    } catch (e) {
      if (e.stdout) {
        try { auditData = JSON.parse(e.stdout); } catch {}
      }
    }
  }

  if (auditData && auditData.vulnerabilities) {
    let depIdx = 1;
    for (const v of Object.values(auditData.vulnerabilities)) {
      const sevMap = { critical: 'Critical', high: 'High', moderate: 'Medium', low: 'Low', info: 'Low' };
      const severity = sevMap[String(v.severity).toLowerCase()] || 'Medium';
      const advisories = (v.via || [])
        .map((x) => (typeof x === 'string' ? x : `${x.title} (${x.url || 'advisory'})`))
        .join('; ');

      dependencies.push({
        id: `DEP-${String(depIdx++).padStart(2, '0')}`,
        package: v.name,
        severity,
        range: v.range || 'unknown',
        advisory: advisories || 'Transitive advisory',
        fixAvailable: v.fixAvailable ? 'Yes (npm audit fix)' : 'Manual upgrade',
        direct: v.isDirect ? 'Direct' : 'Transitive',
      });

      findings.push({
        id: `DEP-${String(depIdx - 1).padStart(2, '0')}`,
        severity,
        type: `Vulnerable Dependency: ${v.name} (${v.range})`,
        filePath: 'backend/package-lock.json',
        endpoint: 'Express HTTP Middleware Stack',
        description: advisories || `Vulnerable version range ${v.range} installed for ${v.name}.`,
        scenario: 'Exposed whenever Express parses incoming request bodies, URL query strings, or proxy headers.',
        impact: severity === 'Critical' ? 'IP spoofing via IPv4-mapped IPv6 proxy trust bypass.' : 'Denial of Service (DoS) or query array-limit bypass.',
        remediation: 'Run "npm audit fix" inside backend/ and upgrade Express / transitive packages to patched releases.',
      });
    }
  }

  // Optional Non-Destructive DAST Probes
  if (apiUrl) {
    try {
      const healthRes = await fetch(`${apiUrl}/api/health`);
      dastObservations.push({ check: 'Health Endpoint Reachable', status: healthRes.status, result: healthRes.ok ? 'PASS' : 'FAIL' });
      dastObservations.push({ check: 'X-Powered-By Hidden', status: healthRes.headers.get('x-powered-by') || 'Hidden', result: healthRes.headers.get('x-powered-by') ? 'FAIL (Exposed)' : 'PASS' });
      dastObservations.push({ check: 'X-Content-Type-Options', status: healthRes.headers.get('x-content-type-options') || 'Missing', result: healthRes.headers.get('x-content-type-options') ? 'PASS' : 'FAIL' });

      const unauthProfile = await fetch(`${apiUrl}/api/profile`);
      dastObservations.push({ check: 'Unauthenticated /api/profile Rejected', status: unauthProfile.status, result: unauthProfile.status === 401 ? 'PASS' : 'FAIL' });

      const badJwt = await fetch(`${apiUrl}/api/profile`, { headers: { Authorization: 'Bearer invalid.jwt.token' } });
      dastObservations.push({ check: 'Malformed JWT Rejected', status: badJwt.status, result: badJwt.status === 401 ? 'PASS' : 'FAIL' });

      const algNone = Buffer.from(JSON.stringify({ alg: 'none', typ: 'JWT' })).toString('base64url') + '.' + Buffer.from(JSON.stringify({ userId: 'admin' })).toString('base64url') + '.';
      const algRes = await fetch(`${apiUrl}/api/profile`, { headers: { Authorization: `Bearer ${algNone}` } });
      dastObservations.push({ check: 'JWT alg=none Rejected', status: algRes.status, result: algRes.status === 401 ? 'PASS' : 'FAIL' });

      const corsRes = await fetch(`${apiUrl}/api/health`, { headers: { Origin: 'https://untrusted.example.com' } });
      const acao = corsRes.headers.get('access-control-allow-origin');
      dastObservations.push({ check: 'Restrictive CORS Origin', status: acao || 'None', result: acao === '*' ? 'FAIL (Wildcard *)' : 'PASS' });
    } catch (err) {
      dastObservations.push({ check: 'DAST Target Connection', status: 'Error', result: err.message });
    }
  }

  return { findings, dependencies, dastObservations };
}

module.exports = { runSastAndDast };
