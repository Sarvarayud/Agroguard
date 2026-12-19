# Security Assessment & DevSecOps Automation Setup

## Structure
- `.github/workflows/security-review.yml` — Automated GitHub Actions workflow (`push`, `pull_request`, `workflow_dispatch`). Fails **only** when Critical vulnerabilities exist.
- `scripts/security/detect-stack.js` — Framework-agnostic stack discovery (Node.js/Express/NestJS/Fastify, Python FastAPI/Django/Flask, Java Spring Boot, Go, Ruby, PHP, ASP.NET).
- `scripts/security/discover-endpoints.js` — Multi-framework API endpoint inventory extractor.
- `scripts/security/sast-and-dast.js` — SAST static checks, `npm audit` advisory parser, and non-destructive DAST probes (`API_URL`).
- `scripts/security/generate-reports.js` — Generates Markdown & Excel reports into `Vulnerability Test Results/`.

## Running Locally
```powershell
cd C:\Users\Sarva\OneDrive\Desktop\Agroguard\agroguard-ai\scripts\security
npm install
$env:API_URL = "http://127.0.0.1:4000"
node generate-reports.js
```

To enforce the Critical-only CI gate locally:
```powershell
node generate-reports.js --fail-on-critical
```

## Outputs (`Vulnerability Test Results/`)
- `security-review.md` — Backend inventory, 40+ endpoint inventory, DAST observations, and detailed SAST/dependency findings
- `executive-summary.md` — Severity breakdown, top 3 critical risks, and security score
- `dependency-report.md` — Vulnerable npm advisories & Python pinning audit
- `endpoint-inventory.xlsx` — Excel endpoint inventory
- `findings.xlsx` — 4-sheet workbook (`Security Findings`, `Endpoint Inventory`, `Dependency Vulnerabilities`, `Risk Summary`)
