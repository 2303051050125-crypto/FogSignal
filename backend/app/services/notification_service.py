"""Notification & Amazon SNS alert service with duplicate alert throttling."""

from datetime import datetime, timedelta, timezone
from typing import Any, Dict, Optional
import uuid

from app.config.settings import Settings
from app.models.schemas import RiskLevel
from app.repositories.base import BaseRepository
from app.utils.logging_config import get_logger

logger = get_logger("fogsignal.services.notifications")


def dispatch_alert(
    repo: BaseRepository,
    settings: Settings,
    title: str,
    message: str,
    alert_type: str,
    risk_level: RiskLevel,
    location_name: Optional[str] = None,
    related_report_id: Optional[str] = None,
    target_user_id: str = "ALL",
    dedupe_minutes: int = 10,
) -> Optional[Dict[str, Any]]:
    """Create an in-app notification (avoiding excessive duplicate alerts) and optionally publish to SNS."""
    # Prevent alert spam for the same location & type within dedupe_minutes
    if location_name and dedupe_minutes > 0:
        cutoff = datetime.now(timezone.utc) - timedelta(minutes=dedupe_minutes)
        existing = repo.list_notifications(user_id=target_user_id)
        for item in existing[:20]:
            if (
                item.get("locationName") == location_name
                and item.get("type") == alert_type
                and datetime.fromisoformat(item["createdAt"]) >= cutoff
            ):
                return None

    sns_dispatched = False
    if settings.use_aws and settings.sns_topic_arn and risk_level in {RiskLevel.HIGH, RiskLevel.CRITICAL}:
        try:
            import boto3

            sns = boto3.client("sns", region_name=settings.aws_region)
            sns.publish(
                TopicArn=settings.sns_topic_arn,
                Subject=f"[FogSignal {risk_level.value}] {title}"[:100],
                Message=f"{message}\nLocation: {location_name or 'Regional'}\nTime: {datetime.now(timezone.utc).isoformat()}",
                MessageAttributes={
                    "riskLevel": {"DataType": "String", "StringValue": risk_level.value},
                    "alertType": {"DataType": "String", "StringValue": alert_type},
                },
            )
            sns_dispatched = True
        except Exception as exc:
            logger.warning(
                "SNS publish failed; notification retained in-app",
                extra={"extra_data": {"error": str(exc)}},
            )

    record = {
        "notificationId": f"notif_{uuid.uuid4().hex[:12]}",
        "userId": target_user_id,
        "title": title,
        "message": message,
        "type": alert_type,
        "riskLevel": risk_level.value,
        "locationName": location_name,
        "relatedReportId": related_report_id,
        "isRead": False,
        "snsDispatched": sns_dispatched,
        "isDemoData": settings.is_demo_mode,
        "createdAt": datetime.now(timezone.utc).isoformat(),
    }
    return repo.create_notification(record)
