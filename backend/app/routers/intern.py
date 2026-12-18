from datetime import date, datetime
from typing import Optional

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile, status
from sqlalchemy import extract
from sqlalchemy.orm import Session

from ..config import ATTACHMENT_DIR
from ..database import get_db
from ..models import Attendance, AttendanceSetting, LeaveRequest, User, now_wib
from ..security import get_current_active_intern
from ..services.activity import log_activity
from .auth import save_upload_file

router = APIRouter(prefix="/api/intern", tags=["Intern"])

ALLOWED_DOC_EXT = {".jpg", ".jpeg", ".png", ".pdf", ".webp"}


def get_or_create_settings(db: Session) -> AttendanceSetting:
    setting = db.query(AttendanceSetting).first()
    if not setting:
        setting = AttendanceSetting()
        db.add(setting)
        db.commit()
        db.refresh(setting)
    return setting


def compute_window_state(now: datetime, setting: AttendanceSetting, today_att: Optional[Attendance]) -> dict:
    current_t = now.time()

    if today_att and today_att.status in ("Izin", "Sakit"):
        return {
            "can_check_in": False,
            "check_in_message": f"Anda berstatus {today_att.status} hari ini.",
            "can_check_out": False,
            "check_out_message": f"Anda berstatus {today_att.status} hari ini.",
        }

    # Check-in state
    if today_att and today_att.check_in_time:
        can_ci = False
        ci_msg = f"Sudah absen masuk pukul {today_att.check_in_time.strftime('%H:%M')} WIB"
    elif current_t < setting.check_in_start:
        can_ci = False
        ci_msg = f"Absensi masuk belum dibuka (mulai {setting.check_in_start.strftime('%H:%M')} WIB)."
    elif current_t > setting.check_in_end:
        can_ci = False
        ci_msg = f"Batas waktu absensi masuk telah berakhir ({setting.check_in_end.strftime('%H:%M')} WIB)."
    else:
        can_ci = True
        ci_msg = f"Absensi masuk dibuka sampai {setting.check_in_end.strftime('%H:%M')} WIB."

    # Check-out state
    if today_att and today_att.check_out_time:
        can_co = False
        co_msg = f"Sudah absen pulang pukul {today_att.check_out_time.strftime('%H:%M')} WIB"
    elif not today_att or not today_att.check_in_time:
        can_co = False
        if current_t < setting.check_out_start:
            co_msg = f"Absensi pulang dibuka pukul {setting.check_out_start.strftime('%H:%M')}–{setting.check_out_end.strftime('%H:%M')} WIB."
        else:
            co_msg = "Anda belum melakukan absensi masuk hari ini."
    elif current_t < setting.check_out_start:
        can_co = False
        co_msg = f"Absensi pulang belum dibuka (mulai {setting.check_out_start.strftime('%H:%M')} WIB)."
    elif current_t > setting.check_out_end:
        can_co = False
        co_msg = f"Batas waktu absensi pulang telah berakhir ({setting.check_out_end.strftime('%H:%M')} WIB)."
    else:
        can_co = True
        co_msg = f"Absensi pulang dibuka sampai {setting.check_out_end.strftime('%H:%M')} WIB."

    return {
        "can_check_in": can_ci,
        "check_in_message": ci_msg,
        "can_check_out": can_co,
        "check_out_message": co_msg,
    }


