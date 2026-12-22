# AgroGuard AI — k6 Baseline Load Test (100 VUs / 1 Minute)

Tests system throughput (Requests per Second / RPS) and latency distribution (`Min`, `Average`, `Median`, `P90`, `P95`, `Max`) under **100 concurrent virtual users running continuously for 1 minute** against the Express API.

## Thresholds Enforced
- Failed requests: `< 1%` (`http_req_failed: rate<0.01`)
- P95 latency: `< 2000 ms` (`http_req_duration: p(95)<2000`)
- HTTP 2xx check pass rate: `> 99%` (`checks: rate>0.99`)

## Running Locally (Requires [k6](https://k6.io/))
1. Start the backend server:
```powershell
cd backend
npm start
```
2. Run the baseline load test:
```powershell
cd load-tests
k6 run baseline-load-test.js
```

## Outputs
- `load-tests/reports/baseline-load-report.md`
- `load-tests/reports/baseline-load-report.json`

## CI/CD Automation
- [.github/workflows/load-test.yml](../.github/workflows/load-test.yml) starts an isolated backend instance, runs `100` VUs for `1m` with `k6`, publishes the latency/RPS summary to GitHub Actions Summary, and uploads reports as artifacts.
