"""Tests for MemoryRepository filtering, CRUD, and notifications."""

from datetime import datetime, timedelta, timezone

from app.repositories.memory_repo import MemoryRepository


def test_repository_seeded_reports_and_filters():
    repo = MemoryRepository(seed_demo=True)
    all_reports = repo.list_reports()
    assert len(all_reports) >= 8
    assert all(r["isDemoData"] is True for r in all_reports)

    critical = repo.list_reports(risk_level="CRITICAL")
    assert all(r["riskLevel"] == "CRITICAL" for r in critical)

    verified = repo.list_reports(status="verified")
    assert all(r["status"] == "verified" for r in verified)


def test_repository_age_filter_excludes_old_reports():
    repo = MemoryRepository(seed_demo=False)
    now = datetime.now(timezone.utc)
    repo.create_report(
        {
            "reportId": "rep_fresh",
            "userId": "u1",
            "locationName": "Fresh Point",
            "latitude": 38.0,
            "longitude": -121.0,
            "riskLevel": "HIGH",
            "status": "active",
            "createdAt": now.isoformat(),
        }
    )
    repo.create_report(
        {
            "reportId": "rep_old",
            "userId": "u1",
            "locationName": "Old Point",
            "latitude": 38.1,
            "longitude": -121.1,
            "riskLevel": "HIGH",
            "status": "active",
            "createdAt": (now - timedelta(hours=10)).isoformat(),
        }
    )

    recent = repo.list_reports(max_age_hours=2)
    assert [r["reportId"] for r in recent] == ["rep_fresh"]


def test_repository_notification_read_state():
    repo = MemoryRepository(seed_demo=True)
    notifs = repo.list_notifications(user_id="usr_demo_commuter")
    assert len(notifs) >= 1
    first_id = notifs[0]["notificationId"]
    repo.mark_notification_read(first_id, user_id="usr_demo_commuter")
    updated = repo.list_notifications(user_id="usr_demo_commuter")
    match = next(n for n in updated if n["notificationId"] == first_id)
    assert match["isRead"] is True
