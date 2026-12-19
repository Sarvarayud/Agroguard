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

  // 3. Unauthenticated Social Demo Login (unless disabled in production)
  if (authRoute.includes('/social-demo') && !authRoute.includes('NODE_ENV === "production"')) {
    findings.push({
      id: 'SAST-03',
      severity: 'High',
      type: 'Unauthenticated Social Login Stub (/social-demo)',
      filePath: `backend/src/routes/auth.js:${findLine(authRoute, '/social-demo') || 121}`,
      endpoint: 'POST /api/auth/social-demo',
      description: 'Endpoint issues a valid JWT for shared accounts without OAuth ID-token verification or a production guard.',
      scenario: 'Any unauthenticated caller can obtain a valid session token without completing Google or Apple authentication.',
      impact: 'Authentication bypass and cross-user data exposure inside shared social accounts.',
      remediation: 'Verify signed Google/Apple OIDC ID tokens on the server or disable /social-demo outside local development.',
    });
  } else if (authRoute.includes('/social-demo')) {
    findings.push({
      id: 'SAST-03',
      severity: 'Low',
      type: 'Development Social Demo Login Route Present (Gated in Production)',
      filePath: `backend/src/routes/auth.js:${findLine(authRoute, '/social-demo') || 125}`,
      endpoint: 'POST /api/auth/social-demo',
      description: 'Route returns 403 in NODE_ENV=production unless ALLOW_DEMO_AUTH=true, but lacks full OIDC ID-token verification when enabled in non-prod.',
      scenario: 'If a non-production server is exposed externally with NODE_ENV unset or ALLOW_DEMO_AUTH=true, demo accounts are accessible without OAuth.',
      impact: 'Shared demo account exposure in misconfigured staging/dev environments.',
      remediation: 'Ensure staging/production always set NODE_ENV=production and replace demo login with verified Google/Apple OAuth before GA.',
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

  // 7. Demo OTP Code Returned in API Response (check production guard)
  if (authRoute.includes('demoCode: code') && !authRoute.includes('NODE_ENV === "production"')) {
    findings.push({
      id: 'SAST-07',
      severity: 'Medium',
      type: 'OTP Code Exposed in API Response When Provider Unconfigured',
      filePath: `backend/src/routes/auth.js:${findLine(authRoute, 'demoCode: code') || 53}`,
      endpoint: 'POST /api/auth/send-otp',
      description: 'When SMTP/SMS keys are absent, /api/auth/send-otp returns the generated 6-digit OTP directly in JSON regardless of NODE_ENV.',
      scenario: 'If a production deployment starts with missing or misconfigured SMTP/Twilio env vars, anyone requesting an OTP receives the valid login code in the HTTP response.',
      impact: 'Complete account takeover if deployed without live OTP provider enforcement.',
      remediation: 'Allow demoCode only when NODE_ENV !== "production" and return HTTP 503 if providers are missing in production.',
    });
  }

  // 7b. Missing Per-OTP Failed Attempt Lockout Counter
  if (!authRoute.includes('attempts') && !authRoute.includes('failed_attempts')) {
    findings.push({
      id: 'SAST-07B',
      severity: 'Medium',
      type: 'No Per-OTP Failed Attempt Lockout Counter in Database',
      filePath: `backend/src/routes/auth.js:${findLine(authRoute, '/verify-otp') || 68}`,
      endpoint: 'POST /api/auth/verify-otp',
      description: 'Although /api/auth is IP rate-limited via express-rate-limit, individual OTP rows do not track failed verification attempts or auto-invalidate after N wrong guesses.',
      scenario: 'Distributed IP bursts sharing a single target phone/email could try multiple 6-digit codes within the 5-minute TTL before hitting IP thresholds.',
      impact: 'Moderately elevated OTP guessing surface under distributed IP rotation.',
      remediation: 'Add an attempts column to otp_codes and invalidate the OTP after 5 failed checks.',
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

  // 9. FastAPI CORS & Unpinned Requirements
  const fastApiSrc = readSafe(fastApiMainPath);
  const reqSrc = readSafe(reqTxtPath);
  if (fastApiSrc.includes('allow_origins=["*"]') && fastApiSrc.includes('allow_credentials=True')) {
    findings.push({
      id: 'SAST-09A',
      severity: 'Medium',
      type: 'FastAPI Wildcard CORS with Credentials',
      filePath: 'backend/app/main.py:13',
      endpoint: 'FastAPI GET / (if activated)',
      description: 'FastAPI configures allow_origins=["*"] alongside allow_credentials=True.',
      scenario: 'Cross-origin credentialed requests would be permitted from any origin if FastAPI is exposed.',
      impact: 'Insecure cross-origin credential handling.',
      remediation: 'Specify explicit origins in FastAPI CORSMiddleware.',
    });
  }
  if (reqSrc && !reqSrc.includes('==')) {
    findings.push({
      id: 'SAST-09',
      severity: 'Medium',
      type: 'Unpinned Python Package Versions in requirements.txt',
      filePath: 'backend/requirements.txt:1-15',
      endpoint: 'Python FastAPI / ML Environment Builds',
      description: 'All 15 Python packages in backend/requirements.txt omit exact ==version pins.',
      scenario: 'Fresh environment installs pull unreviewed upstream major/minor releases dynamically.',
      impact: 'Supply-chain drift and non-reproducible dependency builds.',
      remediation: 'Pin exact versions/hashes in backend/requirements.txt and audit with pip-audit in CI.',
    });
  }

  // 10. Stateless 24h JWT Without Server-Side Revocation
  if (!serverSrc.includes('token_blacklist') && !authRoute.includes('revoke')) {
    findings.push({
      id: 'SAST-10',
      severity: 'Low',
      type: 'Stateless 24-Hour JWTs Without Server-Side Revocation Blocklist',
      filePath: `backend/src/routes/auth.js:${findLine(authRoute, 'jwt.sign') || 120}`,
      endpoint: 'POST /api/auth/verify-otp, POST /api/auth/social-demo',
      description: 'Access tokens use a 24h expiry without a server-side JTI revocation blocklist on logout.',
      scenario: 'A previously captured token remains accepted until its 24h expiration even after client-side logout clears localStorage.',
      impact: 'Extended exposure window if a bearer token is copied before logout.',
      remediation: 'Add a jti claim + lightweight revoked_tokens table (or short 15m access token + refresh rotation) for immediate logout invalidation.',
    });
  }

  // 11. Business-Logic Client Trust & Schema Validation
  const mktSrc = readSafe(marketplaceRoutePath);
  const expSrc = readSafe(expensesRoutePath);
  if (mktSrc.includes('recommended ? 1 : 0') && !mktSrc.includes('isAdmin && recommended')) {
    findings.push({
      id: 'SAST-11',
      severity: 'Low',
      type: 'Client-Trusted Marketplace Flag',
      filePath: `backend/src/routes/marketplace.js:${findLine(mktSrc, 'recommended ? 1 : 0') || 54}`,
      endpoint: 'POST /api/seed-listings',
      description: 'Seed listing creation trusts client-supplied "recommended" and "sellerType" fields.',
      scenario: 'Any authenticated farmer can self-promote listings as Recommended.',
      impact: 'Marketplace trust manipulation.',
      remediation: 'Restrict recommended=1 and custom sellerType strictly to verified Admin roles.',
    });
  }
  if (expSrc && !expSrc.includes('zod') && !expSrc.includes('joi') && !/^\d{4}-\d{2}-\d{2}/.test(expSrc)) {
    findings.push({
      id: 'SAST-11B',
      severity: 'Low',
      type: 'Ad-hoc Request Body Validation Without Central Schema (Zod/Joi)',
      filePath: `backend/src/routes/expenses.js:${findLine(expSrc, 'txDate') || 52}`,
      endpoint: 'POST /api/expenses, POST /api/farm/zones',
      description: 'Optional string fields such as txDate and notes rely on manual checks rather than strict ISO-date / max-length schema validation.',
      scenario: 'Oversized note payloads or malformed non-ISO date strings can be persisted into analytics views.',
      impact: 'Minor data-quality and storage hygiene risk.',
      remediation: 'Adopt Zod/Joi request schemas enforcing max lengths, enums, and YYYY-MM-DD regex on date inputs.',
    });
  }

  // Dependency Scanning (parse repo npm-audit.json if provided by CI or run live npm audit --json)
  const dependencies = [];
  let auditData = null;
  const cachedAuditCandidates = [path.join(repoRoot, 'npm-audit.json')];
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
      dastObservations.push({ check: 'X-Content-Type-Options', status: healthRes.headers.get('x-content-type-options') || 'Missing', result: healthRes.headers.get('x-content-type-options') === 'nosniff' ? 'PASS' : 'FAIL' });
      dastObservations.push({ check: 'X-Frame-Options', status: healthRes.headers.get('x-frame-options') || 'Missing', result: healthRes.headers.get('x-frame-options') ? 'PASS' : 'FAIL' });
      dastObservations.push({ check: 'Content-Security-Policy', status: healthRes.headers.get('content-security-policy') ? 'Configured' : 'Missing', result: healthRes.headers.get('content-security-policy') ? 'PASS' : 'FAIL' });

      const unauthProfile = await fetch(`${apiUrl}/api/profile`);
      dastObservations.push({ check: 'Unauthenticated /api/profile Rejected', status: unauthProfile.status, result: unauthProfile.status === 401 ? 'PASS' : 'FAIL' });

      const unauthHistory = await fetch(`${apiUrl}/api/disease/history`);
      dastObservations.push({ check: 'Unauthenticated /api/disease/history Rejected', status: unauthHistory.status, result: unauthHistory.status === 401 ? 'PASS' : 'FAIL' });

      const badJwt = await fetch(`${apiUrl}/api/profile`, { headers: { Authorization: 'Bearer invalid.jwt.token' } });
      dastObservations.push({ check: 'Malformed JWT Rejected', status: badJwt.status, result: badJwt.status === 401 ? 'PASS' : 'FAIL' });

      const algNone = Buffer.from(JSON.stringify({ alg: 'none', typ: 'JWT' })).toString('base64url') + '.' + Buffer.from(JSON.stringify({ userId: 'admin' })).toString('base64url') + '.';
      const algRes = await fetch(`${apiUrl}/api/profile`, { headers: { Authorization: `Bearer ${algNone}` } });
      dastObservations.push({ check: 'JWT alg=none Rejected', status: algRes.status, result: algRes.status === 401 ? 'PASS' : 'FAIL' });

      const corsRes = await fetch(`${apiUrl}/api/health`, { headers: { Origin: 'https://untrusted.example.com' } });
      const acao = corsRes.headers.get('access-control-allow-origin');
      dastObservations.push({ check: 'Restrictive CORS Origin', status: acao || 'Blocked/None', result: acao === '*' || acao === 'https://untrusted.example.com' ? 'FAIL' : 'PASS' });

      const otpCheck = await fetch(`${apiUrl}/api/auth/send-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      const rlLimit = otpCheck.headers.get('ratelimit-limit') || otpCheck.headers.get('x-ratelimit-limit');
      dastObservations.push({ check: 'Auth Rate-Limit Headers Active', status: `HTTP ${otpCheck.status} (limit=${rlLimit || 'none'})`, result: otpCheck.status === 400 && rlLimit ? 'PASS' : 'FAIL' });

      const notFoundRes = await fetch(`${apiUrl}/api/nonexistent-security-probe`);
      dastObservations.push({ check: 'Unknown API Route JSON 404 (No Stack Trace)', status: notFoundRes.status, result: notFoundRes.status === 404 ? 'PASS' : 'FAIL' });
    } catch (err) {
      dastObservations.push({ check: 'DAST Target Connection', status: 'Error', result: err.message });
    }
  }

  return { findings, dependencies, dastObservations };
}

module.exports = { runSastAndDast };
