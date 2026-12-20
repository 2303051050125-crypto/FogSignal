"""Role-protected administrator moderation, verification, and user management endpoints."""

from datetime import datetime, timezone
from typing import Any, Dict, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status

from app.ai.providers import get_risk_provider
from app.auth.security import require_admin
from app.config.settings import Settings, get_settings
from app.models.schemas import (
    AdminAnnouncementRequest,
    DataSourceType,
    ReportStatus,
    RiskAnalysisInput,
    RiskLevel,
    UserRole,
)
from app.repositories.factory import get_repository
from app.services.notification_service import dispatch_alert
from app.services.report_service import compute_hotspots

router = APIRouter(prefix="/admin", tags=["Admin"])


@router.get("/overview")
def admin_overview(
    admin_user: Dict[str, Any] = Depends(require_admin),
    settings: Settings = Depends(get_settings),
) -> Dict[str, Any]:
    repo = get_repository(settings)
    users = repo.list_users()
    reports = repo.list_reports()
    hotspots = compute_hotspots(reports)

    high_risk = [
        r for r in reports if r.get("riskLevel") in {RiskLevel.HIGH.value, RiskLevel.CRITICAL.value}
    ]
    suspicious = [
        r
        for r in reports
        if r.get("status") == ReportStatus.FLAGGED.value
        or r.get("reliabilityScore", 1.0) < 0.55
    ]
    verified = [r for r in reports if r.get("status") == ReportStatus.VERIFIED.value]

    return {
        "totalUsers": len(users),
        "totalReports": len(reports),
        "highRiskReports": len(high_risk),
        "suspiciousReports": len(suspicious),
        "verifiedReports": len(verified),
        "hotspots": hotspots[:10],
        "demoMode": settings.is_demo_mode,
    }


@router.get("/reports")
def admin_list_reports(
    status_filter: Optional[str] = Query(default=None, alias="status"),
    admin_user: Dict[str, Any] = Depends(require_admin),
    settings: Settings = Depends(get_settings),
) -> Dict[str, Any]:
    repo = get_repository(settings)
    items = repo.list_reports(status=status_filter)
    return {"items": items, "total": len(items), "demoMode": settings.is_demo_mode}


@router.put("/reports/{report_id}/verify")
def admin_verify_report(
    report_id: str,
    admin_user: Dict[str, Any] = Depends(require_admin),
    settings: Settings = Depends(get_settings),
) -> Dict[str, Any]:
    repo = get_repository(settings)
    existing = repo.get_report(report_id)
    if not existing:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Fog report not found."
        )
    created_dt = datetime.fromisoformat(existing["createdAt"])
    if created_dt.tzinfo is None:
        created_dt = created_dt.replace(tzinfo=timezone.utc)
    age_minutes = max(0.0, (datetime.now(timezone.utc) - created_dt).total_seconds() / 60.0)
    provider = get_risk_provider(settings)
    recomputed = provider.analyze(
        RiskAnalysisInput(
            visibilityRange=existing["visibilityRange"],
            fogIntensity=existing["fogIntensity"],
            roadCondition=existing["roadCondition"],
            recentReportsCount=existing.get("supportingReportsCount", 1),
            reportAgeMinutes=age_minutes,
            latitude=existing["latitude"],
            longitude=existing["longitude"],
            locationName=existing["locationName"],
        ),
        is_verified=True,
    )
    updated = repo.update_report(
        report_id,
        {
            "status": ReportStatus.VERIFIED.value,
            "verifiedBy": admin_user["userId"],
            "dataSource": DataSourceType.VERIFIED_MODERATOR.value,
            "riskScore": recomputed.riskScore,
            "riskLevel": recomputed.riskLevel.value,
            "confidenceScore": recomputed.confidenceScore,
            "confidence": recomputed.confidence.value,
            "reliabilityScore": recomputed.reliabilityScore,
            "reasons": recomputed.reasons,
            "recommendations": recomputed.recommendations,
            "updatedAt": datetime.now(timezone.utc).isoformat(),
        },
    )
    dispatch_alert(
        repo=repo,
        settings=settings,
        title=f"Report Verified: {existing['locationName']}",
        message="A moderator verified this fog hazard report, increasing assessment confidence.",
        alert_type="report_status_updated",
        risk_level=RiskLevel(existing["riskLevel"]),
        location_name=existing["locationName"],
        related_report_id=report_id,
        dedupe_minutes=0,
    )
    return updated  # type: ignore[return-value]


@router.put("/reports/{report_id}/flag")
def admin_flag_report(
    report_id: str,
    admin_user: Dict[str, Any] = Depends(require_admin),
    settings: Settings = Depends(get_settings),
) -> Dict[str, Any]:
    repo = get_repository(settings)
    existing = repo.get_report(report_id)
    if not existing:
        raise HTTPException(status_code=404, detail="Fog report not found.")
    updated = repo.update_report(
        report_id,
        {
            "status": ReportStatus.FLAGGED.value,
            "updatedAt": datetime.now(timezone.utc).isoformat(),
        },
    )
    return updated  # type: ignore[return-value]


@router.delete("/reports/{report_id}", status_code=status.HTTP_204_NO_CONTENT)
def admin_delete_report(
    report_id: str,
    admin_user: Dict[str, Any] = Depends(require_admin),
    settings: Settings = Depends(get_settings),
) -> None:
    repo = get_repository(settings)
    if not repo.delete_report(report_id):
        raise HTTPException(status_code=404, detail="Fog report not found.")


@router.get("/users")
def admin_list_users(
    admin_user: Dict[str, Any] = Depends(require_admin),
    settings: Settings = Depends(get_settings),
) -> Dict[str, Any]:
    repo = get_repository(settings)
    users = repo.list_users()
    sanitized = [
        {k: v for k, v in u.items() if k != "passwordHash"} for u in users
    ]
    return {"items": sanitized, "total": len(sanitized)}


@router.put("/users/{user_id}/role")
def admin_update_user_role(
    user_id: str,
    role: UserRole = Query(...),
    admin_user: Dict[str, Any] = Depends(require_admin),
    settings: Settings = Depends(get_settings),
) -> Dict[str, Any]:
    repo = get_repository(settings)
    updated = repo.update_user(user_id, {"role": role.value})
    if not updated:
        raise HTTPException(status_code=404, detail="User not found.")
    return {k: v for k, v in updated.items() if k != "passwordHash"}


@router.post("/announcements", status_code=status.HTTP_201_CREATED)
def admin_broadcast_announcement(
    payload: AdminAnnouncementRequest,
    admin_user: Dict[str, Any] = Depends(require_admin),
    settings: Settings = Depends(get_settings),
) -> Dict[str, Any]:
    repo = get_repository(settings)
    created = dispatch_alert(
        repo=repo,
        settings=settings,
        title=payload.title,
        message=payload.message,
        alert_type="safety_announcement",
        risk_level=payload.riskLevel,
        location_name=payload.locationName,
        dedupe_minutes=0,
    )
    return created or {}
