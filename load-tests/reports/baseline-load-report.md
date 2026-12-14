# AgroGuard AI — Baseline Load Test Report

**Target:** `http://127.0.0.1:4000`  
**Virtual Users:** 100 concurrent  
**Duration:** 60.19s (Target: 60s)  
**Executed At:** 2026-12-14T15:16:56.248Z

## Overall Performance Summary

| Metric | Measured Value |
|---|---|
| **Total Requests** | 29114 (29114 passed, 0 failed) |
| **Error Rate** | 0% |
| **Throughput (RPS)** | **483.74 req/sec** |
| **Min Response Time** | 0.31 ms |
| **Average Response Time** | **5.24 ms** |
| **P95 Response Time** | 11.7 ms |
| **P99 Response Time** | 24.14 ms |
| **Max Response Time** | 175.06 ms |

## Per-Endpoint Breakdown

| Endpoint | Requests | Errors | RPS | Min (ms) | Avg (ms) | P95 (ms) | Max (ms) |
|---|---:|---:|---:|---:|---:|---:|---:|
| `GET /api/health` | 3639 | 0 | 60.46 | 0.31 | 4.67 | 11.14 | 170.75 |
| `GET /api/farm/overview` | 3639 | 0 | 60.46 | 1.03 | 5.35 | 11.88 | 172.49 |
| `GET /api/market/prices` | 3640 | 0 | 60.48 | 0.74 | 5.12 | 11.55 | 173.39 |
| `GET /api/alerts` | 3641 | 0 | 60.5 | 1.2 | 5.68 | 12.11 | 175.06 |
| `GET /api/schemes` | 3640 | 0 | 60.48 | 0.77 | 5.15 | 11.81 | 167.34 |
| `GET /api/expenses` | 3639 | 0 | 60.46 | 1.08 | 5.57 | 12.1 | 168.93 |
| `GET /api/stats` | 3638 | 0 | 60.45 | 1.03 | 5.53 | 11.74 | 170.11 |
| `GET /api/disease/dataset` | 3638 | 0 | 60.45 | 0.38 | 4.89 | 11.28 | 170.59 |