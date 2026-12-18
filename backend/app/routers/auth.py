import uuid
from datetime import date
from pathlib import Path
from typing import Optional

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from sqlalchemy import or_
from sqlalchemy.orm import Session

from ..config import PHOTO_DIR
from ..database import get_db
from ..models import InternProfile, User, now_wib
from ..schemas import LoginRequest, TokenResponse, UserSummary
from ..security import (
    create_access_token,
    get_current_user,
    hash_password,
    validate_intern_access,
    verify_password,
)
from ..services.activity import log_activity

router = APIRouter(prefix="/api/auth", tags=["Authentication"])

ALLOWED_IMAGE_EXT = {".jpg", ".jpeg", ".png", ".webp"}


def save_upload_file(upload: UploadFile, target_dir: Path, allowed_ext: set[str]) -> str:
    ext = Path(upload.filename or "").suffix.lower()
    if ext not in allowed_ext:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Format file tidak didukung. Gunakan: {', '.join(sorted(allowed_ext))}",
        )
    filename = f"{uuid.uuid4().hex}{ext}"
    dest = target_dir / filename
    content = upload.file.read()
    if len(content) > 5 * 1024 * 1024:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Ukuran file maksimal 5 MB.",
        )
    dest.write_bytes(content)
    return filename


@router.post("/login", response_model=TokenResponse)
def login(payload: LoginRequest, db: Session = Depends(get_db)):
    identifier = payload.identifier.strip()
    user = (
        db.query(User)
        .filter(or_(User.username == identifier, User.email == identifier))
        .first()
    )
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Username/email atau password salah.",
        )

    if user.role == "intern":
        validate_intern_access(user)
    elif user.account_status != "active":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Akun admin tidak aktif.",
        )

    token = create_access_token({"sub": str(user.id), "role": user.role})
    full_name = user.profile.full_name if user.profile else "Admin PLN UP3"
    photo_url = user.profile.photo_url if user.profile else None

    log_activity(
        db,
        actor_id=user.id,
        actor_name=full_name,
        action="LOGIN",
        target_type="user",
        target_id=user.id,
        description=f"{full_name} ({user.role}) berhasil login.",
    )
    db.commit()

    return TokenResponse(
        access_token=token,
        user=UserSummary(
            id=user.id,
            username=user.username,
            email=user.email,
            role=user.role,
            account_status=user.account_status,
            full_name=full_name,
            photo_url=photo_url,
        ),
    )


@router.post("/register", status_code=status.HTTP_201_CREATED)
def register_intern(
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
    photo: Optional[UploadFile] = File(None),
    db: Session = Depends(get_db),
):
    username = username.strip()
    email = email.strip().lower()

    if len(username) < 3:
        raise HTTPException(status_code=400, detail="Username minimal 3 karakter.")
    if len(password) < 6:
        raise HTTPException(status_code=400, detail="Password minimal 6 karakter.")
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
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Username atau email sudah terdaftar.",
        )

    photo_url = None
    if photo and photo.filename:
        fname = save_upload_file(photo, PHOTO_DIR, ALLOWED_IMAGE_EXT)
        photo_url = f"/uploads/photos/{fname}"

    user = User(
        username=username,
        email=email,
        password_hash=hash_password(password),
        role="intern",
        account_status="pending",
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
        actor_id=user.id,
        actor_name=profile.full_name,
        action="REGISTER_INTERN",
        target_type="user",
        target_id=user.id,
        description=f"Pengajuan pendaftaran akun baru oleh {profile.full_name} ({profile.university}).",
    )
    db.commit()

    return {
        "message": "Pendaftaran berhasil dikirim dan sedang menunggu persetujuan admin.",
        "status": "pending",
    }


@router.get("/me", response_model=UserSummary)
def get_me(current_user: User = Depends(get_current_user)):
    if current_user.role == "intern":
        validate_intern_access(current_user)
    full_name = current_user.profile.full_name if current_user.profile else "Admin PLN UP3"
    photo_url = current_user.profile.photo_url if current_user.profile else None
    return UserSummary(
        id=current_user.id,
        username=current_user.username,
        email=current_user.email,
        role=current_user.role,
        account_status=current_user.account_status,
        full_name=full_name,
        photo_url=photo_url,
    )


@router.get("/server-time")
def get_server_time():
    now = now_wib()
    return {
        "iso": now.isoformat(),
        "date": now.date().isoformat(),
        "time": now.strftime("%H:%M:%S"),
        "timezone": "Asia/Jakarta (WIB)",
    }