@router.get("/dashboard")
def get_intern_dashboard(
    current_user: User = Depends(get_current_active_intern),
    db: Session = Depends(get_db),
):
    now = now_wib()
    today = now.date()
    setting = get_or_create_settings(db)
    profile = current_user.profile

    today_att = (
        db.query(Attendance)
        .filter(Attendance.user_id == current_user.id, Attendance.date == today)
        .first()
    )

    all_atts = (
        db.query(Attendance)
        .filter(Attendance.user_id == current_user.id)
        .order_by(Attendance.date.desc())
        .all()
    )

    summary = {"Hadir": 0, "Izin": 0, "Sakit": 0, "Alpha": 0}
    for a in all_atts:
        if a.status in summary:
            summary[a.status] += 1

    recent_history = [
        {
            "id": a.id,
            "date": a.date.isoformat(),
            "check_in_time": a.check_in_time.strftime("%H:%M:%S") if a.check_in_time else None,
            "check_out_time": a.check_out_time.strftime("%H:%M:%S") if a.check_out_time else None,
            "status": a.status,
            "notes": a.notes,
        }
        for a in all_atts[:7]
    ]

    window_state = compute_window_state(now, setting, today_att)

    return {
        "profile": {
            "full_name": profile.full_name,
            "nim_npm": profile.nim_npm,
            "university": profile.university,
            "faculty": profile.faculty,
            "major": profile.major,
            "phone": profile.phone,
            "email": current_user.email,
            "start_date": profile.start_date.isoformat(),
            "end_date": profile.end_date.isoformat(),
            "photo_url": profile.photo_url,
        },
        "server_time": {
            "iso": now.isoformat(),
            "date": today.isoformat(),
            "time": now.strftime("%H:%M:%S"),
        },
        "schedule": {
            "check_in_start": setting.check_in_start.strftime("%H:%M"),
            "check_in_end": setting.check_in_end.strftime("%H:%M"),
            "check_out_start": setting.check_out_start.strftime("%H:%M"),
            "check_out_end": setting.check_out_end.strftime("%H:%M"),
        },
        "today_attendance": {
            "status": today_att.status if today_att else "Belum Absen",
            "check_in_time": today_att.check_in_time.strftime("%H:%M:%S")
            if today_att and today_att.check_in_time
            else None,
            "check_out_time": today_att.check_out_time.strftime("%H:%M:%S")
            if today_att and today_att.check_out_time
            else None,
            "notes": today_att.notes if today_att else None,
        },
        "window_state": window_state,
        "summary": summary,
        "recent_history": recent_history,
    }


@router.post("/attendance/check-in")
def check_in(
    current_user: User = Depends(get_current_active_intern),
    db: Session = Depends(get_db),
):
    now = now_wib()
    today = now.date()
    current_t = now.time()
    setting = get_or_create_settings(db)

    existing = (
        db.query(Attendance)
        .filter(Attendance.user_id == current_user.id, Attendance.date == today)
        .first()
    )
    if existing:
        if existing.status in ("Izin", "Sakit"):
            raise HTTPException(
                status_code=400,
                detail=f"Anda tercatat {existing.status} pada hari ini.",
            )
        if existing.check_in_time:
            raise HTTPException(
                status_code=400,
                detail="Anda sudah melakukan absensi masuk hari ini.",
            )

    if current_t < setting.check_in_start:
        raise HTTPException(
            status_code=400,
            detail=f"Absensi masuk belum dibuka. Jadwal mulai pukul {setting.check_in_start.strftime('%H:%M')} WIB.",
        )
    if current_t > setting.check_in_end:
        raise HTTPException(
            status_code=400,
            detail=f"Batas waktu absensi masuk ({setting.check_in_end.strftime('%H:%M')} WIB) telah berakhir.",
        )

    att = Attendance(
        user_id=current_user.id,
        date=today,
        check_in_time=now,
        status="Hadir",
        created_at=now,
        updated_at=now,
    )
    db.add(att)
    log_activity(
        db,
        actor_id=current_user.id,
        actor_name=current_user.profile.full_name,
        action="CHECK_IN",
        target_type="attendance",
        description=f"{current_user.profile.full_name} melakukan absensi masuk pukul {now.strftime('%H:%M:%S')} WIB.",
    )
    db.commit()
    db.refresh(att)

    return {
        "message": f"Absensi masuk berhasil dicatat pada pukul {now.strftime('%H:%M:%S')} WIB.",
        "check_in_time": att.check_in_time.strftime("%H:%M:%S"),
    }


@router.post("/attendance/check-out")
def check_out(
    current_user: User = Depends(get_current_active_intern),
    db: Session = Depends(get_db),
):
    now = now_wib()
    today = now.date()
    current_t = now.time()
    setting = get_or_create_settings(db)

    att = (
        db.query(Attendance)
        .filter(Attendance.user_id == current_user.id, Attendance.date == today)
        .first()
    )
    if not att or not att.check_in_time:
        raise HTTPException(
            status_code=400,
            detail="Anda belum melakukan absensi masuk hari ini.",
        )
    if att.status in ("Izin", "Sakit"):
        raise HTTPException(
            status_code=400,
            detail=f"Anda tercatat {att.status} pada hari ini.",
        )
    if att.check_out_time:
        raise HTTPException(
            status_code=400,
            detail="Anda sudah melakukan absensi pulang hari ini.",
        )

    if current_t < setting.check_out_start:
        raise HTTPException(
            status_code=400,
            detail=f"Absensi pulang belum dibuka. Jadwal mulai pukul {setting.check_out_start.strftime('%H:%M')} WIB.",
        )
    if current_t > setting.check_out_end:
        raise HTTPException(
            status_code=400,
            detail=f"Batas waktu absensi pulang ({setting.check_out_end.strftime('%H:%M')} WIB) telah berakhir.",
        )

    att.check_out_time = now
    att.updated_at = now
    log_activity(
        db,
        actor_id=current_user.id,
        actor_name=current_user.profile.full_name,
        action="CHECK_OUT",
        target_type="attendance",
        target_id=att.id,
        description=f"{current_user.profile.full_name} melakukan absensi pulang pukul {now.strftime('%H:%M:%S')} WIB.",
    )
    db.commit()

    return {
        "message": f"Absensi pulang berhasil dicatat pada pukul {now.strftime('%H:%M:%S')} WIB.",
        "check_out_time": att.check_out_time.strftime("%H:%M:%S"),
    }


