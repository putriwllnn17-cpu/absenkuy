from datetime import date, datetime, time, timedelta
from sqlalchemy.orm import Session

from .models import (
    ActivityLog,
    Attendance,
    AttendanceSetting,
    InternProfile,
    LeaveRequest,
    User,
    now_wib,
)
from .security import hash_password


def seed_database(db: Session) -> None:
    # 1. Default attendance settings
    setting = db.query(AttendanceSetting).first()
    if not setting:
        setting = AttendanceSetting(
            check_in_start=time(7, 0),
            check_in_end=time(8, 0),
            check_out_start=time(16, 0),
            check_out_end=time(16, 30),
            updated_at=now_wib(),
        )
        db.add(setting)
        db.commit()

    # 2. Default Admin user
    admin = db.query(User).filter(User.role == "admin").first()
    if not admin:
        admin = User(
            username="admin",
            email="admin@pln-up3tk.co.id",
            password_hash=hash_password("admin123"),
            role="admin",
            account_status="active",
            created_at=now_wib(),
            updated_at=now_wib(),
        )
        db.add(admin)
        db.commit()
        db.refresh(admin)

    # 3. Sample interns if none exist
    if db.query(User).filter(User.role == "intern").count() == 0:
        today = now_wib().date()
        start_active = today - timedelta(days=45)
        end_active = today + timedelta(days=75)

        sample_interns = [
            {
                "username": "ahmad.fauzi",
                "email": "ahmad.fauzi@unila.ac.id",
                "status": "active",
                "full_name": "Ahmad Fauzi",
                "nim_npm": "2215061012",
                "university": "Universitas Lampung",
                "faculty": "Fakultas Teknik",
                "major": "Teknik Informatika",
                "phone": "081272001122",
                "address": "Jl. Prof. Dr. Ir. Sumantri Brojonegoro No. 1, Bandar Lampung",
                "start_date": start_active,
                "end_date": end_active,
            },
            {
                "username": "siti.rahma",
                "email": "siti.rahma@itera.ac.id",
                "status": "active",
                "full_name": "Siti Rahmawati",
                "nim_npm": "121140045",
                "university": "Institut Teknologi Sumatera",
                "faculty": "Fakultas Teknologi Industri",
                "major": "Teknik Elektro",
                "phone": "081369002233",
                "address": "Jl. Terusan Ryacudu, Way Huwi, Lampung Selatan",
                "start_date": start_active,
                "end_date": end_active,
            },
            {
                "username": "budi.santoso",
                "email": "budi.santoso@teknokrat.ac.id",
                "status": "active",
                "full_name": "Budi Santoso",
                "nim_npm": "21312088",
                "university": "Universitas Teknokrat Indonesia",
                "faculty": "Fakultas Teknik dan Ilmu Komputer",
                "major": "Sistem Informasi",
                "phone": "085268003344",
                "address": "Jl. ZA. Pagar Alam No. 9-11, Kedaton, Bandar Lampung",
                "start_date": start_active,
                "end_date": end_active,
            },
            {
                "username": "dewi.lestari",
                "email": "dewi.lestari@polinela.ac.id",
                "status": "pending",
                "full_name": "Dewi Lestari",
                "nim_npm": "22753019",
                "university": "Politeknik Negeri Lampung",
                "faculty": "Ekonomi dan Bisnis",
                "major": "Manajemen Informatika",
                "phone": "082177004455",
                "address": "Jl. Soekarno Hatta No. 10, Rajabasa, Bandar Lampung",
                "start_date": today,
                "end_date": today + timedelta(days=90),
            },
        ]

        created_interns = []
        for item in sample_interns:
            u = User(
                username=item["username"],
                email=item["email"],
                password_hash=hash_password("magang123"),
                role="intern",
                account_status=item["status"],
                created_at=now_wib(),
                updated_at=now_wib(),
            )
            db.add(u)
            db.flush()
            p = InternProfile(
                user_id=u.id,
                full_name=item["full_name"],
                nim_npm=item["nim_npm"],
                university=item["university"],
                faculty=item["faculty"],
                major=item["major"],
                phone=item["phone"],
                address=item["address"],
                start_date=item["start_date"],
                end_date=item["end_date"],
            )
            db.add(p)
            created_interns.append((u, p))

        db.flush()

        # Seed 5 days of historical attendance for active interns
        for days_ago in range(1, 6):
            d = today - timedelta(days=days_ago)
            if d.weekday() >= 5:
                continue
            for idx, (u, _p) in enumerate(created_interns[:3]):
                status_val = "Hadir"
                ci = datetime.combine(d, time(7, 15 + idx * 10))
                co = datetime.combine(d, time(16, 5 + idx * 5))
                notes_val = None
                if days_ago == 2 and idx == 2:
                    status_val = "Sakit"
                    ci = None
                    co = None
                    notes_val = "Demam dan istirahat di rumah"
                att = Attendance(
                    user_id=u.id,
                    date=d,
                    check_in_time=ci,
                    check_out_time=co,
                    status=status_val,
                    notes=notes_val,
                )
                db.add(att)

        # Seed today's sample attendance for 2 interns so dashboard shows live stats
        att_today_1 = Attendance(
            user_id=created_interns[0][0].id,
            date=today,
            check_in_time=datetime.combine(today, time(7, 22)),
            status="Hadir",
        )
        att_today_2 = Attendance(
            user_id=created_interns[1][0].id,
            date=today,
            status="Izin",
            notes="Keperluan bimbingan skripsi di kampus",
        )
        db.add_all([att_today_1, att_today_2])

        # Seed leave request
        lr = LeaveRequest(
            user_id=created_interns[1][0].id,
            leave_type="Izin",
            leave_date=today,
            reason="Keperluan bimbingan skripsi di kampus",
            status="approved",
            admin_notes="Disetujui, harap melapor kembali besok.",
            reviewed_by=admin.id,
            reviewed_at=now_wib(),
        )
        lr_pending = LeaveRequest(
            user_id=created_interns[2][0].id,
            leave_type="Sakit",
            leave_date=today,
            reason="Flu dan batuk, sedang beristirahat.",
            status="pending",
        )
        db.add_all([lr, lr_pending])

        db.add(
            ActivityLog(
                actor_id=admin.id,
                actor_name="Admin PLN UP3",
                action="SYSTEM_INIT",
                target_type="system",
                description="Inisialisasi sistem absensi anak magang PLN UP3 Tanjung Karang.",
                created_at=now_wib(),
            )
        )
        db.commit()
