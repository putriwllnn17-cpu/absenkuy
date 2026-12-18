import io
from datetime import date, datetime, timedelta
from typing import Optional

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile, status
from fastapi.responses import StreamingResponse
from openpyxl import Workbook
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from sqlalchemy import extract, or_
from sqlalchemy.orm import Session, joinedload

from ..config import PHOTO_DIR
from ..database import get_db
from ..models import (
    ActivityLog,
    Attendance,
    AttendanceSetting,
    InternProfile,
    LeaveRequest,
    User,
    now_wib,
)
from ..schemas import (
    ApprovalAction,
    AttendanceSettingOut,
    AttendanceSettingUpdate,
    InternDetailOut,
    InternUpdate,
    LeaveReviewAction,
    ManualAttendanceUpdate,
)
from ..security import get_current_admin, hash_password
from ..services.activity import log_activity
from .auth import ALLOWED_IMAGE_EXT, save_upload_file
from .intern import get_or_create_settings

router = APIRouter(prefix="/api/admin", tags=["Admin"])


def serialize_intern(u: User, today: date) -> InternDetailOut:
    p = u.profile
    is_period_active = (
        u.account_status == "active"
        and p is not None
        and p.start_date <= today <= p.end_date
    )
    return InternDetailOut(
        id=u.id,
        username=u.username,
        email=u.email,
        role=u.role,
        account_status=u.account_status,
        rejection_reason=u.rejection_reason,
        created_at=u.created_at,
        full_name=p.full_name if p else u.username,
        nim_npm=p.nim_npm if p else "-",
        university=p.university if p else "-",
        faculty=p.faculty if p else "-",
        major=p.major if p else "-",
        phone=p.phone if p else "-",
        address=p.address if p else "-",
        start_date=p.start_date if p else today,
        end_date=p.end_date if p else today,
        photo_url=p.photo_url if p else None,
        is_period_active=is_period_active,
    )


