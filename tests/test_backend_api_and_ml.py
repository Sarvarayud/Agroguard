import asyncio
import json
import os
import re
import socket
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

import pytest
from fastapi import FastAPI
from pydantic import BaseModel, Field, ValidationError, field_validator

REPO_ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(REPO_ROOT / "backend"))
sys.path.insert(0, str(REPO_ROOT / "ai" / "yield_prediction"))

from app.main import app as fastapi_app  # noqa: E402
from predict import CROP_BASELINE_PER_HA, CROP_ECONOMICS, predict_yield  # noqa: E402

EMAIL_RE = re.compile(r"^[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+$")


class FarmerSchema(BaseModel):
    name: str = Field(min_length=1)
    email: str

    @field_validator("email")
    @classmethod
    def check_email(cls, v: str) -> str:
        if not EMAIL_RE.match(v or ""):
            raise ValueError("Invalid farmer email")
        return v


class AuthTokenSchema(BaseModel):
    access_token: str = Field(min_length=5)
    token_type: str = "bearer"

DISEASE_DATASET = json.loads((REPO_ROOT / "backend" / "dataset" / "crop_diseases.json").read_text(encoding="utf-8"))
DISEASE_SAMPLE_IDS = [entry["id"] for entry in DISEASE_DATASET]

TEN_CROPS = ["Tomato", "Potato", "Wheat", "Rice", "Cotton", "Corn", "Banana", "Mango", "Chilli", "Sugarcane"]
SOILS = ["Loamy", "Black", "Clay", "Red", "Sandy"]
SEASONS = ["Kharif", "Rabi", "Zaid"]
SIX_STATES = ["Punjab", "Tamil Nadu", "Karnataka", "Maharashtra", "Kerala", "Andhra Pradesh"]


def _free_port():
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


def _http_json(url, method="GET", payload=None, headers=None):
    req_headers = {"Content-Type": "application/json", **(headers or {})}
    data = json.dumps(payload).encode("utf-8") if payload is not None else None
    req = urllib.request.Request(url, data=data, headers=req_headers, method=method)
    try:
        with urllib.request.urlopen(req, timeout=45) as resp:
            return resp.status, json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as err:
        raw = err.read().decode("utf-8", errors="ignore")
        try:
            body = json.loads(raw)
        except Exception:
            body = {"error": raw}
        return err.code, body