@router.get("/attendance/history")
def get_personal_history(
    month: Optional[int] = Query(None, ge=1, le=12),
    year: Optional[int] = Query(None, ge=2020, le=2100),
    current_user: User = Depends(get_current_active_intern),
    db: Session = Depends(get_db),
):
    query = db.query(Attendance).filter(Attendance.user_id == current_user.id)
    if month:
        query = query.filter(extract("month", Attendance.date) == month)
    if year:
        query = query.filter(extract("year", Attendance.date) == year)

    records = query.order_by(Attendance.date.desc()).all()
    return [
        {
            "id": r.id,
            "date": r.date.isoformat(),
            "check_in_time": r.check_in_time.strftime("%H:%M:%S") if r.check_in_time else None,
            "check_out_time": r.check_out_time.strftime("%H:%M:%S") if r.check_out_time else None,
            "status": r.status,
            "notes": r.notes,
        }
        for r in records
    ]


@router.post("/leave-requests", status_code=status.HTTP_201_CREATED)
def submit_leave_request(
    leave_type: str = Form(...),
    leave_date: date = Form(...),
    reason: str = Form(...),
    attachment: Optional[UploadFile] = File(None),
    current_user: User = Depends(get_current_active_intern),
    db: Session = Depends(get_db),
):
    if leave_type not in ("Izin", "Sakit"):
        raise HTTPException(status_code=400, detail="Jenis pengajuan harus 'Izin' atau 'Sakit'.")
    if not reason.strip():
        raise HTTPException(status_code=400, detail="Alasan atau keterangan wajib diisi.")

    profile = current_user.profile
    if leave_date < profile.start_date or leave_date > profile.end_date:
        raise HTTPException(
            status_code=400,
            detail="Tanggal pengajuan berada di luar periode magang Anda.",
        )

    existing_att = (
        db.query(Attendance)
        .filter(Attendance.user_id == current_user.id, Attendance.date == leave_date)
        .first()
    )
    if existing_att and existing_att.status == "Hadir":
        raise HTTPException(
            status_code=400,
            detail="Anda sudah tercatat Hadir pada tanggal tersebut.",
        )

    existing_req = (
        db.query(LeaveRequest)
        .filter(
            LeaveRequest.user_id == current_user.id,
            LeaveRequest.leave_date == leave_date,
            LeaveRequest.status.in_(["pending", "approved"]),
        )
        .first()
    )
    if existing_req:
        raise HTTPException(
            status_code=400,
            detail="Sudah ada pengajuan izin/sakit pada tanggal tersebut.",
        )

    attachment_url = None
    if attachment and attachment.filename:
        fname = save_upload_file(attachment, ATTACHMENT_DIR, ALLOWED_DOC_EXT)
        attachment_url = f"/uploads/attachments/{fname}"

    req = LeaveRequest(
        user_id=current_user.id,
        leave_type=leave_type,
        leave_date=leave_date,
        reason=reason.strip(),
        attachment_url=attachment_url,
        status="pending",
        created_at=now_wib(),
    )
    db.add(req)
    log_activity(
        db,
        actor_id=current_user.id,
        actor_name=profile.full_name,
        action="SUBMIT_LEAVE",
        target_type="leave_request",
        description=f"{profile.full_name} mengajukan {leave_type} untuk tanggal {leave_date.isoformat()}.",
    )
    db.commit()
    db.refresh(req)

    return {
        "message": "Pengajuan berhasil dikirim dan menunggu persetujuan admin.",
        "id": req.id,
    }


@router.get("/leave-requests")
def get_my_leave_requests(
    current_user: User = Depends(get_current_active_intern),
    db: Session = Depends(get_db),
):
    reqs = (
        db.query(LeaveRequest)
        .filter(LeaveRequest.user_id == current_user.id)
        .order_by(LeaveRequest.created_at.desc())
        .all()
    )
    return [
        {
            "id": r.id,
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
