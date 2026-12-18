from datetime import datetime, time
from sqlalchemy import (
    Column,
    Date,
    DateTime,
    ForeignKey,
    Integer,
    String,
    Text,
    Time,
    UniqueConstraint,
)
from sqlalchemy.orm import relationship

from .config import WIB_TZ
from .database import Base


def now_wib() -> datetime:
    """Return current naive datetime in Asia/Jakarta (WIB) for consistent DB storage."""
    return datetime.now(WIB_TZ).replace(tzinfo=None)


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    username = Column(String(50), unique=True, index=True, nullable=False)
    email = Column(String(120), unique=True, index=True, nullable=False)
    password_hash = Column(String(255), nullable=False)
    role = Column(String(20), nullable=False, default="intern")  # admin | intern
    account_status = Column(
        String(20), nullable=False, default="pending"
    )  # pending | active | rejected | inactive
    rejection_reason = Column(Text, nullable=True)
    created_at = Column(DateTime, default=now_wib, nullable=False)
    updated_at = Column(DateTime, default=now_wib, onupdate=now_wib, nullable=False)

    profile = relationship(
        "InternProfile",
        back_populates="user",
        uselist=False,
        cascade="all, delete-orphan",
    )
    attendances = relationship(
        "Attendance",
        back_populates="user",
        cascade="all, delete-orphan",
    )
    leave_requests = relationship(
        "LeaveRequest",
        back_populates="user",
        foreign_keys="LeaveRequest.user_id",
        cascade="all, delete-orphan",
    )


class InternProfile(Base):
    __tablename__ = "intern_profiles"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(
        Integer, ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False
    )
    full_name = Column(String(120), nullable=False, index=True)
    nim_npm = Column(String(50), nullable=False, index=True)
    university = Column(String(150), nullable=False, index=True)
    faculty = Column(String(120), nullable=False)
    major = Column(String(120), nullable=False, index=True)
    phone = Column(String(30), nullable=False)
    address = Column(Text, nullable=False)
    start_date = Column(Date, nullable=False)
    end_date = Column(Date, nullable=False)
    photo_url = Column(String(255), nullable=True)
    created_at = Column(DateTime, default=now_wib, nullable=False)
    updated_at = Column(DateTime, default=now_wib, onupdate=now_wib, nullable=False)

    user = relationship("User", back_populates="profile")


class Attendance(Base):
    __tablename__ = "attendance"
    __table_args__ = (
        UniqueConstraint("user_id", "date", name="uq_attendance_user_date"),
    )

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(
        Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    date = Column(Date, nullable=False, index=True)
    check_in_time = Column(DateTime, nullable=True)
    check_out_time = Column(DateTime, nullable=True)
    status = Column(
        String(20), nullable=False, default="Hadir"
    )  # Hadir | Izin | Sakit | Alpha
    notes = Column(Text, nullable=True)
    created_at = Column(DateTime, default=now_wib, nullable=False)
    updated_at = Column(DateTime, default=now_wib, onupdate=now_wib, nullable=False)

    user = relationship("User", back_populates="attendances")


class LeaveRequest(Base):
    __tablename__ = "leave_requests"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(
        Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    leave_type = Column(String(20), nullable=False)  # Izin | Sakit
    leave_date = Column(Date, nullable=False, index=True)
    reason = Column(Text, nullable=False)
    attachment_url = Column(String(255), nullable=True)
    status = Column(
        String(20), nullable=False, default="pending"
    )  # pending | approved | rejected
    admin_notes = Column(Text, nullable=True)
    reviewed_by = Column(Integer, ForeignKey("users.id"), nullable=True)
    reviewed_at = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=now_wib, nullable=False)

    user = relationship("User", back_populates="leave_requests", foreign_keys=[user_id])
    reviewer = relationship("User", foreign_keys=[reviewed_by])


class AttendanceSetting(Base):
    __tablename__ = "attendance_settings"

    id = Column(Integer, primary_key=True, index=True)
    check_in_start = Column(Time, nullable=False, default=time(7, 0))
    check_in_end = Column(Time, nullable=False, default=time(8, 0))
    check_out_start = Column(Time, nullable=False, default=time(16, 0))
    check_out_end = Column(Time, nullable=False, default=time(16, 30))
    updated_at = Column(DateTime, default=now_wib, onupdate=now_wib, nullable=False)
    updated_by = Column(Integer, ForeignKey("users.id"), nullable=True)


class ActivityLog(Base):
    __tablename__ = "activity_logs"

    id = Column(Integer, primary_key=True, index=True)
    actor_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    actor_name = Column(String(120), nullable=False)
    action = Column(String(100), nullable=False)
    target_type = Column(String(50), nullable=True)
    target_id = Column(Integer, nullable=True)
    description = Column(Text, nullable=False)
    created_at = Column(DateTime, default=now_wib, nullable=False)
