from datetime import date, datetime, time, timedelta
import io
import os
import sys
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from openpyxl import load_workbook
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

# Ensure backend directory is on sys.path
BACKEND_DIR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BACKEND_DIR))

os.environ["DATABASE_URL"] = f"sqlite:///{(BACKEND_DIR / 'test_absensi.db').as_posix()}"

from app.database import Base, get_db
from app.main import app
from app.models import AttendanceSetting, InternProfile, User
from app.routers import admin as admin_router
from app.routers import auth as auth_router
from app.routers import intern as intern_router
from app.security import hash_password

TEST_DB_PATH = BACKEND_DIR / "test_absensi.db"
engine = create_engine(
    f"sqlite:///{TEST_DB_PATH.as_posix()}",
    connect_args={"check_same_thread": False},
)
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


def override_get_db():
    db = TestingSessionLocal()
    try:
        yield db
    finally:
        db.close()


app.dependency_overrides[get_db] = override_get_db


@pytest.fixture(autouse=True)
def setup_db():
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    db = TestingSessionLocal()
    db.add(
        AttendanceSetting(
            check_in_start=time(7, 0),
            check_in_end=time(8, 0),
            check_out_start=time(16, 0),
            check_out_end=time(16, 30),
        )
    )
    db.add(
        User(
            username="admin",
            email="admin@pln-up3tk.co.id",
            password_hash=hash_password("admin123"),
            role="admin",
            account_status="active",
        )
    )
    db.commit()
    db.close()
    yield
    engine.dispose()
    if TEST_DB_PATH.exists():
        TEST_DB_PATH.unlink()


client = TestClient(app)


def login_token(identifier: str, password: str) -> str:
    res = client.post("/api/auth/login", json={"identifier": identifier, "password": password})
    assert res.status_code == 200, res.text
    return res.json()["access_token"]


def register_sample_intern(username="rina.wati", start_offset=-10, end_offset=30):
    today = date.today()
    res = client.post(
        "/api/auth/register",
        data={
            "username": username,
            "email": f"{username}@unila.ac.id",
            "password": "password123",
            "full_name": "Rina Wati",
            "nim_npm": "2215061099",
            "university": "Universitas Lampung",
            "faculty": "Fakultas Teknik",
            "major": "Teknik Informatika",
            "phone": "081234567890",
            "address": "Bandar Lampung",
            "start_date": (today + timedelta(days=start_offset)).isoformat(),
            "end_date": (today + timedelta(days=end_offset)).isoformat(),
        },
    )
    return res


def test_registration_pending_and_admin_approval():
    res = register_sample_intern()
    assert res.status_code == 201
    assert res.json()["status"] == "pending"

    # Cannot login while pending
    login_res = client.post(
        "/api/auth/login", json={"identifier": "rina.wati", "password": "password123"}
    )
    assert login_res.status_code == 403
    assert "menunggu persetujuan" in login_res.json()["detail"].lower()

    admin_token = login_token("admin", "admin123")
    regs = client.get(
        "/api/admin/registrations?status_filter=pending",
        headers={"Authorization": f"Bearer {admin_token}"},
    )
    assert regs.status_code == 200
    assert len(regs.json()) == 1
    uid = regs.json()[0]["id"]

    approve = client.post(
        f"/api/admin/registrations/{uid}/review",
        json={"action": "approve"},
        headers={"Authorization": f"Bearer {admin_token}"},
    )
    assert approve.status_code == 200

    # Now intern can login
    intern_token = login_token("rina.wati", "password123")
    assert intern_token

    # Role guard: intern cannot access admin dashboard
    forbidden = client.get(
        "/api/admin/dashboard",
        headers={"Authorization": f"Bearer {intern_token}"},
    )
    assert forbidden.status_code == 403