@pytest.fixture(scope="module")
def api_base_url():
    external = os.environ.get("API_URL")
    if external:
        yield external.rstrip("/")
        return

    port = _free_port()
    db_file = Path(tempfile.gettempdir()) / f"agroguard-pytest-{os.getpid()}.sqlite"
    if db_file.exists():
        db_file.unlink()

    env = {
        **os.environ,
        "NODE_ENV": "test",
        "PORT": str(port),
        "HOST": "127.0.0.1",
        "DB_PATH": str(db_file),
        "AUTH_RATE_LIMIT_MAX": "5000",
        "JWT_SECRET": "pytest-agroguard-secret-key",
        "PYTHON_BIN": sys.executable,
    }
    proc = subprocess.Popen(
        ["node", "src/server.js"],
        cwd=str(REPO_ROOT / "backend"),
        env=env,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    base = f"http://127.0.0.1:{port}"
    try:
        deadline = time.time() + 25
        while time.time() < deadline:
            try:
                status, _ = _http_json(f"{base}/api/health")
                if status == 200:
                    break
            except Exception:
                time.sleep(0.25)
        else:
            raise RuntimeError("Isolated Express backend failed to start for pytest")
        yield base
    finally:
        proc.terminate()
        try:
            proc.wait(timeout=5)
        except Exception:
            proc.kill()
        if db_file.exists():
            db_file.unlink(missing_ok=True)


@pytest.fixture(scope="module")
def auth_headers(api_base_url):
    email = "pytest.farmer@agroguard.ai"
    status, otp_res = _http_json(
        f"{api_base_url}/api/auth/send-otp",
        method="POST",
        payload={"identifier": email, "channel": "email"},
    )
    assert status == 200 and otp_res.get("demoCode")
    v_status, v_res = _http_json(
        f"{api_base_url}/api/auth/verify-otp",
        method="POST",
        payload={"identifier": email, "code": otp_res["demoCode"], "fullName": "Pytest Farmer"},
    )
    assert v_status == 200 and v_res.get("token")
    return {"Authorization": f"Bearer {v_res['token']}"}


# =============================================================================
# SECTION A: FastAPI & Pydantic Schema Validation (32 tests)
# =============================================================================
def test_fastapi_root_health():
    assert isinstance(fastapi_app, FastAPI)
    routes = {getattr(r, "path", None) for r in fastapi_app.routes}
    assert "/" in routes
    root_route = next(r for r in fastapi_app.routes if getattr(r, "path", None) == "/")
    payload = asyncio.run(root_route.endpoint()) if asyncio.iscoroutinefunction(root_route.endpoint) else root_route.endpoint()
    assert "AgroGuard" in payload.get("message", "")


@pytest.mark.parametrize(
    "name,email",
    [
        ("Ramesh", "ramesh@agro.in"),
        ("Suresh", "suresh.kisan@gmail.com"),
        ("Anita", "anita@farm.org"),
        ("Vikram", "vikram@agroguard.ai"),
        ("Meena", "meena.tamil@mail.in"),
        ("Kiran", "kiran.ap@mail.com"),
        ("Priya", "priya.kerala@farm.in"),
        ("Arjun", "arjun.punjab@agri.co"),
        ("Divya", "divya@rice.in"),
        ("Manoj", "manoj@wheat.in"),
        ("Lakshmi", "lakshmi@banana.in"),
        ("Deepak", "deepak@mango.in"),
        ("Kavita", "kavita@cotton.in"),
        ("Rahul", "rahul@corn.in"),
    ],
)
def test_valid_user_schemas(name, email):
    user = FarmerSchema(name=name, email=email)
    tok = AuthTokenSchema(access_token="jwt.token.value", token_type="bearer")
    assert user.email == email
    assert user.name == name
    assert tok.token_type == "bearer"


@pytest.mark.parametrize(
    "bad_email",
    [
        "not-an-email",
        "@missing-local.com",
        "missing-domain@",
        "spaces in@mail.com",
        "double@@mail.com",
        "",
        "plainstring",
        "farmer@.com",
        "farmer@domain",
        "a@b.c.",
        "user@sub..domain.com",
        "user@",
        "@domain.org",
        "bad email@agro.in",
        "user<>@agro.in",
    ],
)
def test_invalid_email_rejected_by_pydantic(bad_email):
    with pytest.raises(ValidationError):
        FarmerSchema(name="Farmer", email=bad_email)


# =============================================================================
# SECTION B: Crop Disease Dataset & Agronomy Economics Integrity (40 tests)
# =============================================================================
@pytest.mark.parametrize("entry", DISEASE_DATASET, ids=[e["id"] for e in DISEASE_DATASET])
def test_disease_dataset_entry_complete(entry):
    for key in ("id", "crop", "disease", "symptoms", "treatment", "prevention", "recommendedFertilizer", "recommendedPesticide", "confidenceBand", "severityLevels"):
        assert key in entry and entry[key] is not None
    assert len(entry["confidenceBand"]) == 2
    assert 0.5 <= entry["confidenceBand"][0] <= entry["confidenceBand"][1] <= 1.0


@pytest.mark.parametrize("crop", TEN_CROPS)
def test_supported_crop_in_dataset_and_economics(crop):
    assert any(d["crop"] == crop for d in DISEASE_DATASET)
    assert crop in CROP_BASELINE_PER_HA and CROP_BASELINE_PER_HA[crop] > 0
    econ = CROP_ECONOMICS[crop]
    assert econ["price_per_ton"] > 0
    assert econ["cost_per_ha"] >= 0
    assert econ["days"] > 0


# =============================================================================
# SECTION C: ML RandomForest Yield Predictor Inference (160 tests)
# =============================================================================
@pytest.mark.parametrize("crop", list(CROP_BASELINE_PER_HA.keys()))
@pytest.mark.parametrize("soil", SOILS)
@pytest.mark.parametrize("season", SEASONS)
def test_ml_yield_predictor_matrix(crop, soil, season):
    res = predict_yield(crop=crop, area=2.5, soil=soil, irrigation="Drip", fertilizer="Moderate", season=season)
    assert res["crop"] == crop
    assert res["estimatedTotalYield"] > 0
    assert res["estimatedYieldPerHectare"] > 0
    assert res["estimatedProfitInr"] >= 0
    assert res["status"] in {"EXCELLENT", "GOOD", "AVERAGE", "LOW"}
    assert res["source"] == "ml_model"
    assert len(res["recommendations"]) >= 2


@pytest.mark.parametrize("bad_area", [0, -0.5, -10])
def test_ml_yield_rejects_non_positive_area(bad_area):
    with pytest.raises(ValueError):
        predict_yield(crop="Tomato", area=bad_area)


@pytest.mark.parametrize("bad_crop", ["Dragonfruit", "SaffronUnknown", "InvalidCrop", ""])
def test_ml_yield_rejects_unsupported_crop(bad_crop):
    with pytest.raises(ValueError):
        predict_yield(crop=bad_crop, area=2.0)


@pytest.mark.parametrize(
    "irrigation,fertilizer,rainfall",
    [
        ("Drip", "High", 850.0),
        ("Sprinkler", "Moderate", 620.0),
        ("Rainfed", "Low", 240.0),
        ("Canal", "High", 950.0),
        ("Drip", "Low", 480.0),
        ("Sprinkler", "High", 780.0),
    ],
)
def test_ml_yield_agronomy_inputs(irrigation, fertilizer, rainfall):
    res = predict_yield(crop="Wheat", area=3.0, soil="Black", irrigation=irrigation, fertilizer=fertilizer, season="Rabi", rainfall_mm=rainfall, area_unit="Hectares")
    assert res["areaHectares"] == 3.0
    assert res["estimatedTotalYield"] > 0


# =============================================================================
# SECTION D: Live Express REST API Integration Suite (100+ tests)
# =============================================================================
@pytest.mark.parametrize(
    "identifier,channel",
    [
        ("kisan1@agro.in", "email"),
        ("kisan2@agro.in", "email"),
        ("kisan3@agro.in", "email"),
        ("kisan4@agro.in", "email"),
        ("kisan5@agro.in", "email"),
        ("9876543210", "mobile"),
        ("9876543211", "mobile"),
        ("9876543212", "mobile"),
        ("9876543213", "mobile"),
        ("9876543214", "mobile"),
    ],
)
def test_api_otp_generation_live(api_base_url, identifier, channel):
    status, data = _http_json(f"{api_base_url}/api/auth/send-otp", method="POST", payload={"identifier": identifier, "channel": channel})
    assert status == 200
    assert data.get("success") is True
    assert len(str(data.get("demoCode", ""))) == 6


def test_api_otp_five_attempt_lockout_and_resend(api_base_url):
    target = "lockout.pytest@agroguard.ai"
    s1, _ = _http_json(f"{api_base_url}/api/auth/send-otp", method="POST", payload={"identifier": target, "channel": "email"})
    assert s1 == 200
    for i in range(4):
        st, body = _http_json(f"{api_base_url}/api/auth/verify-otp", method="POST", payload={"identifier": target, "code": f"00000{i}"})
        assert st == 400 and "incorrect" in body.get("error", "").lower()
    st5, body5 = _http_json(f"{api_base_url}/api/auth/verify-otp", method="POST", payload={"identifier": target, "code": "999999"})
    assert st5 == 429 and "too many" in body5.get("error", "").lower()

    s2, fresh = _http_json(f"{api_base_url}/api/auth/send-otp", method="POST", payload={"identifier": target, "channel": "email"})
    assert s2 == 200
    ok_st, ok_body = _http_json(f"{api_base_url}/api/auth/verify-otp", method="POST", payload={"identifier": target, "code": fresh["demoCode"]})
    assert ok_st == 200 and ok_body.get("token")


@pytest.mark.parametrize(
    "endpoint,method",
    [
        ("/api/profile", "GET"),
        ("/api/farm/overview", "GET"),
        ("/api/farm/activity", "GET"),
        ("/api/disease/history", "GET"),
        ("/api/yield/history", "GET"),
        ("/api/weather", "GET"),
        ("/api/stats", "GET"),
        ("/api/analytics", "GET"),
        ("/api/alerts", "GET"),
        ("/api/schemes", "GET"),
        ("/api/expenses", "GET"),
        ("/api/seed-listings/mine", "GET"),
        ("/api/assistant/chat", "POST"),
        ("/api/location/detect", "POST"),
    ],
)
def test_api_private_routes_reject_unauthenticated(api_base_url, endpoint, method):
    st, _ = _http_json(f"{api_base_url}{endpoint}", method=method, payload={} if method == "POST" else None)
    assert st == 401


@pytest.mark.parametrize("crop", TEN_CROPS)
def test_api_yield_estimate_all_crops(api_base_url, auth_headers, crop):
    st, data = _http_json(
        f"{api_base_url}/api/yield/estimate",
        method="POST",
        payload={"crop": crop, "area": 2.0, "soil": "Loamy", "season": "Kharif"},
        headers=auth_headers,
    )
    assert st == 200
    assert data["crop"] == crop
    assert data["estimatedTotalYield"] > 0


@pytest.mark.parametrize("sample_id", DISEASE_SAMPLE_IDS)
def test_api_disease_detect_all_samples(api_base_url, auth_headers, sample_id):
    expected_entry = next(d for d in DISEASE_DATASET if d["id"] == sample_id)
    st, data = _http_json(f"{api_base_url}/api/disease/detect", method="POST", payload={"sampleId": sample_id}, headers=auth_headers)
    assert st == 200
    assert data["result"]["crop"] == expected_entry["crop"]
    assert data["result"]["disease"] == expected_entry["disease"]
    assert data["result"]["confidence"] > 0


@pytest.mark.parametrize("state", SIX_STATES + ["All"])
def test_api_state_seeds_and_plantation(api_base_url, state):
    q = urllib.parse.quote(state)
    st1, d1 = _http_json(f"{api_base_url}/api/seed-listings?state={q}")
    st2, d2 = _http_json(f"{api_base_url}/api/seed-listings/plantation?state={q}")
    assert st1 == 200 and isinstance(d1.get("listings"), list)
    assert st2 == 200 and d2.get("state") in SIX_STATES


@pytest.mark.parametrize("region", SIX_STATES)
def test_api_location_detect_regions(api_base_url, auth_headers, region):
    st, data = _http_json(f"{api_base_url}/api/location/detect", method="POST", payload={"region": region}, headers=auth_headers)
    assert st == 200
    assert data["user"]["region"] == region


@pytest.mark.parametrize("crop", TEN_CROPS)
def test_api_market_search_all_crops(api_base_url, auth_headers, crop):
    st, data = _http_json(f"{api_base_url}/api/market/prices?search={urllib.parse.quote(crop)}", headers=auth_headers)
    assert st == 200
    assert any(p["crop"] == crop for p in data.get("prices", []))


@pytest.mark.parametrize(
    "prompt",
    [
        "How do I treat tomato early blight?",
        "What is the best yield fertilizer plan?",
        "Today mandi market price for rice?",
        "Tell me about PM-KISAN scheme",
        "Will it rain tomorrow on my farm?",
    ],
)
def test_api_ai_assistant_prompts(api_base_url, auth_headers, prompt):
    st, data = _http_json(f"{api_base_url}/api/assistant/chat", method="POST", payload={"message": prompt}, headers=auth_headers)
    assert st == 200 and len(data.get("reply", "")) > 10


def test_api_full_farm_expenses_schemes_alerts_lifecycle(api_base_url, auth_headers):
    # Zone create -> irrigate -> delete
    z_st, z_data = _http_json(f"{api_base_url}/api/farm/zones", method="POST", payload={"name": "Zone Pytest", "crop": "Corn"}, headers=auth_headers)
    assert z_st == 200
    zid = z_data["zone"]["id"]
    i_st, _ = _http_json(f"{api_base_url}/api/farm/zones/{zid}/irrigate", method="POST", payload={}, headers=auth_headers)
    assert i_st == 200
    d_st, _ = _http_json(f"{api_base_url}/api/farm/zones/{zid}", method="DELETE", headers=auth_headers)
    assert d_st == 200

    # Expense create -> verify net profit math -> delete
    e_st, e_data = _http_json(f"{api_base_url}/api/expenses", method="POST", payload={"type": "expense", "category": "Bio-Fungicide", "crop": "Tomato", "amount": 950}, headers=auth_headers)
    assert e_st == 200
    eid = e_data["transaction"]["id"]
    g_st, g_data = _http_json(f"{api_base_url}/api/expenses", headers=auth_headers)
    assert g_st == 200 and "netProfit" in g_data["summary"]
    de_st, _ = _http_json(f"{api_base_url}/api/expenses/{eid}", method="DELETE", headers=auth_headers)
    assert de_st == 200

    # Schemes, Alerts, Market Favorites, Profile, Stats, Analytics
    assert _http_json(f"{api_base_url}/api/schemes", headers=auth_headers)[0] == 200
    assert _http_json(f"{api_base_url}/api/schemes/pm-kisan/apply", method="POST", payload={}, headers=auth_headers)[0] == 200
    assert _http_json(f"{api_base_url}/api/alerts/read-all", method="POST", payload={}, headers=auth_headers)[0] == 200
    assert _http_json(f"{api_base_url}/api/market/favorites", method="POST", payload={"crop": "Tomato"}, headers=auth_headers)[0] == 200
    assert _http_json(f"{api_base_url}/api/profile", method="PATCH", payload={"district": "Pune"}, headers=auth_headers)[0] == 200
    assert _http_json(f"{api_base_url}/api/stats", headers=auth_headers)[0] == 200
    assert _http_json(f"{api_base_url}/api/analytics", headers=auth_headers)[0] == 200
