const fs = require('fs');
const path = require('path');

let ExcelJS;
try {
  ExcelJS = require('exceljs');
} catch {
  ExcelJS = require(path.resolve(__dirname, '../../selenium-tests/node_modules/exceljs'));
}

const { detectBackendStack } = require('./detect-stack');
const { discoverEndpoints } = require('./discover-endpoints');
const { runSastAndDast } = require('./sast-and-dast');

function computeScore(counts) {
  const penalty =
    counts.Critical * 18 +
    counts.High * 9 +
    counts.Medium * 4 +
    counts.Low * 2;
  return Math.max(0, Math.min(100, 100 - penalty));
}

function severityColor(sev) {
  if (sev === 'Critical') return { fg: 'FF7F1D1D', bg: 'FFFEE2E2' };
  if (sev === 'High') return { fg: 'FF9A3412', bg: 'FFFFEDD5' };
  if (sev === 'Medium') return { fg: 'FF854D0E', bg: 'FFFEF9C3' };
  return { fg: 'FF1E40AF', bg: 'FFDBEAFE' };
}

function addStyledSheet(wb, name, columns, rows, statusKey = null) {
  const ws = wb.addWorksheet(name);
  ws.views = [{ state: 'frozen', ySplit: 1 }];
  ws.columns = columns;

  const header = ws.getRow(1);
  header.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  header.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E3A2F' } };
  header.height = 24;

  rows.forEach((r) => {
    const row = ws.addRow(r);
    if (statusKey && r[statusKey]) {
      const cell = row.getCell(statusKey);
      const col = severityColor(r[statusKey]);
      cell.font = { bold: true, color: { argb: col.fg } };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: col.bg } };
      cell.alignment = { horizontal: 'center' };
    }
  });
  return ws;
}

