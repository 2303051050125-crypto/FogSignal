"""Core business logic for fog report lifecycle, duplicate checks, hotspots, and route awareness."""

from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Optional
import uuid

from fastapi import HTTPException, status

from app.ai.providers import get_risk_provider
from app.config.settings import Settings
from app.models.schemas import (
    DataSourceType,
    FogReportCreate,
    FogReportUpdate,
    ReportStatus,
    RiskAnalysisInput,
    RiskLevel,
)
from app.repositories.base import BaseRepository
from app.services.notification_service import dispatch_alert
from app.services.weather_service import fetch_external_weather_context
from app.utils.geo import (
    haversine_km,
    location_grid_key,
    point_to_segment_distance_km,
    validate_coordinates,
)


def _parse_iso(ts: str) -> datetime:
    dt = datetime.fromisoformat(ts)
    return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)


VISIBILITY_DISPLAY = {
    "lt_50m": "< 50m",
    "50_100m": "50–100m",
    "100_200m": "100–200m",
    "200_500m": "200–500m",
    "gt_500m": "> 500m",
}


def submit_fog_report(
    payload: FogReportCreate,
    user: Dict[str, Any],
    repo: BaseRepository,
    settings: Settings,
) -> Dict[str, Any]:
    lat, lon = validate_coordinates(payload.latitude, payload.longitude)
    now = datetime.now(timezone.utc)
    recent_reports = repo.list_reports(max_age_hours=6)

    # Duplicate check for same user within configured radius and window
    if not payload.forceSubmit:
        dup_cutoff = now - timedelta(minutes=settings.duplicate_window_minutes)
        for existing in recent_reports:
            if existing.get("userId") != user["userId"]:
                continue
            created = _parse_iso(existing["createdAt"])
            if created < dup_cutoff:
                continue
            dist = haversine_km(lat, lon, existing["latitude"], existing["longitude"])
            if (
                dist <= settings.duplicate_radius_km
                and existing.get("fogIntensity") == payload.fogIntensity.value
            ):
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail={
                        "message": "A similar report from your account was already submitted nearby within the last 15 minutes.",
                        "existingReportId": existing["reportId"],
                        "distanceKm": round(dist, 2),
                    },
                )

    # Count independent recent corroborating reports within 10km in last 3 hours
    corr_cutoff = now - timedelta(hours=3)
    nearby_recent = [
        r
        for r in recent_reports
        if r.get("status") != ReportStatus.RESOLVED.value
        and _parse_iso(r["createdAt"]) >= corr_cutoff
        and haversine_km(lat, lon, r["latitude"], r["longitude"]) <= 10.0
    ]
    supporting_count = 1 + len(nearby_recent)

    weather_ctx = fetch_external_weather_context(lat, lon, settings)
    provider = get_risk_provider(settings)
    assessment = provider.analyze(
        RiskAnalysisInput(
            visibilityRange=payload.visibilityRange,
            fogIntensity=payload.fogIntensity,
            roadCondition=payload.roadCondition,
            recentReportsCount=supporting_count,
            reportAgeMinutes=0.0,
            latitude=lat,
            longitude=lon,
            locationName=payload.locationName,
            weatherContext=weather_ctx,
        ),
        is_verified=False,
    )

    repo.save_assessment(assessment.model_dump(mode="json"))

    report_id = f"rep_{uuid.uuid4().hex[:12]}"
    now_iso = now.isoformat()
    report_record: Dict[str, Any] = {
        "reportId": report_id,
        "userId": user["userId"],
        "reporterName": user.get("name", "Community Member"),
        "locationName": payload.locationName,
        "locationKey": location_grid_key(lat, lon),
        "latitude": lat,
        "longitude": lon,
        "visibilityRange": payload.visibilityRange.value,
        "fogIntensity": payload.fogIntensity.value,
        "roadCondition": payload.roadCondition.value,
        "description": (payload.description or "").strip(),
        "imageUrl": payload.imageUrl,
        "riskScore": assessment.riskScore,
        "riskLevel": assessment.riskLevel.value,
        "confidence": assessment.confidence.value,
        "confidenceScore": assessment.confidenceScore,
        "reliabilityScore": assessment.reliabilityScore,
        "supportingReportsCount": supporting_count,
        "reasons": assessment.reasons,
        "recommendations": assessment.recommendations,
        "status": ReportStatus.ACTIVE.value,
        "dataSource": DataSourceType.COMMUNITY_REPORT.value,
        "isDemoData": False,
        "verifiedBy": None,
        "createdAt": now_iso,
        "updatedAt": now_iso,
    }
    created_report = repo.create_report(report_record)

    # Trigger Smart Alert if HIGH/CRITICAL or multiple corroborating reports in area
    if assessment.riskLevel in {RiskLevel.HIGH, RiskLevel.CRITICAL}:
        alert_type = (
            "critical_hotspot"
            if assessment.riskLevel == RiskLevel.CRITICAL
            else "new_high_risk_report"
        )
        vis_label = VISIBILITY_DISPLAY.get(
            payload.visibilityRange.value, payload.visibilityRange.value
        )
        dispatch_alert(
            repo=repo,
            settings=settings,
            title=f"{assessment.riskLevel.value} Fog Alert: {payload.locationName}",
            message=f"Risk Score {assessment.riskScore}/100 ({assessment.confidence.value} confidence). Visibility: {vis_label}.",
            alert_type=alert_type,
            risk_level=assessment.riskLevel,
            location_name=payload.locationName,
            related_report_id=report_id,
        )
    elif supporting_count >= 3:
        dispatch_alert(
            repo=repo,
            settings=settings,
            title=f"Multiple Reports Cluster: {payload.locationName}",
            message=f"{supporting_count} community fog reports received near this corridor.",
            alert_type="multiple_reports_area",
            risk_level=assessment.riskLevel,
            location_name=payload.locationName,
            related_report_id=report_id,
        )

    return {
        "report": created_report,
        "assessment": assessment.model_dump(mode="json"),
    }


