"""Thread-safe in-memory repository for local development and tests."""

from copy import deepcopy
from datetime import datetime, timedelta, timezone
from threading import RLock
from typing import Any, Dict, List, Optional

from app.repositories.base import BaseRepository
from app.repositories.seed_data import (
    build_seed_notifications,
    build_seed_reports,
    build_seed_users,
)


class MemoryRepository(BaseRepository):
    """In-memory data store with optional demo data seeding."""

    def __init__(self, seed_demo: bool = True):
        self._lock = RLock()
        self._users: Dict[str, Dict[str, Any]] = {}
        self._reports: Dict[str, Dict[str, Any]] = {}
        self._assessments: List[Dict[str, Any]] = []
        self._notifications: Dict[str, Dict[str, Any]] = {}
        self._read_map: Dict[str, set] = {}

        if seed_demo:
            for user in build_seed_users():
                self._users[user["userId"]] = user
            for report in build_seed_reports():
                self._reports[report["reportId"]] = report
            for notif in build_seed_notifications():
                self._notifications[notif["notificationId"]] = notif

    def get_user_by_email(self, email: str) -> Optional[Dict[str, Any]]:
        target = email.strip().lower()
        with self._lock:
            for user in self._users.values():
                if user.get("email", "").lower() == target:
                    return deepcopy(user)
        return None

    def get_user_by_id(self, user_id: str) -> Optional[Dict[str, Any]]:
        with self._lock:
            user = self._users.get(user_id)
            return deepcopy(user) if user else None

    def create_user(self, user: Dict[str, Any]) -> Dict[str, Any]:
        with self._lock:
            self._users[user["userId"]] = deepcopy(user)
            return deepcopy(user)

    def update_user(self, user_id: str, updates: Dict[str, Any]) -> Optional[Dict[str, Any]]:
        with self._lock:
            if user_id not in self._users:
                return None
            self._users[user_id].update(deepcopy(updates))
            return deepcopy(self._users[user_id])

    def list_users(self) -> List[Dict[str, Any]]:
        with self._lock:
            return [deepcopy(u) for u in self._users.values()]

    def create_report(self, report: Dict[str, Any]) -> Dict[str, Any]:
        with self._lock:
            self._reports[report["reportId"]] = deepcopy(report)
            return deepcopy(report)

    def get_report(self, report_id: str) -> Optional[Dict[str, Any]]:
        with self._lock:
            rep = self._reports.get(report_id)
            return deepcopy(rep) if rep else None

    def list_reports(
        self,
        risk_level: Optional[str] = None,
        status: Optional[str] = None,
        max_age_hours: Optional[int] = None,
    ) -> List[Dict[str, Any]]:
        now = datetime.now(timezone.utc)
        cutoff = now - timedelta(hours=max_age_hours) if max_age_hours else None

        with self._lock:
            items = []
            for rep in self._reports.values():
                if risk_level and rep.get("riskLevel") != risk_level:
                    continue
                if status and rep.get("status") != status:
                    continue
                if cutoff:
                    created = datetime.fromisoformat(rep["createdAt"])
                    if created.tzinfo is None:
                        created = created.replace(tzinfo=timezone.utc)
                    if created < cutoff:
                        continue
                items.append(deepcopy(rep))

        items.sort(key=lambda r: r.get("createdAt", ""), reverse=True)
        return items

    def update_report(self, report_id: str, updates: Dict[str, Any]) -> Optional[Dict[str, Any]]:
        with self._lock:
            if report_id not in self._reports:
                return None
            self._reports[report_id].update(deepcopy(updates))
            return deepcopy(self._reports[report_id])

    def delete_report(self, report_id: str) -> bool:
        with self._lock:
            return self._reports.pop(report_id, None) is not None

    def save_assessment(self, assessment: Dict[str, Any]) -> Dict[str, Any]:
        with self._lock:
            self._assessments.insert(0, deepcopy(assessment))
            self._assessments = self._assessments[:200]
            return deepcopy(assessment)

    def list_assessments(self, limit: int = 50) -> List[Dict[str, Any]]:
        with self._lock:
            return [deepcopy(a) for a in self._assessments[:limit]]

    def create_notification(self, notification: Dict[str, Any]) -> Dict[str, Any]:
        with self._lock:
            self._notifications[notification["notificationId"]] = deepcopy(notification)
            return deepcopy(notification)

    def list_notifications(self, user_id: Optional[str] = None) -> List[Dict[str, Any]]:
        with self._lock:
            results = []
            read_set = self._read_map.get(user_id or "ALL", set())
            for notif in self._notifications.values():
                target = notif.get("userId", "ALL")
                if user_id and target not in {"ALL", user_id}:
                    continue
                copy_n = deepcopy(notif)
                if copy_n["notificationId"] in read_set:
                    copy_n["isRead"] = True
                results.append(copy_n)
        results.sort(key=lambda n: n.get("createdAt", ""), reverse=True)
        return results

    def mark_notification_read(
        self, notification_id: str, user_id: Optional[str] = None
    ) -> Optional[Dict[str, Any]]:
        with self._lock:
            notif = self._notifications.get(notification_id)
            if not notif:
                return None
            key = user_id or "ALL"
            self._read_map.setdefault(key, set()).add(notification_id)
            if notif.get("userId") == user_id or notif.get("userId") == "ALL":
                notif["isRead"] = True
            return deepcopy(notif)
