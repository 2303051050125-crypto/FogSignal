"""Smart alert & notification center endpoints."""

from typing import Any, Dict, Optional

from fastapi import APIRouter, Depends, HTTPException, status

from app.auth.security import get_current_user, get_optional_user
from app.config.settings import Settings, get_settings
from app.repositories.factory import get_repository

router = APIRouter(prefix="/notifications", tags=["Notifications"])


@router.get("")
def list_notifications(
    current_user: Optional[Dict[str, Any]] = Depends(get_optional_user),
    settings: Settings = Depends(get_settings),
) -> Dict[str, Any]:
    repo = get_repository(settings)
    user_id = current_user["userId"] if current_user else "ALL"
    items = repo.list_notifications(user_id=user_id)
    unread_count = sum(1 for n in items if not n.get("isRead", False))
    return {
        "items": items,
        "total": len(items),
        "unreadCount": unread_count,
        "snsConfigured": bool(settings.use_aws and settings.sns_topic_arn),
        "demoMode": settings.is_demo_mode,
    }


@router.put("/{notification_id}/read")
def mark_read(
    notification_id: str,
    current_user: Dict[str, Any] = Depends(get_current_user),
    settings: Settings = Depends(get_settings),
) -> Dict[str, Any]:
    repo = get_repository(settings)
    updated = repo.mark_notification_read(
        notification_id=notification_id, user_id=current_user["userId"]
    )
    if not updated:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Notification not found."
        )
    return updated


@router.put("/read-all")
def mark_all_read(
    current_user: Dict[str, Any] = Depends(get_current_user),
    settings: Settings = Depends(get_settings),
) -> Dict[str, Any]:
    repo = get_repository(settings)
    items = repo.list_notifications(user_id=current_user["userId"])
    for item in items:
        repo.mark_notification_read(
            notification_id=item["notificationId"], user_id=current_user["userId"]
        )
    return {"markedRead": len(items)}
