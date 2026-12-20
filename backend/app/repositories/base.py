"""Repository interfaces for Users, Fog Reports, Risk Assessments, and Notifications."""

from abc import ABC, abstractmethod
from typing import Any, Dict, List, Optional


class BaseRepository(ABC):
    @abstractmethod
    def get_user_by_email(self, email: str) -> Optional[Dict[str, Any]]:
        raise NotImplementedError

    @abstractmethod
    def get_user_by_id(self, user_id: str) -> Optional[Dict[str, Any]]:
        raise NotImplementedError

    @abstractmethod
    def create_user(self, user: Dict[str, Any]) -> Dict[str, Any]:
        raise NotImplementedError

    @abstractmethod
    def update_user(self, user_id: str, updates: Dict[str, Any]) -> Optional[Dict[str, Any]]:
        raise NotImplementedError

    @abstractmethod
    def list_users(self) -> List[Dict[str, Any]]:
        raise NotImplementedError

    @abstractmethod
    def create_report(self, report: Dict[str, Any]) -> Dict[str, Any]:
        raise NotImplementedError

    @abstractmethod
    def get_report(self, report_id: str) -> Optional[Dict[str, Any]]:
        raise NotImplementedError

    @abstractmethod
    def list_reports(
        self,
        risk_level: Optional[str] = None,
        status: Optional[str] = None,
        max_age_hours: Optional[int] = None,
    ) -> List[Dict[str, Any]]:
        raise NotImplementedError

    @abstractmethod
    def update_report(self, report_id: str, updates: Dict[str, Any]) -> Optional[Dict[str, Any]]:
        raise NotImplementedError

    @abstractmethod
    def delete_report(self, report_id: str) -> bool:
        raise NotImplementedError

    @abstractmethod
    def save_assessment(self, assessment: Dict[str, Any]) -> Dict[str, Any]:
        raise NotImplementedError

    @abstractmethod
    def list_assessments(self, limit: int = 50) -> List[Dict[str, Any]]:
        raise NotImplementedError

    @abstractmethod
    def create_notification(self, notification: Dict[str, Any]) -> Dict[str, Any]:
        raise NotImplementedError

    @abstractmethod
    def list_notifications(self, user_id: Optional[str] = None) -> List[Dict[str, Any]]:
        raise NotImplementedError

    @abstractmethod
    def mark_notification_read(self, notification_id: str, user_id: Optional[str] = None) -> Optional[Dict[str, Any]]:
        raise NotImplementedError