def update_fog_report(
    report_id: str,
    payload: FogReportUpdate,
    user: Dict[str, Any],
    repo: BaseRepository,
    settings: Settings,
) -> Dict[str, Any]:
    existing = repo.get_report(report_id)
    if not existing:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Fog report not found."
        )
    if existing["userId"] != user["userId"] and user.get("role") != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You do not have permission to modify another user's report.",
        )

    updates = payload.model_dump(exclude_none=True)
    if not updates:
        return existing

    # Convert enums to values
    for k in ("visibilityRange", "fogIntensity", "roadCondition", "status"):
        if k in updates and hasattr(updates[k], "value"):
            updates[k] = updates[k].value

    merged = {**existing, **updates}
    age_minutes = max(
        0.0,
        (datetime.now(timezone.utc) - _parse_iso(existing["createdAt"])).total_seconds()
        / 60.0,
    )
    provider = get_risk_provider(settings)
    recomputed = provider.analyze(
        RiskAnalysisInput(
            visibilityRange=merged["visibilityRange"],
            fogIntensity=merged["fogIntensity"],
            roadCondition=merged["roadCondition"],
            recentReportsCount=merged.get("supportingReportsCount", 1),
            reportAgeMinutes=age_minutes,
            latitude=merged["latitude"],
            longitude=merged["longitude"],
            locationName=merged["locationName"],
        ),
        is_verified=(merged.get("status") == ReportStatus.VERIFIED.value),
    )
    updates.update(
        {
            "riskScore": recomputed.riskScore,
            "riskLevel": recomputed.riskLevel.value,
            "confidence": recomputed.confidence.value,
            "confidenceScore": recomputed.confidenceScore,
            "reliabilityScore": recomputed.reliabilityScore,
            "reasons": recomputed.reasons,
            "recommendations": recomputed.recommendations,
            "updatedAt": datetime.now(timezone.utc).isoformat(),
        }
    )
    updated = repo.update_report(report_id, updates)
    return updated  # type: ignore[return-value]


def delete_fog_report(
    report_id: str, user: Dict[str, Any], repo: BaseRepository
) -> None:
    existing = repo.get_report(report_id)
    if not existing:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Fog report not found."
        )
    if existing["userId"] != user["userId"] and user.get("role") != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You do not have permission to delete another user's report.",
        )
    repo.delete_report(report_id)


