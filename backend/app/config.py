import os
from pathlib import Path
from zoneinfo import ZoneInfo

BASE_DIR = Path(__file__).resolve().parent.parent
UPLOAD_DIR = BASE_DIR / "uploads"
PHOTO_DIR = UPLOAD_DIR / "photos"
ATTACHMENT_DIR = UPLOAD_DIR / "attachments"

for d in (UPLOAD_DIR, PHOTO_DIR, ATTACHMENT_DIR):
    d.mkdir(parents=True, exist_ok=True)

DATABASE_URL = os.getenv(
    "DATABASE_URL",
    f"sqlite:///{(BASE_DIR / 'absensi_pln.db').as_posix()}",
)

SECRET_KEY = os.getenv("SECRET_KEY", "pln-up3-tanjung-karang-absensi-secret-key-2026")
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = int(os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", "720"))

WIB_TZ = ZoneInfo("Asia/Jakarta")