def test_internship_period_enforcement():
    admin_token = login_token("admin", "admin123")

    # Expired intern
    register_sample_intern("expired.user", start_offset=-60, end_offset=-1)
    regs = client.get(
        "/api/admin/registrations?status_filter=pending",
        headers={"Authorization": f"Bearer {admin_token}"},
    ).json()
    uid = regs[0]["id"]
    client.post(
        f"/api/admin/registrations/{uid}/review",
        json={"action": "approve"},
        headers={"Authorization": f"Bearer {admin_token}"},
    )

    res = client.post(
        "/api/auth/login", json={"identifier": "expired.user", "password": "password123"}
    )
    assert res.status_code == 403
    assert "berakhir" in res.json()["detail"].lower()


def test_attendance_windows_and_no_duplicates(monkeypatch):
    admin_token = login_token("admin", "admin123")
    register_sample_intern("budi.test")
    uid = client.get(
        "/api/admin/registrations?status_filter=pending",
        headers={"Authorization": f"Bearer {admin_token}"},
    ).json()[0]["id"]
    client.post(
        f"/api/admin/registrations/{uid}/review",
        json={"action": "approve"},
        headers={"Authorization": f"Bearer {admin_token}"},
    )
    intern_token = login_token("budi.test", "password123")
    headers = {"Authorization": f"Bearer {intern_token}"}

    today = date.today()

    # 1. Before 07:00 -> blocked
    monkeypatch.setattr(intern_router, "now_wib", lambda: datetime.combine(today, time(6, 45)))
    r1 = client.post("/api/intern/attendance/check-in", headers=headers)
    assert r1.status_code == 400

    # 2. Inside 07:00 - 08:00 -> success
    monkeypatch.setattr(intern_router, "now_wib", lambda: datetime.combine(today, time(7, 30)))
    r2 = client.post("/api/intern/attendance/check-in", headers=headers)
    assert r2.status_code == 200

    # 3. Duplicate check-in -> blocked
    r3 = client.post("/api/intern/attendance/check-in", headers=headers)
    assert r3.status_code == 400

    # 4. Check-out before 16:00 -> blocked
    monkeypatch.setattr(intern_router, "now_wib", lambda: datetime.combine(today, time(15, 50)))
    r4 = client.post("/api/intern/attendance/check-out", headers=headers)
    assert r4.status_code == 400

    # 5. Check-out inside 16:00 - 16:30 -> success
    monkeypatch.setattr(intern_router, "now_wib", lambda: datetime.combine(today, time(16, 15)))
    r5 = client.post("/api/intern/attendance/check-out", headers=headers)
    assert r5.status_code == 200

    # 6. Export Excel contains the record
    excel_res = client.get(
        "/api/admin/reports/export?report_type=daily",
        headers={"Authorization": f"Bearer {admin_token}"},
    )
    assert excel_res.status_code == 200
    wb = load_workbook(io.BytesIO(excel_res.content))
    ws = wb.active
    assert ws.cell(row=5, column=2).value == "Rina Wati"
    assert ws.cell(row=5, column=8).value == "Hadir"


def test_leave_request_and_approval():
    admin_token = login_token("admin", "admin123")
    register_sample_intern("sari.izin")
    uid = client.get(
        "/api/admin/registrations?status_filter=pending",
        headers={"Authorization": f"Bearer {admin_token}"},
    ).json()[0]["id"]
    client.post(
        f"/api/admin/registrations/{uid}/review",
        json={"action": "approve"},
        headers={"Authorization": f"Bearer {admin_token}"},
    )
    intern_token = login_token("sari.izin", "password123")

    today = date.today()
    leave_res = client.post(
        "/api/intern/leave-requests",
        data={
            "leave_type": "Sakit",
            "leave_date": today.isoformat(),
            "reason": "Demam tinggi",
        },
        headers={"Authorization": f"Bearer {intern_token}"},
    )
    assert leave_res.status_code == 201
    leave_id = leave_res.json()["id"]

    approve_leave = client.post(
        f"/api/admin/leave-requests/{leave_id}/review",
        json={"action": "approve", "admin_notes": "Lekas sembuh"},
        headers={"Authorization": f"Bearer {admin_token}"},
    )
    assert approve_leave.status_code == 200

    hist = client.get(
        "/api/intern/attendance/history",
        headers={"Authorization": f"Bearer {intern_token}"},
    ).json()
    assert len(hist) == 1
    assert hist[0]["status"] == "Sakit"
