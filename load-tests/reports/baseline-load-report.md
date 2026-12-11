# AgroGuard AI — Baseline Load Test Report

**Target:** `http://127.0.0.1:4000`  
**Virtual Users:** 100 concurrent  
**Duration:** 60.20s (Target: 60s)  
**Executed At:** 2026-12-11T17:16:43.573Z

## Overall Performance Summary

| Metric | Measured Value |
|---|---|
| **Total Requests** | 29042 (28226 passed, 816 failed) |
| **Error Rate** | 2.81% |
| **Throughput (RPS)** | **482.4 req/sec** |
| **Min Response Time** | 0.3 ms |
| **Average Response Time** | **5.32 ms** |
| **P95 Response Time** | 12.63 ms |
| **P99 Response Time** | 23.53 ms |
| **Max Response Time** | 132.96 ms |

## Per-Endpoint Breakdown

| Endpoint | Requests | Errors | RPS | Min (ms) | Avg (ms) | P95 (ms) | Max (ms) |
|---|---:|---:|---:|---:|---:|---:|---:|
| `GET /api/health` | 3629 | 101 | 60.28 | 0.3 | 4.82 | 12.09 | 127.43 |
| `GET /api/farm/overview` | 3631 | 103 | 60.31 | 0.71 | 5.56 | 13.33 | 129.46 |
| `GET /api/market/prices` | 3632 | 102 | 60.33 | 0.72 | 5.21 | 12.51 | 130.35 |
| `GET /api/alerts` | 3632 | 103 | 60.33 | 1.17 | 5.78 | 13.02 | 132.96 |
| `GET /api/schemes` | 3631 | 103 | 60.31 | 0.73 | 5.2 | 12.48 | 101.99 |
| `GET /api/expenses` | 3630 | 101 | 60.3 | 1.04 | 5.55 | 12.67 | 103.34 |
| `GET /api/stats` | 3629 | 101 | 60.28 | 0.7 | 5.52 | 12.89 | 106.51 |
| `GET /api/disease/dataset` | 3628 | 102 | 60.26 | 0.43 | 4.93 | 12.44 | 127.6 |