@router.get("/dashboard")
def get_admin_dashboard(
    admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    now = now_wib()
    today = now.date()

    interns = (
        db.query(User)
        .options(joinedload(User.profile))
        .filter(User.role == "intern")
        .all()
    )

    approved_interns = [u for u in interns if u.account_status == "active"]
    active_period_interns = [
        u
        for u in approved_interns
        if u.profile and u.profile.start_date <= today <= u.profile.end_date
    ]
    pending_registrations = sum(1 for u in interns if u.account_status == "pending")

    today_atts = (
        db.query(Attendance)
        .filter(Attendance.date == today)
        .all()
    )
    att_by_user = {a.user_id: a for a in today_atts}

    hadir_today = sum(1 for a in today_atts if a.status == "Hadir")
    izin_today = sum(1 for a in today_atts if a.status == "Izin")
    sakit_today = sum(1 for a in today_atts if a.status == "Sakit")
    belum_absen_today = sum(
        1 for u in active_period_interns if u.id not in att_by_user
    )

    pending_leaves = (
        db.query(LeaveRequest).filter(LeaveRequest.status == "pending").count()
    )

    # Daily stats for the last 14 days
    start_14 = today - timedelta(days=13)
    atts_14 = (
        db.query(Attendance)
        .filter(Attendance.date >= start_14, Attendance.date <= today)
        .all()
    )
    daily_map: dict[str, dict] = {}
    for i in range(14):
        d = start_14 + timedelta(days=i)
        daily_map[d.isoformat()] = {
            "date": d.strftime("%d %b"),
            "iso_date": d.isoformat(),
            "Hadir": 0,
            "Izin": 0,
            "Sakit": 0,
            "Alpha": 0,
        }
    for a in atts_14:
        key = a.date.isoformat()
        if key in daily_map and a.status in daily_map[key]:
            daily_map[key][a.status] += 1

    # Monthly stats for the last 6 months
    monthly_chart = []
    for offset in range(5, -1, -1):
        m_date = (today.replace(day=1) - timedelta(days=offset * 28)).replace(day=1)
        m_atts = (
            db.query(Attendance)
            .filter(
                extract("year", Attendance.date) == m_date.year,
                extract("month", Attendance.date) == m_date.month,
            )
            .all()
        )
        counts = {"Hadir": 0, "Izin": 0, "Sakit": 0, "Alpha": 0}
        for a in m_atts:
            if a.status in counts:
                counts[a.status] += 1
        monthly_chart.append(
            {
                "month": m_date.strftime("%b %Y"),
                **counts,
            }
        )

    # Recent attendance activity
    recent_atts = (
        db.query(Attendance)
        .options(joinedload(Attendance.user).joinedload(User.profile))
        .order_by(Attendance.updated_at.desc())
        .limit(10)
        .all()
    )
    recent_activity = [
        {
            "id": a.id,
            "user_id": a.user_id,
            "full_name": a.user.profile.full_name if a.user and a.user.profile else "-",
            "university": a.user.profile.university if a.user and a.user.profile else "-",
            "date": a.date.isoformat(),
            "check_in_time": a.check_in_time.strftime("%H:%M:%S") if a.check_in_time else None,
            "check_out_time": a.check_out_time.strftime("%H:%M:%S") if a.check_out_time else None,
            "status": a.status,
            "notes": a.notes,
        }
        for a in recent_atts
    ]

    return {
        "cards": {
            "total_interns": len(approved_interns),
            "active_period_interns": len(active_period_interns),
            "hadir_today": hadir_today,
            "izin_today": izin_today,
            "sakit_today": sakit_today,
            "belum_absen_today": belum_absen_today,
            "pending_registrations": pending_registrations,
            "pending_leaves": pending_leaves,
        },
        "daily_chart": list(daily_map.values()),
        "monthly_chart": monthly_chart,
        "recent_activity": recent_activity,
        "server_time": now.strftime("%Y-%m-%d %H:%M:%S WIB"),
    }


# ---------------- REGISTRATION APPROVALS ----------------


@router.get("/registrations")
def list_registrations(
    status_filter: Optional[str] = Query("pending"),
    admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    today = now_wib().date()
    query = (
        db.query(User)
        .options(joinedload(User.profile))
        .filter(User.role == "intern")
    )
    if status_filter and status_filter != "all":
        query = query.filter(User.account_status == status_filter)
    users = query.order_by(User.created_at.desc()).all()
    return [serialize_intern(u, today) for u in users]


@router.post("/registrations/{user_id}/review")
def review_registration(
    user_id: int,
    payload: ApprovalAction,
    admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    user = (
        db.query(User)
        .options(joinedload(User.profile))
        .filter(User.id == user_id, User.role == "intern")
        .first()
    )
    if not user:
        raise HTTPException(status_code=404, detail="Data pendaftar tidak ditemukan.")

    name = user.profile.full_name if user.profile else user.username
    if payload.action == "approve":
        user.account_status = "active"
        user.rejection_reason = None
        desc = f"Admin menyetujui pendaftaran akun {name}."
        action_name = "APPROVE_REGISTRATION"
    else:
        if not payload.rejection_reason or not payload.rejection_reason.strip():
            raise HTTPException(
                status_code=400,
                detail="Keterangan penolakan wajib diisi jika pendaftaran ditolak.",
            )
        user.account_status = "rejected"
        user.rejection_reason = payload.rejection_reason.strip()
        desc = f"Admin menolak pendaftaran akun {name}. Alasan: {user.rejection_reason}"
        action_name = "REJECT_REGISTRATION"

    user.updated_at = now_wib()
    log_activity(
        db,
        actor_id=admin.id,
        actor_name="Admin PLN UP3",
        action=action_name,
        target_type="user",
        target_id=user.id,
        description=desc,
    )
    db.commit()
    return {"message": desc, "account_status": user.account_status}


# ---------------- INTERN MANAGEMENT ----------------


@router.get("/interns")
def list_interns(
    q: Optional[str] = Query(None),
    university: Optional[str] = Query(None),
    major: Optional[str] = Query(None),
    account_status: Optional[str] = Query(None),
    period_status: Optional[str] = Query(None),  # active | upcoming | expired
    admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    today = now_wib().date()
    query = (
        db.query(User)
        .join(InternProfile, User.id == InternProfile.user_id)
        .options(joinedload(User.profile))
        .filter(User.role == "intern")
    )

    if q and q.strip():
        like_q = f"%{q.strip()}%"
        query = query.filter(
            or_(
                InternProfile.full_name.ilike(like_q),
                InternProfile.nim_npm.ilike(like_q),
                InternProfile.university.ilike(like_q),
                InternProfile.major.ilike(like_q),
                User.email.ilike(like_q),
                User.username.ilike(like_q),
            )
        )
    if university and university.strip():
        query = query.filter(InternProfile.university.ilike(f"%{university.strip()}%"))
    if major and major.strip():
        query = query.filter(InternProfile.major.ilike(f"%{major.strip()}%"))
    if account_status and account_status != "all":
        query = query.filter(User.account_status == account_status)

    users = query.order_by(InternProfile.full_name.asc()).all()
    results = []
    for u in users:
        p = u.profile
        if period_status == "active" and not (p.start_date <= today <= p.end_date):
            continue
        if period_status == "upcoming" and not (today < p.start_date):
            continue
        if period_status == "expired" and not (today > p.end_date):
            continue
        results.append(serialize_intern(u, today))
    return results


@router.post("/interns", status_code=status.HTTP_201_CREATED)
def create_intern_manual(
    username: str = Form(...),
    email: str = Form(...),
    password: str = Form(...),
    full_name: str = Form(...),
    nim_npm: str = Form(...),
    university: str = Form(...),
    faculty: str = Form(...),
    major: str = Form(...),
    phone: str = Form(...),
    address: str = Form(...),
    start_date: date = Form(...),
    end_date: date = Form(...),
    account_status: str = Form("active"),
    photo: Optional[UploadFile] = File(None),
    admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    username = username.strip()
    email = email.strip().lower()
    if end_date < start_date:
        raise HTTPException(
            status_code=400,
            detail="Tanggal selesai magang tidak boleh lebih awal dari tanggal mulai.",
        )

    existing = (
        db.query(User)
        .filter(or_(User.username == username, User.email == email))
        .first()
    )
    if existing:
        raise HTTPException(status_code=409, detail="Username atau email sudah terdaftar.")

    photo_url = None
    if photo and photo.filename:
        fname = save_upload_file(photo, PHOTO_DIR, ALLOWED_IMAGE_EXT)
        photo_url = f"/uploads/photos/{fname}"

    user = User(
        username=username,
        email=email,
        password_hash=hash_password(password),
        role="intern",
        account_status=account_status,
        created_at=now_wib(),
        updated_at=now_wib(),
    )
    db.add(user)
    db.flush()

    profile = InternProfile(
        user_id=user.id,
        full_name=full_name.strip(),
        nim_npm=nim_npm.strip(),
        university=university.strip(),
        faculty=faculty.strip(),
        major=major.strip(),
        phone=phone.strip(),
        address=address.strip(),
        start_date=start_date,
        end_date=end_date,
        photo_url=photo_url,
    )
    db.add(profile)
    log_activity(
        db,
        actor_id=admin.id,
        actor_name="Admin PLN UP3",
        action="CREATE_INTERN",
        target_type="user",
        target_id=user.id,
        description=f"Admin menambahkan anak magang: {profile.full_name} ({profile.university}).",
    )
    db.commit()
    db.refresh(user)
    return serialize_intern(user, now_wib().date())


@router.get("/interns/{user_id}")
def get_intern_detail(
    user_id: int,
    admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    user = (
        db.query(User)
        .options(joinedload(User.profile))
        .filter(User.id == user_id, User.role == "intern")
        .first()
    )
    if not user:
        raise HTTPException(status_code=404, detail="Data anak magang tidak ditemukan.")

    atts = (
        db.query(Attendance)
        .filter(Attendance.user_id == user.id)
        .order_by(Attendance.date.desc())
        .limit(30)
        .all()
    )
    summary = {"Hadir": 0, "Izin": 0, "Sakit": 0, "Alpha": 0}
    for a in db.query(Attendance).filter(Attendance.user_id == user.id).all():
        if a.status in summary:
            summary[a.status] += 1

    return {
        "intern": serialize_intern(user, now_wib().date()),
        "summary": summary,
        "recent_attendance": [
            {
                "id": a.id,
                "date": a.date.isoformat(),
                "check_in_time": a.check_in_time.strftime("%H:%M:%S") if a.check_in_time else None,
                "check_out_time": a.check_out_time.strftime("%H:%M:%S") if a.check_out_time else None,
                "status": a.status,
                "notes": a.notes,
            }
            for a in atts
        ],
    }


@router.put("/interns/{user_id}")
def update_intern(
    user_id: int,
    payload: InternUpdate,
    admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    user = (
        db.query(User)
        .options(joinedload(User.profile))
        .filter(User.id == user_id, User.role == "intern")
        .first()
    )
    if not user or not user.profile:
        raise HTTPException(status_code=404, detail="Data anak magang tidak ditemukan.")

    if payload.username and payload.username != user.username:
        if db.query(User).filter(User.username == payload.username, User.id != user.id).first():
            raise HTTPException(status_code=409, detail="Username sudah digunakan.")
        user.username = payload.username.strip()

    if payload.email and payload.email.lower() != user.email:
        if db.query(User).filter(User.email == payload.email.lower(), User.id != user.id).first():
            raise HTTPException(status_code=409, detail="Email sudah digunakan.")
        user.email = payload.email.lower()

    if payload.password:
        user.password_hash = hash_password(payload.password)

    if payload.account_status:
        user.account_status = payload.account_status

    p = user.profile
    new_start = payload.start_date or p.start_date
    new_end = payload.end_date or p.end_date
    if new_end < new_start:
        raise HTTPException(
            status_code=400,
            detail="Tanggal selesai magang tidak boleh lebih awal dari tanggal mulai.",
        )

    for field in ("full_name", "nim_npm", "university", "faculty", "major", "phone", "address"):
        val = getattr(payload, field)
        if val is not None:
            setattr(p, field, val.strip())

    p.start_date = new_start
    p.end_date = new_end
    p.updated_at = now_wib()
    user.updated_at = now_wib()

    log_activity(
        db,
        actor_id=admin.id,
        actor_name="Admin PLN UP3",
        action="UPDATE_INTERN",
        target_type="user",
        target_id=user.id,
        description=f"Admin memperbarui data & periode magang {p.full_name} ({p.start_date} s/d {p.end_date}).",
    )
    db.commit()
    db.refresh(user)
    return serialize_intern(user, now_wib().date())


@router.delete("/interns/{user_id}")
def delete_intern(
    user_id: int,
    admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    user = (
        db.query(User)
        .options(joinedload(User.profile))
        .filter(User.id == user_id, User.role == "intern")
        .first()
    )
    if not user:
        raise HTTPException(status_code=404, detail="Data anak magang tidak ditemukan.")

    name = user.profile.full_name if user.profile else user.username
    db.delete(user)
    log_activity(
        db,
        actor_id=admin.id,
        actor_name="Admin PLN UP3",
        action="DELETE_INTERN",
        target_type="user",
        target_id=user_id,
        description=f"Admin menghapus akun anak magang: {name}.",
    )
    db.commit()
    return {"message": f"Akun {name} berhasil dihapus."}


# ---------------- ATTENDANCE SETTINGS ----------------


@router.get("/settings", response_model=AttendanceSettingOut)
def get_attendance_settings(
    admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    s = get_or_create_settings(db)
    return AttendanceSettingOut(
        check_in_start=s.check_in_start.strftime("%H:%M"),
        check_in_end=s.check_in_end.strftime("%H:%M"),
        check_out_start=s.check_out_start.strftime("%H:%M"),
        check_out_end=s.check_out_end.strftime("%H:%M"),
        updated_at=s.updated_at,
    )


@router.put("/settings", response_model=AttendanceSettingOut)
def update_attendance_settings(
    payload: AttendanceSettingUpdate,
    admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    if payload.check_in_end <= payload.check_in_start:
        raise HTTPException(
            status_code=400,
            detail="Batas akhir absensi masuk harus lebih besar dari waktu mulai masuk.",
        )
    if payload.check_out_end <= payload.check_out_start:
        raise HTTPException(
            status_code=400,
            detail="Batas akhir absensi pulang harus lebih besar dari waktu mulai pulang.",
        )
    if payload.check_out_start <= payload.check_in_end:
        raise HTTPException(
            status_code=400,
            detail="Waktu mulai absensi pulang harus setelah batas akhir absensi masuk.",
        )

    s = get_or_create_settings(db)
    s.check_in_start = payload.check_in_start
    s.check_in_end = payload.check_in_end
    s.check_out_start = payload.check_out_start
    s.check_out_end = payload.check_out_end
    s.updated_at = now_wib()
    s.updated_by = admin.id

    log_activity(
        db,
        actor_id=admin.id,
        actor_name="Admin PLN UP3",
        action="UPDATE_SETTINGS",
        target_type="attendance_settings",
        target_id=s.id,
        description=(
            f"Admin mengubah jadwal absensi: Masuk {s.check_in_start.strftime('%H:%M')}–"
            f"{s.check_in_end.strftime('%H:%M')} WIB, Pulang "
            f"{s.check_out_start.strftime('%H:%M')}–{s.check_out_end.strftime('%H:%M')} WIB."
        ),
    )
    db.commit()
    db.refresh(s)
    return AttendanceSettingOut(
        check_in_start=s.check_in_start.strftime("%H:%M"),
        check_in_end=s.check_in_end.strftime("%H:%M"),
        check_out_start=s.check_out_start.strftime("%H:%M"),
        check_out_end=s.check_out_end.strftime("%H:%M"),
        updated_at=s.updated_at,
    )


# ---------------- LEAVE REQUESTS ----------------


@router.get("/leave-requests")
def list_all_leave_requests(
    status_filter: Optional[str] = Query("all"),
    admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    query = db.query(LeaveRequest).options(
        joinedload(LeaveRequest.user).joinedload(User.profile)
    )
    if status_filter and status_filter != "all":
        query = query.filter(LeaveRequest.status == status_filter)
    reqs = query.order_by(LeaveRequest.created_at.desc()).all()
    return [
        {
            "id": r.id,
            "user_id": r.user_id,
            "full_name": r.user.profile.full_name if r.user and r.user.profile else "-",
            "nim_npm": r.user.profile.nim_npm if r.user and r.user.profile else "-",
            "university": r.user.profile.university if r.user and r.user.profile else "-",
            "leave_type": r.leave_type,
            "leave_date": r.leave_date.isoformat(),
            "reason": r.reason,
            "attachment_url": r.attachment_url,
            "status": r.status,
            "admin_notes": r.admin_notes,
            "created_at": r.created_at.isoformat(),
            "reviewed_at": r.reviewed_at.isoformat() if r.reviewed_at else None,
        }
        for r in reqs
    ]


@router.post("/leave-requests/{leave_id}/review")
def review_leave_request(
    leave_id: int,
    payload: LeaveReviewAction,
    admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    req = (
        db.query(LeaveRequest)
        .options(joinedload(LeaveRequest.user).joinedload(User.profile))
        .filter(LeaveRequest.id == leave_id)
        .first()
    )
    if not req:
        raise HTTPException(status_code=404, detail="Pengajuan izin/sakit tidak ditemukan.")

    now = now_wib()
    intern_name = req.user.profile.full_name if req.user and req.user.profile else "-"
    req.admin_notes = payload.admin_notes.strip() if payload.admin_notes else None
    req.reviewed_by = admin.id
    req.reviewed_at = now

    if payload.action == "approve":
        req.status = "approved"
        att = (
            db.query(Attendance)
            .filter(Attendance.user_id == req.user_id, Attendance.date == req.leave_date)
            .first()
        )
        if att:
            att.status = req.leave_type
            att.notes = req.reason
            att.updated_at = now
        else:
            att = Attendance(
                user_id=req.user_id,
                date=req.leave_date,
                status=req.leave_type,
                notes=req.reason,
                created_at=now,
                updated_at=now,
            )
            db.add(att)
        desc = f"Admin menyetujui pengajuan {req.leave_type} {intern_name} untuk tanggal {req.leave_date.isoformat()}."
    else:
        req.status = "rejected"
        desc = f"Admin menolak pengajuan {req.leave_type} {intern_name} untuk tanggal {req.leave_date.isoformat()}."

    log_activity(
        db,
        actor_id=admin.id,
        actor_name="Admin PLN UP3",
        action="REVIEW_LEAVE",
        target_type="leave_request",
        target_id=req.id,
        description=desc,
    )
    db.commit()
    return {"message": desc, "status": req.status}


# ---------------- ATTENDANCE MONITORING & LOGS ----------------


@router.get("/attendance")
def list_attendance_monitoring(
    q: Optional[str] = Query(None),
    start_date: Optional[date] = Query(None),
    end_date: Optional[date] = Query(None),
    status_filter: Optional[str] = Query(None),
    user_id: Optional[int] = Query(None),
    admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    query = (
        db.query(Attendance)
        .join(User, Attendance.user_id == User.id)
        .join(InternProfile, User.id == InternProfile.user_id)
        .options(joinedload(Attendance.user).joinedload(User.profile))
    )

    if q and q.strip():
        like_q = f"%{q.strip()}%"
        query = query.filter(
            or_(
                InternProfile.full_name.ilike(like_q),
                InternProfile.nim_npm.ilike(like_q),
                InternProfile.university.ilike(like_q),
            )
        )
    if start_date:
        query = query.filter(Attendance.date >= start_date)
    if end_date:
        query = query.filter(Attendance.date <= end_date)
    if status_filter and status_filter != "all":
        query = query.filter(Attendance.status == status_filter)
    if user_id:
        query = query.filter(Attendance.user_id == user_id)

    records = query.order_by(Attendance.date.desc(), Attendance.updated_at.desc()).all()

    # Fetch leave requests for matching user/date to enrich leave submission time
    leaves = db.query(LeaveRequest).all()
    leave_map = {(l.user_id, l.leave_date): l for l in leaves}

    return [
        {
            "id": r.id,
            "user_id": r.user_id,
            "full_name": r.user.profile.full_name,
            "nim_npm": r.user.profile.nim_npm,
            "university": r.user.profile.university,
            "date": r.date.isoformat(),
            "check_in_time": r.check_in_time.strftime("%H:%M:%S") if r.check_in_time else None,
            "check_out_time": r.check_out_time.strftime("%H:%M:%S") if r.check_out_time else None,
            "status": r.status,
            "notes": r.notes,
            "leave_submitted_at": (
                leave_map[(r.user_id, r.date)].created_at.strftime("%Y-%m-%d %H:%M")
                if (r.user_id, r.date) in leave_map
                else None
            ),
            "updated_at": r.updated_at.strftime("%Y-%m-%d %H:%M:%S"),
        }
        for r in records
    ]


@router.put("/attendance/{attendance_id}")
def admin_update_attendance(
    attendance_id: int,
    payload: ManualAttendanceUpdate,
    admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    att = (
        db.query(Attendance)
        .options(joinedload(Attendance.user).joinedload(User.profile))
        .filter(Attendance.id == attendance_id)
        .first()
    )
    if not att:
        raise HTTPException(status_code=404, detail="Data absensi tidak ditemukan.")

    old_status = att.status
    att.status = payload.status
    if payload.notes is not None:
        att.notes = payload.notes.strip()
    att.updated_at = now_wib()

    name = att.user.profile.full_name if att.user and att.user.profile else "-"
    log_activity(
        db,
        actor_id=admin.id,
        actor_name="Admin PLN UP3",
        action="UPDATE_ATTENDANCE",
        target_type="attendance",
        target_id=att.id,
        description=f"Admin mengubah status absensi {name} ({att.date.isoformat()}) dari {old_status} menjadi {att.status}.",
    )
    db.commit()
    return {"message": "Status absensi berhasil diperbarui."}


@router.post("/attendance/mark-alpha")
def mark_absent_alpha(
    target_date: Optional[date] = Query(None),
    admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    """Mark active interns with no attendance record on target_date (default today) as Alpha."""
    d = target_date or now_wib().date()
    active_interns = (
        db.query(User)
        .join(InternProfile, User.id == InternProfile.user_id)
        .options(joinedload(User.profile))
        .filter(
            User.role == "intern",
            User.account_status == "active",
            InternProfile.start_date <= d,
            InternProfile.end_date >= d,
        )
        .all()
    )
    existing_ids = {
        row[0]
        for row in db.query(Attendance.user_id).filter(Attendance.date == d).all()
    }
    count = 0
    now = now_wib()
    for u in active_interns:
        if u.id not in existing_ids:
            db.add(
                Attendance(
                    user_id=u.id,
                    date=d,
                    status="Alpha",
                    notes="Tidak hadir tanpa keterangan",
                    created_at=now,
                    updated_at=now,
                )
            )
            count += 1

    log_activity(
        db,
        actor_id=admin.id,
        actor_name="Admin PLN UP3",
        action="MARK_ALPHA",
        target_type="attendance",
        description=f"Admin menandai {count} anak magang sebagai Alpha pada tanggal {d.isoformat()}.",
    )
    db.commit()
    return {"message": f"{count} anak magang ditandai Alpha untuk tanggal {d.isoformat()}.", "count": count}


@router.get("/activity-logs")
def get_activity_logs(
    limit: int = Query(50, ge=1, le=200),
    admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    logs = db.query(ActivityLog).order_by(ActivityLog.created_at.desc()).limit(limit).all()
    return [
        {
            "id": l.id,
            "actor_name": l.actor_name,
            "action": l.action,
            "description": l.description,
            "created_at": l.created_at.strftime("%Y-%m-%d %H:%M:%S"),
        }
        for l in logs
    ]


# ---------------- REPORTS & EXCEL EXPORT ----------------


def resolve_report_range(
    report_type: str,
    target_date: Optional[date],
    month: Optional[int],
    year: Optional[int],
    start_date: Optional[date],
    end_date: Optional[date],
) -> tuple[date, date]:
    today = now_wib().date()
    if report_type == "daily":
        d = target_date or today
        return d, d
    if report_type == "weekly":
        ref = target_date or today
        s = ref - timedelta(days=ref.weekday())
        e = s + timedelta(days=6)
        return s, e
    if report_type == "monthly":
        y = year or today.year
        m = month or today.month
        s = date(y, m, 1)
        if m == 12:
            e = date(y, 12, 31)
        else:
            e = date(y, m + 1, 1) - timedelta(days=1)
        return s, e
    # custom or all
    s = start_date or (today - timedelta(days=30))
    e = end_date or today
    return s, e


def fetch_report_rows(
    db: Session,
    s_date: date,
    e_date: date,
    user_id: Optional[int],
):
    query = (
        db.query(Attendance)
        .join(User, Attendance.user_id == User.id)
        .join(InternProfile, User.id == InternProfile.user_id)
        .options(joinedload(Attendance.user).joinedload(User.profile))
        .filter(Attendance.date >= s_date, Attendance.date <= e_date)
    )
    if user_id:
        query = query.filter(Attendance.user_id == user_id)

    records = query.order_by(Attendance.date.desc(), InternProfile.full_name.asc()).all()
    return [
        {
            "full_name": r.user.profile.full_name,
            "nim_npm": r.user.profile.nim_npm,
            "university": r.user.profile.university,
            "date": r.date.isoformat(),
            "check_in_time": r.check_in_time.strftime("%H:%M:%S") if r.check_in_time else "-",
            "check_out_time": r.check_out_time.strftime("%H:%M:%S") if r.check_out_time else "-",
            "status": r.status,
            "notes": r.notes or "-",
        }
        for r in records
    ]


@router.get("/reports")
def preview_report(
    report_type: str = Query("monthly"),
    target_date: Optional[date] = Query(None),
    month: Optional[int] = Query(None, ge=1, le=12),
    year: Optional[int] = Query(None, ge=2020, le=2100),
    start_date: Optional[date] = Query(None),
    end_date: Optional[date] = Query(None),
    user_id: Optional[int] = Query(None),
    admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    s_date, e_date = resolve_report_range(
        report_type, target_date, month, year, start_date, end_date
    )
    rows = fetch_report_rows(db, s_date, e_date, user_id)
    summary = {"Hadir": 0, "Izin": 0, "Sakit": 0, "Alpha": 0}
    for r in rows:
        if r["status"] in summary:
            summary[r["status"]] += 1

    return {
        "start_date": s_date.isoformat(),
        "end_date": e_date.isoformat(),
        "total_records": len(rows),
        "summary": summary,
        "rows": rows,
    }


@router.get("/reports/export")
def export_report_excel(
    report_type: str = Query("monthly"),
    target_date: Optional[date] = Query(None),
    month: Optional[int] = Query(None, ge=1, le=12),
    year: Optional[int] = Query(None, ge=2020, le=2100),
    start_date: Optional[date] = Query(None),
    end_date: Optional[date] = Query(None),
    user_id: Optional[int] = Query(None),
    admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    s_date, e_date = resolve_report_range(
        report_type, target_date, month, year, start_date, end_date
    )
    rows = fetch_report_rows(db, s_date, e_date, user_id)

    wb = Workbook()
    ws = wb.active
    ws.title = "Rekap Absensi"

    # Header Title
    ws.merge_cells("A1:I1")
    ws["A1"] = "REKAPITULASI ABSENSI ANAK MAGANG - PT PLN (PERSERO) UP3 TANJUNG KARANG"
    ws["A1"].font = Font(name="Calibri", size=13, bold=True, color="FFFFFF")
    ws["A1"].fill = PatternFill(start_color="00549B", end_color="00549B", fill_type="solid")
    ws["A1"].alignment = Alignment(horizontal="center", vertical="center")
    ws.row_dimensions[1].height = 28

    ws.merge_cells("A2:I2")
    ws["A2"] = f"Periode: {s_date.strftime('%d/%m/%Y')} s/d {e_date.strftime('%d/%m/%Y')} | Dicetak: {now_wib().strftime('%d/%m/%Y %H:%M WIB')}"
    ws["A2"].font = Font(name="Calibri", size=10, italic=True, color="1E293B")
    ws["A2"].fill = PatternFill(start_color="FFD100", end_color="FFD100", fill_type="solid")
    ws["A2"].alignment = Alignment(horizontal="center", vertical="center")
    ws.row_dimensions[2].height = 20

    headers = [
        "No",
        "Nama Anak Magang",
        "NIM / NPM",
        "Asal Universitas",
        "Tanggal",
        "Jam Masuk",
        "Jam Pulang",
        "Status Kehadiran",
        "Keterangan",
    ]
    thin_side = Side(style="thin", color="CBD5E1")
    border = Border(left=thin_side, right=thin_side, top=thin_side, bottom=thin_side)

    header_row = 4
    for col_idx, h in enumerate(headers, start=1):
        cell = ws.cell(row=header_row, column=col_idx, value=h)
        cell.font = Font(name="Calibri", size=11, bold=True, color="FFFFFF")
        cell.fill = PatternFill(start_color="0A66C2", end_color="0A66C2", fill_type="solid")
        cell.alignment = Alignment(horizontal="center", vertical="center")
        cell.border = border
    ws.row_dimensions[header_row].height = 24

    for idx, r in enumerate(rows, start=1):
        row_num = header_row + idx
        vals = [
            idx,
            r["full_name"],
            r["nim_npm"],
            r["university"],
            r["date"],
            r["check_in_time"],
            r["check_out_time"],
            r["status"],
            r["notes"],
        ]
        for col_idx, val in enumerate(vals, start=1):
            cell = ws.cell(row=row_num, column=col_idx, value=val)
            cell.border = border
            cell.alignment = Alignment(
                horizontal="center" if col_idx in (1, 5, 6, 7, 8) else "left",
                vertical="center",
            )

    col_widths = [6, 26, 16, 30, 14, 14, 14, 18, 32]
    for i, w in enumerate(col_widths, start=1):
        col_letter = ws.cell(row=header_row, column=i).column_letter
        ws.column_dimensions[col_letter].width = w

    stream = io.BytesIO()
    wb.save(stream)
    stream.seek(0)

    filename = f"Rekap_Absensi_PLN_UP3TK_{s_date.isoformat()}_{e_date.isoformat()}.xlsx"
    return StreamingResponse(
        stream,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )
