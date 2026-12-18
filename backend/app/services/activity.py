from datetime import datetime
from typing import Optional
from sqlalchemy.orm import Session

from ..models import ActivityLog, now_wib


def log_activity(
    db: Session,
    actor_id: Optional[int],
    actor_name: str,
    action: str,
    description: str,
    target_type: Optional[str] = None,
    target_id: Optional[int] = None,
) -> None:
    entry = ActivityLog(
        actor_id=actor_id,
        actor_name=actor_name,
        action=action,
        target_type=target_type,
        target_id=target_id,
        description=description,
        created_at=now_wib(),
    )
    db.add(entry)
