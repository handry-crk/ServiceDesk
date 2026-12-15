"""Integrasi Yang baru + Log aktivitas di Service Desk."""
import os

os.environ.update(USE_MOCK_DB="true", DISABLE_JOBS="true", DATA_DIR="/tmp/sd-test", DEFAULT_ADMIN_PIN="111111")

from fastapi.testclient import TestClient  # noqa: E402

from app.main import app  # noqa: E402


def test_login_logout_logged():
    with TestClient(app) as c:
        assert c.post("/api/auth/login", json={"name": "Admin", "pin": "000000"}).status_code == 401
        assert c.post("/api/auth/login", json={"name": "Hantu", "pin": "000000"}).status_code == 401
        t = c.post("/api/auth/login", json={"name": "Admin", "pin": "111111"}).json()["token"]
        h = {"Authorization": "Bearer " + t}
        c.post("/api/crk/view", json={"page": "/cases"}, headers=h)
        rows = c.get("/api/crk/activity", headers=h).json()
        got = {(r["kind"], r["detail"]) for r in rows}
        assert {("gagal masuk", "PIN salah"), ("gagal masuk", "Nama/email tidak dikenal"), ("masuk", ""), ("halaman", "")} <= got
        assert c.get("/api/crk/updates", headers=h).json()["unread"] >= 1
        c.post("/api/auth/logout", headers=h)
        t2 = c.post("/api/auth/login", json={"name": "Admin", "pin": "111111"}).json()["token"]
        rows = c.get("/api/crk/activity?kind=keluar", headers={"Authorization": "Bearer " + t2}).json()
        assert len(rows) == 1