async function main() {
  const repoRoot = path.resolve(__dirname, '../..');
  const outDir = path.join(repoRoot, 'Vulnerability Test Results');
  fs.mkdirSync(outDir, { recursive: true });

  const apiUrl = process.env.API_URL || null;
  const failOnCritical = process.argv.includes('--fail-on-critical');

  const stack = detectBackendStack(repoRoot);
  const endpoints = discoverEndpoints(repoRoot).filter(
    (e) => !e.controllerPath.startsWith('agroguard-ai/')
  );
  const { findings, dependencies, dastObservations } = await runSastAndDast(repoRoot, apiUrl);

  const counts = { Critical: 0, High: 0, Medium: 0, Low: 0 };
  findings.forEach((f) => {
    if (counts[f.severity] !== undefined) counts[f.severity]++;
  });
  const totalFindings = findings.length;
  const score = computeScore(counts);
  const topRisks = findings
    .slice()
    .sort((a, b) => {
      const rank = { Critical: 4, High: 3, Medium: 2, Low: 1 };
      return (rank[b.severity] || 0) - (rank[a.severity] || 0);
    })
    .slice(0, 3);

  // 1. security-review.md
  const reviewLines = [
    '# Comprehensive Backend Security Assessment',
    '',
    `**Project:** AgroGuard AI  `,
    `**Assessment Date:** ${new Date().toISOString()}  `,
    `**DAST Target:** ${apiUrl || 'Static & Audit Scan Only (set API_URL for live probes)'}`,
    '',
    '---',
    '',
    '## Phase 1 — Backend Discovery Inventory',
    '',
    '| Attribute | Detected Value |',
    '|---|---|',
    `| **Primary Stack** | ${stack.primaryStack.language} — ${stack.primaryStack.framework} (\`${stack.primaryStack.manifest || 'backend/package.json'}\`) |`,
    `| **Secondary / Stub Stack** | ${stack.stacks.slice(1).map((s) => `${s.language} (${s.framework})`).join(', ') || 'None'} |`,
    '| **API Architecture** | RESTful JSON API + Multipart File Upload + Static SPA Fallback |',
    `| **Authentication** | ${stack.authMechanisms.join(', ') || 'JWT Bearer'} + 6-digit OTP |`,
    '| **Authorization Model** | `requireAuth` Bearer JWT guard + owner checks (`user_id` / `seller_id`) |',
    `| **Database & ORM** | ${stack.databases.join(', ') || 'SQLite'} |`,
    `| **File Uploads** | ${stack.uploadHandlers.join(', ') || 'Multer'} |`,
    `| **Third-Party Integrations** | ${stack.integrations.join(', ') || 'Open-Meteo, BigDataCloud'} |`,
    `| **API Documentation** | ${stack.apiDocs.length ? stack.apiDocs.join(', ') : 'None (No OpenAPI/Swagger spec committed)'} |`,
    '',
    '---',
    '',
    `## Phase 2 — API Endpoint Inventory (${endpoints.length} Endpoints Discovered)`,
    '',
    '| Endpoint | HTTP Method | Authentication Required | Expected Roles | Controller / File Path |',
    '|---|---|---|---|---|',
    ...endpoints.map((e) => `| \`${e.endpoint}\` | ${e.method} | ${e.authRequired} | ${e.roles} | \`${e.controllerPath}\` |`),
    '',
  ];

  if (dastObservations.length) {
    reviewLines.push('---', '', '## Phase 4 — Non-Destructive DAST Observations', '', '| Security Check | Observed Status / Header | Result |', '|---|---|---|');
    dastObservations.forEach((d) => {
      reviewLines.push(`| ${d.check} | \`${d.status}\` | ${d.result} |`);
    });
    reviewLines.push('');
  }

  reviewLines.push('---', '', `## Phase 3 & 6 — Security Findings (${totalFindings} Total)`, '');

  findings.forEach((f) => {
    reviewLines.push(
      `### ${f.id}: ${f.type}`,
      `- **Severity:** ${f.severity}`,
      `- **Vulnerability Type:** ${f.type}`,
      `- **File Path:** \`${f.filePath}\``,
      `- **Endpoint:** \`${f.endpoint}\``,
      `- **Description:** ${f.description}`,
      `- **Exploitation Scenario:** ${f.scenario}`,
      `- **Impact:** ${f.impact}`,
      `- **Recommended Fix:** ${f.remediation}`,
      ''
    );
  });

  fs.writeFileSync(path.join(outDir, 'security-review.md'), reviewLines.join('\n'), 'utf8');

  // 2. executive-summary.md
  const execLines = [
    '# Executive Summary',
    '',
    `Total Findings: **${totalFindings}**`,
    '',
    `Critical: ${counts.Critical}  `,
    `High: ${counts.High}  `,
    `Medium: ${counts.Medium}  `,
    `Low: ${counts.Low}`,
    '',
    'Most Critical Risks',
    '',
    ...topRisks.map((r, i) => `${i + 1}. **${r.type}** (${r.severity}) — \`${r.filePath}\`: ${r.remediation}`),
    '',
    'Overall Security Score',
    '',
    `**${score} / 100**`,
    '',
    '### Immediate Action Plan',
    '1. Run `npm audit fix` in `backend/` to resolve the Critical `proxy-addr` and High `body-parser` advisories.',
    '2. Enforce a mandatory `JWT_SECRET` (fail fast if unset), add `express-rate-limit` + OTP lockout on `/api/auth/*`, and disable `/api/auth/social-demo` in production.',
    '3. Add strict `multer` MIME/magic-byte validation on `/api/disease/detect`, install `helmet()`, and replace wildcard `cors()` with an explicit origin allowlist.',
  ];
  fs.writeFileSync(path.join(outDir, 'executive-summary.md'), execLines.join('\n'), 'utf8');

  // 3. dependency-report.md
  const depLines = [
    '# Dependency & Supply-Chain Security Report',
    '',
    `**Scan Source:** \`npm audit --json\` (backend/package-lock.json) + \`backend/requirements.txt\` review  `,
    `**Total npm Advisories:** ${dependencies.length}`,
    '',
    '| ID | Package | Severity | Vulnerable Range | Type | Advisory | Fix Available |',
    '|---|---|---|---|---|---|---|',
    ...dependencies.map((d) => `| ${d.id} | \`${d.package}\` | ${d.severity} | \`${d.range}\` | ${d.direct} | ${d.advisory} | ${d.fixAvailable} |`),
    '',
    '### Python Dependencies (`backend/requirements.txt`)',
    '- All 15 Python packages (`fastapi`, `uvicorn[standard]`, `sqlalchemy`, `pymysql`, `python-jose[cryptography]`, `passlib[bcrypt]`, `tensorflow`, etc.) are currently **unpinned** (no `==version` constraints). Pin exact versions and run `pip-audit` in CI.',
  ];
  fs.writeFileSync(path.join(outDir, 'dependency-report.md'), depLines.join('\n'), 'utf8');

  // 4. endpoint-inventory.xlsx
  const epWb = new ExcelJS.Workbook();
  addStyledSheet(
    epWb,
    'Endpoint Inventory',
    [
      { header: 'Endpoint', key: 'endpoint', width: 32 },
      { header: 'HTTP Method', key: 'method', width: 14 },
      { header: 'Authentication Required', key: 'authRequired', width: 24 },
      { header: 'Expected Roles', key: 'roles', width: 26 },
      { header: 'Controller / File Path', key: 'controllerPath', width: 38 },
    ],
    endpoints
  );
  await epWb.xlsx.writeFile(path.join(outDir, 'endpoint-inventory.xlsx'));

  // 5. findings.xlsx (Required 4 sheets)
  const fWb = new ExcelJS.Workbook();

  // Sheet 1: Security Findings
  addStyledSheet(
    fWb,
    'Security Findings',
    [
      { header: 'ID', key: 'id', width: 11 },
      { header: 'Severity', key: 'severity', width: 12 },
      { header: 'Vulnerability Type', key: 'type', width: 38 },
      { header: 'File Path', key: 'filePath', width: 36 },
      { header: 'Endpoint', key: 'endpoint', width: 28 },
      { header: 'Description', key: 'description', width: 46 },
      { header: 'Exploitation Scenario', key: 'scenario', width: 42 },
      { header: 'Impact', key: 'impact', width: 34 },
      { header: 'Recommended Fix', key: 'remediation', width: 46 },
    ],
    findings,
    'severity'
  );

  // Sheet 2: Endpoint Inventory
  addStyledSheet(
    fWb,
    'Endpoint Inventory',
    [
      { header: 'Endpoint', key: 'endpoint', width: 32 },
      { header: 'HTTP Method', key: 'method', width: 14 },
      { header: 'Authentication Required', key: 'authRequired', width: 24 },
      { header: 'Expected Roles', key: 'roles', width: 26 },
      { header: 'Controller / File Path', key: 'controllerPath', width: 38 },
    ],
    endpoints
  );

  // Sheet 3: Dependency Vulnerabilities
  addStyledSheet(
    fWb,
    'Dependency Vulnerabilities',
    [
      { header: 'ID', key: 'id', width: 10 },
      { header: 'Package', key: 'package', width: 20 },
      { header: 'Severity', key: 'severity', width: 12 },
      { header: 'Vulnerable Range', key: 'range', width: 18 },
      { header: 'Dependency Type', key: 'direct', width: 16 },
      { header: 'Advisory', key: 'advisory', width: 52 },
      { header: 'Fix Available', key: 'fixAvailable', width: 22 },
    ],
    dependencies,
    'severity'
  );

  // Sheet 4: Risk Summary
  const riskWs = fWb.addWorksheet('Risk Summary');
  riskWs.columns = [
    { header: 'Metric', key: 'metric', width: 32 },
    { header: 'Count / Value', key: 'value', width: 20 },
    { header: 'Notes', key: 'notes', width: 48 },
  ];
  const rHdr = riskWs.getRow(1);
  rHdr.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  rHdr.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E3A2F' } };
  const lastFRow = findings.length + 1;
  riskWs.addRow({ metric: 'Total Security Findings', value: { formula: `COUNTA('Security Findings'!A2:A${lastFRow})`, result: totalFindings }, notes: 'Combined SAST, DAST & Dependency advisories' });
  riskWs.addRow({ metric: 'Critical', value: { formula: `COUNTIF('Security Findings'!B2:B${lastFRow},"Critical")`, result: counts.Critical }, notes: 'Blocks CI pipeline when > 0' });
  riskWs.addRow({ metric: 'High', value: { formula: `COUNTIF('Security Findings'!B2:B${lastFRow},"High")`, result: counts.High }, notes: 'Prioritize fix before production deploy' });
  riskWs.addRow({ metric: 'Medium', value: { formula: `COUNTIF('Security Findings'!B2:B${lastFRow},"Medium")`, result: counts.Medium }, notes: 'Harden headers, CORS & validation' });
  riskWs.addRow({ metric: 'Low', value: { formula: `COUNTIF('Security Findings'!B2:B${lastFRow},"Low")`, result: counts.Low }, notes: 'Defense-in-depth improvements' });
  riskWs.addRow({ metric: 'Discovered API Endpoints', value: endpoints.length, notes: 'Across Express + FastAPI files' });
  riskWs.addRow({ metric: 'Overall Security Score (/100)', value: score, notes: 'Weighted severity score' });

  await fWb.xlsx.writeFile(path.join(outDir, 'findings.xlsx'));

  console.log(`Generated reports in ${outDir}`);
  console.log(`Stack: ${stack.primaryStack.language} (${stack.primaryStack.framework}) | Endpoints: ${endpoints.length} | Findings: ${totalFindings} (C:${counts.Critical}, H:${counts.High}, M:${counts.Medium}, L:${counts.Low}) | Score: ${score}/100`);

  if (failOnCritical && counts.Critical > 0) {
    console.error(`CI GATE FAILED: ${counts.Critical} Critical vulnerability(ies) found.`);
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