def compute_hotspots(reports: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    """Aggregate active reports into geographical risk hotspots by spatial grid."""
    buckets: Dict[str, List[Dict[str, Any]]] = {}
    for rep in reports:
        if rep.get("status") == ReportStatus.RESOLVED.value:
            continue
        key = rep.get("locationKey") or location_grid_key(
            rep["latitude"], rep["longitude"], precision=1
        )
        # Cluster roughly within 0.1 deg (~11km) for corridor hotspots
        coarse_key = f"{round(rep['latitude'], 1):.1f}:{round(rep['longitude'], 1):.1f}"
        buckets.setdefault(coarse_key, []).append(rep)

    hotspots: List[Dict[str, Any]] = []
    for key, group in buckets.items():
        avg_lat = sum(r["latitude"] for r in group) / len(group)
        avg_lon = sum(r["longitude"] for r in group) / len(group)
        max_score = max(r["riskScore"] for r in group)
        avg_score = round(sum(r["riskScore"] for r in group) / len(group))
        primary = max(group, key=lambda r: r["riskScore"])
        hotspots.append(
            {
                "hotspotId": f"hs_{key.replace(':', '_')}",
                "locationName": primary["locationName"],
                "latitude": round(avg_lat, 4),
                "longitude": round(avg_lon, 4),
                "reportCount": len(group),
                "maxRiskScore": max_score,
                "averageRiskScore": avg_score,
                "riskLevel": primary["riskLevel"],
                "confidence": primary["confidence"],
                "latestReportAt": max(r["createdAt"] for r in group),
                "hasDemoData": any(r.get("isDemoData", False) for r in group),
            }
        )
    hotspots.sort(key=lambda h: (h["maxRiskScore"], h["reportCount"]), reverse=True)
    return hotspots


def analyze_route_corridor(
    origin_name: str,
    origin_lat: float,
    origin_lon: float,
    dest_name: str,
    dest_lat: float,
    dest_lon: float,
    corridor_radius_km: float,
    reports: List[Dict[str, Any]],
) -> Dict[str, Any]:
    """Inspect active community reports near a straight-line corridor between origin and destination.

    Explicitly avoids claiming safe routing or turn-by-turn navigation unless a routing engine is integrated.
    """
    now = datetime.now(timezone.utc)
    corridor_reports: List[Dict[str, Any]] = []
    for rep in reports:
        if rep.get("status") == ReportStatus.RESOLVED.value:
            continue
        dist_km = point_to_segment_distance_km(
            rep["latitude"],
            rep["longitude"],
            origin_lat,
            origin_lon,
            dest_lat,
            dest_lon,
        )
        if dist_km <= corridor_radius_km:
            age_min = round(
                max(0.0, (now - _parse_iso(rep["createdAt"])).total_seconds() / 60.0),
                1,
            )
            enriched = dict(rep)
            enriched["distanceToCorridorKm"] = round(dist_km, 2)
            enriched["ageMinutes"] = age_min
            corridor_reports.append(enriched)

    corridor_reports.sort(key=lambda r: r["riskScore"], reverse=True)
    direct_distance_km = round(
        haversine_km(origin_lat, origin_lon, dest_lat, dest_lon), 1
    )

    if not corridor_reports:
        overall_level = "LOW"
        max_score = 0
        summary = (
            f"No community fog reports found within {corridor_radius_km:.0f} km of the "
            f"{origin_name} to {dest_name} corridor."
        )
    else:
        max_score = corridor_reports[0]["riskScore"]
        overall_level = corridor_reports[0]["riskLevel"]
        summary = (
            f"Found {len(corridor_reports)} reported hazard(s) within {corridor_radius_km:.0f} km "
            f"of the {origin_name} to {dest_name} corridor (highest risk score: {max_score}/100)."
        )

    return {
        "origin": {"name": origin_name, "latitude": origin_lat, "longitude": origin_lon},
        "destination": {"name": dest_name, "latitude": dest_lat, "longitude": dest_lon},
        "directDistanceKm": direct_distance_km,
        "corridorRadiusKm": corridor_radius_km,
        "overallRiskLevel": overall_level,
        "maxRiskScore": max_score,
        "hazardCount": len(corridor_reports),
        "hazards": corridor_reports,
        "summary": summary,
        "prototypeNotice": (
            "Route Awareness Prototype: Evaluates community fog reports along a straight-line corridor. "
            "No external turn-by-turn routing provider is connected, and FogSignal never guarantees route safety."
        ),
    }
