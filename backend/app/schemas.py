from datetime import date, datetime, time
from typing import Optional
from pydantic import BaseModel, EmailStr, Field


class LoginRequest(BaseModel):
    identifier: str = Field(..., min_length=1, description="Username or email")
    password: str = Field(..., min_length=1)


class UserSummary(BaseModel):
    id: int
    username: str
    email: str
    role: str
    account_status: str
    full_name: Optional[str] = None
    photo_url: Optional[str] = None

    class Config:
        from_attributes = True


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserSummary


class InternProfileCreate(BaseModel):
    username: str = Field(..., min_length=3, max_length=50)
    email: EmailStr
    password: str = Field(..., min_length=6)
    full_name: str = Field(..., min_length=2, max_length=120)
    nim_npm: str = Field(..., min_length=2, max_length=50)
    university: str = Field(..., min_length=2, max_length=150)
    faculty: str = Field(..., min_length=2, max_length=120)
    major: str = Field(..., min_length=2, max_length=120)
    phone: str = Field(..., min_length=6, max_length=30)
    address: str = Field(..., min_length=3)
    start_date: date
    end_date: date


class InternUpdate(BaseModel):
    username: Optional[str] = Field(None, min_length=3, max_length=50)
    email: Optional[EmailStr] = None
    password: Optional[str] = Field(None, min_length=6)
    account_status: Optional[str] = None
    full_name: Optional[str] = None
    nim_npm: Optional[str] = None
    university: Optional[str] = None
    faculty: Optional[str] = None
    major: Optional[str] = None
    phone: Optional[str] = None
    address: Optional[str] = None
    start_date: Optional[date] = None
    end_date: Optional[date] = None


class InternDetailOut(BaseModel):
    id: int
    username: str
    email: str
    role: str
    account_status: str
    rejection_reason: Optional[str] = None
    created_at: datetime
    full_name: str
    nim_npm: str
    university: str
    faculty: str
    major: str
    phone: str
    address: str
    start_date: date
    end_date: date
    photo_url: Optional[str] = None
    is_period_active: bool


class ApprovalAction(BaseModel):
    action: str = Field(..., pattern="^(approve|reject)$")
    rejection_reason: Optional[str] = None


class AttendanceSettingUpdate(BaseModel):
    check_in_start: time
    check_in_end: time
    check_out_start: time
    check_out_end: time


class AttendanceSettingOut(BaseModel):
    check_in_start: str
    check_in_end: str
    check_out_start: str
    check_out_end: str
    updated_at: datetime


class LeaveReviewAction(BaseModel):
    action: str = Field(..., pattern="^(approve|reject)$")
    admin_notes: Optional[str] = None


class ManualAttendanceUpdate(BaseModel):
    status: str = Field(..., pattern="^(Hadir|Izin|Sakit|Alpha)$")
    notes: Optional[str] = None
