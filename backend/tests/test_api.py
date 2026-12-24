from fastapi.testclient import TestClient
import pytest

from app.main import app

client = TestClient(app)


@pytest.fixture
def auth_headers():
    response = client.post("/api/auth/login", json={"username": "commander", "password": "Arrakis2049!"})
    assert response.status_code == 200
    return {"Authorization": f"Bearer {response.json()['access_token']}"}


def test_login_and_protected_state(auth_headers):
    r = client.get("/api/health")
    assert r.status_code == 200
    assert r.json()["status"] == "ok"

    assert client.get("/api/simulation/state").status_code == 401
    s = client.get("/api/simulation/state", headers=auth_headers)
    assert s.status_code == 200
    data = s.json()
    assert data["grid_cols"] == 24
    assert data["grid_rows"] == 16
    assert len(data["harvesters"]) == 3


def test_rejects_bad_password():
    response = client.post("/api/auth/login", json={"username": "commander", "password": "wrong-password"})
    assert response.status_code == 401


def test_account_registration_and_email_password_reset(monkeypatch):
    import uuid
    from app.api import auth_routes

    suffix = uuid.uuid4().hex[:10]
    username = f"pilot_{suffix}"
    email = f"{username}@example.org"
    created = client.post("/api/auth/register", json={"username": username, "email": email, "password": "InitialPassword42!"})
    assert created.status_code == 201
    assert client.get("/api/simulation/state", headers={"Authorization": f"Bearer {created.json()['access_token']}"}).status_code == 200

    sent_codes = []
    monkeypatch.setattr(auth_routes, "smtp_configured", lambda: True)
    monkeypatch.setattr(auth_routes, "send_password_otp", lambda recipient, code: sent_codes.append((recipient, code)))
    forgot = client.post("/api/auth/forgot-password", json={"identifier": email})
    assert forgot.status_code == 202
    assert sent_codes[0][0] == email

    changed = client.post("/api/auth/reset-password", json={"identifier": username, "code": sent_codes[0][1], "new_password": "ReplacementPassword42!"})
    assert changed.status_code == 200
    assert client.post("/api/auth/login", json={"username": username, "password": "InitialPassword42!"}).status_code == 401
    assert client.post("/api/auth/login", json={"username": username, "password": "ReplacementPassword42!"}).status_code == 200


def test_google_login_is_explicitly_unconfigured_without_client_id(monkeypatch):
    from app.api import auth_routes

    monkeypatch.delenv("SIETCH_GOOGLE_CLIENT_ID", raising=False)
    response = client.post("/api/auth/google", json={"credential": "x" * 40})
    assert response.status_code == 503


def test_logout_revokes_session(auth_headers):
    response = client.post("/api/auth/logout", headers=auth_headers)
    assert response.status_code == 204
    assert client.get("/api/simulation/state", headers=auth_headers).status_code == 401


def test_simulation_controls_and_scenarios(auth_headers):
    reset = client.post("/api/simulation/reset", json={"seed": 42}, headers=auth_headers)
    assert reset.status_code == 200
    assert reset.json()["tick"] == 0

    step = client.post("/api/simulation/step", headers=auth_headers)
    assert step.status_code == 200
    assert step.json()["tick"] == 1

    surge = client.post("/api/scenarios/worm_surge", headers=auth_headers)
    assert surge.status_code == 200
    assert surge.json()["threat_level"] >= 80.0

    tx_res = client.post("/api/scenarios/suspicious_transfer", headers=auth_headers)
    assert tx_res.status_code == 200
    flagged = [t for t in tx_res.json()["transactions"] if t["flagged"]]
    assert len(flagged) >= 1

    review = client.post(f"/api/transactions/{flagged[0]['id']}/review", json={"decision": "rejected"}, headers=auth_headers)
    assert review.status_code == 200
    assert review.json()["review_status"] == "rejected"

    comp = client.post("/api/comparison/run", json={"seed": 42, "duration_ticks": 30}, headers=auth_headers)
    assert comp.status_code == 200
    assert comp.json()["duration_ticks"] == 30
