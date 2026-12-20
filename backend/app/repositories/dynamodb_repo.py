"""Amazon DynamoDB repository adapter using Boto3, GSIs, and TTL."""

from datetime import datetime, timedelta, timezone
from decimal import Decimal
import time
from typing import Any, Dict, List, Optional

import boto3
from boto3.dynamodb.conditions import Key

from app.config.settings import Settings
from app.repositories.base import BaseRepository
from app.utils.logging_config import get_logger

logger = get_logger("fogsignal.repo.dynamodb")


def _to_dynamo(obj: Any) -> Any:
    """Recursively convert floats to Decimal for DynamoDB serialization."""
    if isinstance(obj, float):
        return Decimal(str(obj))
    if isinstance(obj, dict):
        return {k: _to_dynamo(v) for k, v in obj.items() if v is not None}
    if isinstance(obj, list):
        return [_to_dynamo(v) for v in obj]
    return obj


def _from_dynamo(obj: Any) -> Any:
    """Recursively convert Decimal back to int/float for JSON serialization."""
    if isinstance(obj, Decimal):
        return int(obj) if obj % 1 == 0 else float(obj)
    if isinstance(obj, dict):
        return {k: _from_dynamo(v) for k, v in obj.items()}
    if isinstance(obj, list):
        return [_from_dynamo(v) for v in obj]
    return obj


class DynamoDBRepository(BaseRepository):
    """Production AWS DynamoDB persistence layer using secondary indexes."""

    def __init__(self, settings: Settings):
        self.settings = settings
        self.dynamodb = boto3.resource("dynamodb", region_name=settings.aws_region)
        self.users_table = self.dynamodb.Table(settings.dynamodb_users_table)
        self.reports_table = self.dynamodb.Table(settings.dynamodb_reports_table)
        self.assessments_table = self.dynamodb.Table(settings.dynamodb_assessments_table)
        self.notifications_table = self.dynamodb.Table(settings.dynamodb_notifications_table)

    def get_user_by_email(self, email: str) -> Optional[Dict[str, Any]]:
        resp = self.users_table.query(
            IndexName="email-index",
            KeyConditionExpression=Key("email").eq(email.strip().lower()),
            Limit=1,
        )
        items = resp.get("Items", [])
        return _from_dynamo(items[0]) if items else None

    def get_user_by_id(self, user_id: str) -> Optional[Dict[str, Any]]:
        resp = self.users_table.get_item(Key={"userId": user_id})
        item = resp.get("Item")
        return _from_dynamo(item) if item else None

    def create_user(self, user: Dict[str, Any]) -> Dict[str, Any]:
        self.users_table.put_item(Item=_to_dynamo(user))
        return user

    def update_user(self, user_id: str, updates: Dict[str, Any]) -> Optional[Dict[str, Any]]:
        existing = self.get_user_by_id(user_id)
        if not existing:
            return None
        existing.update(updates)
        self.users_table.put_item(Item=_to_dynamo(existing))
        return existing

    def list_users(self) -> List[Dict[str, Any]]:
        resp = self.users_table.scan(Limit=200)
        return [_from_dynamo(item) for item in resp.get("Items", [])]

    def create_report(self, report: Dict[str, Any]) -> Dict[str, Any]:
        item = dict(report)
        item.setdefault("entityPartition", "REPORT")
        self.reports_table.put_item(Item=_to_dynamo(item))
        return report

    def get_report(self, report_id: str) -> Optional[Dict[str, Any]]:
        resp = self.reports_table.get_item(Key={"reportId": report_id})
        item = resp.get("Item")
        return _from_dynamo(item) if item else None

    def list_reports(
        self,
        risk_level: Optional[str] = None,
        status: Optional[str] = None,
        max_age_hours: Optional[int] = None,
    ) -> List[Dict[str, Any]]:
        """Query reports efficiently via status-createdAt-index or entityPartition-createdAt-index."""
        cutoff_iso: Optional[str] = None
        if max_age_hours:
            cutoff_iso = (
                datetime.now(timezone.utc) - timedelta(hours=max_age_hours)
            ).isoformat()

        if status:
            key_expr = Key("status").eq(status)
            if cutoff_iso:
                key_expr = key_expr & Key("createdAt").gte(cutoff_iso)
            resp = self.reports_table.query(
                IndexName="status-createdAt-index",
                KeyConditionExpression=key_expr,
                ScanIndexForward=False,
                Limit=250,
            )
        else:
            key_expr = Key("entityPartition").eq("REPORT")
            if cutoff_iso:
                key_expr = key_expr & Key("createdAt").gte(cutoff_iso)
            resp = self.reports_table.query(
                IndexName="entityPartition-createdAt-index",
                KeyConditionExpression=key_expr,
                ScanIndexForward=False,
                Limit=250,
            )

        items = [_from_dynamo(i) for i in resp.get("Items", [])]
        if risk_level:
            items = [i for i in items if i.get("riskLevel") == risk_level]
        return items

    def update_report(self, report_id: str, updates: Dict[str, Any]) -> Optional[Dict[str, Any]]:
        existing = self.get_report(report_id)
        if not existing:
            return None
        existing.update(updates)
        existing.setdefault("entityPartition", "REPORT")
        self.reports_table.put_item(Item=_to_dynamo(existing))
        return existing

    def delete_report(self, report_id: str) -> bool:
        existing = self.get_report(report_id)
        if not existing:
            return False
        self.reports_table.delete_item(Key={"reportId": report_id})
        return True

    def save_assessment(self, assessment: Dict[str, Any]) -> Dict[str, Any]:
        item = dict(assessment)
        item["entityPartition"] = "ASSESSMENT"
        # Expire transient risk assessment records after 30 days via DynamoDB TTL
        item["expiresAt"] = int(time.time()) + (30 * 86400)
        self.assessments_table.put_item(Item=_to_dynamo(item))
        return assessment

    def list_assessments(self, limit: int = 50) -> List[Dict[str, Any]]:
        resp = self.assessments_table.query(
            IndexName="entityPartition-timestamp-index",
            KeyConditionExpression=Key("entityPartition").eq("ASSESSMENT"),
            ScanIndexForward=False,
            Limit=limit,
        )
        return [_from_dynamo(i) for i in resp.get("Items", [])]

    def create_notification(self, notification: Dict[str, Any]) -> Dict[str, Any]:
        item = dict(notification)
        item["expiresAt"] = int(time.time()) + (14 * 86400)
        self.notifications_table.put_item(Item=_to_dynamo(item))
        return notification

    def list_notifications(self, user_id: Optional[str] = None) -> List[Dict[str, Any]]:
        items: List[Dict[str, Any]] = []
        for target in (["ALL", user_id] if user_id and user_id != "ALL" else ["ALL"]):
            resp = self.notifications_table.query(
                IndexName="userId-createdAt-index",
                KeyConditionExpression=Key("userId").eq(target),
                ScanIndexForward=False,
                Limit=50,
            )
            items.extend(_from_dynamo(i) for i in resp.get("Items", []))
        items.sort(key=lambda n: n.get("createdAt", ""), reverse=True)
        return items

    def mark_notification_read(
        self, notification_id: str, user_id: Optional[str] = None
    ) -> Optional[Dict[str, Any]]:
        resp = self.notifications_table.get_item(
            Key={"notificationId": notification_id}
        )
        item = resp.get("Item")
        if not item:
            return None
        updated = _from_dynamo(item)
        updated["isRead"] = True
        self.notifications_table.put_item(Item=_to_dynamo(updated))
        return updated
