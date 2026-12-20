"""AI Fog Risk Intelligence, nearby hazard scanning, and route awareness endpoints."""

from datetime import datetime, timezone
from typing import Any, Dict, List

from fastapi import APIRouter, Depends, Query

from app.ai.providers import generate_safety_insights, get_risk_provider
from app.ai.risk_engine import ENGINE_ASSUMPTIONS
from app.config.settings import Settings, get_settings
from app.models.schemas import (
    ReportStatus,
    RiskAnalysisInput,
    RiskAssessmentResult,
    RouteAwarenessRequest,
)
from app.repositories.factory import get_repository
from app.services.report_service import analyze_route_corridor
from app.utils.geo import haversine_km

router = APIRouter(prefix="/risk", tags=["Risk Intelligence"])


@router.get("/overview")
def risk_overview(settings: Settings = Depends(get_settings)) -> Dict[str, Any]:
    repo = get_repository(settings)
    reports = repo.list_reports()
    active = [r for r in reports if r.get("status") != ReportStatus.RESOLVED.value]

    now = datetime.now(timezone.utc)
    today_str = now.date().isoformat()

    critical_count = sum(1 for r in active if r.get("riskLevel") == "CRITICAL")
    high_count = sum(1 for r in active if r.get("riskLevel") == "HIGH")
    moderate_count = sum(1 for r in active if r.get("riskLevel") == "MODERATE")
    low_count = sum(1 for r in active if r.get("riskLevel") == "LOW")
    reports_today = sum(
        1 for r in reports if str(r.get("createdAt", "")).startswith(today_str)
    )

    insights = generate_safety_insights(active, settings)
    avg_score = round(sum(r.get("riskScore", 0) for r in active) / len(active)) if active else 0

    return {
        "totalActiveReports": len(active),
        "criticalRiskLocations": critical_count,
        "highRiskLocations": high_count,
        "elevatedRiskLocations": critical_count + high_count,
        "moderateRiskLocations": moderate_count,
        "lowRiskLocations": low_count,
        "reportsSubmittedToday": reports_today,
        "averageRiskScore": avg_score,
        "insights": insights,
        "demoMode": settings.is_demo_mode,
        "aiProvider": settings.ai_provider,
    }


@router.get("/nearby")
def nearby_risks(
    lat: float = Query(..., ge=-90.0, le=90.0),
    lon: float = Query(..., ge=-180.0, le=180.0),
    radiusKm: float = Query(default=50.0, ge=1.0, le=500.0),
    settings: Settings = Depends(get_settings),
) -> Dict[str, Any]:
    repo = get_repository(settings)
    active = [
        r for r in repo.list_reports() if r.get("status") != ReportStatus.RESOLVED.value
    ]
    nearby: List[Dict[str, Any]] = []
    for rep in active:
        dist = haversine_km(lat, lon, rep["latitude"], rep["longitude"])
        if dist <= radiusKm:
            item = dict(rep)
            item["distanceKm"] = round(dist, 2)
            nearby.append(item)

    nearby.sort(key=lambda r: (-r["riskScore"], r["distanceKm"]))
    return {
        "center": {"latitude": lat, "longitude": lon},
        "radiusKm": radiusKm,
        "count": len(nearby),
        "items": nearby,
        "demoMode": settings.is_demo_mode,
    }


@router.post("/analyze", response_model=RiskAssessmentResult)
def analyze_risk(
    payload: RiskAnalysisInput,
    settings: Settings = Depends(get_settings),
) -> RiskAssessmentResult:
    provider = get_risk_provider(settings)
    result = provider.analyze(payload, is_verified=False)
    repo = get_repository(settings)
    repo.save_assessment(result.model_dump(mode="json"))
    return result


@router.post("/route-awareness")
def route_awareness(
    payload: RouteAwarenessRequest,
    settings: Settings = Depends(get_settings),
) -> Dict[str, Any]:
    repo = get_repository(settings)
    reports = repo.list_reports()
    return analyze_route_corridor(
        origin_name=payload.originName,
        origin_lat=payload.originLat,
        origin_lon=payload.originLon,
        dest_name=payload.destinationName,
        dest_lat=payload.destinationLat,
        dest_lon=payload.destinationLon,
        corridor_radius_km=payload.corridorRadiusKm,
        reports=reports,
    )


@router.get("/methodology")
def risk_methodology(settings: Settings = Depends(get_settings)) -> Dict[str, Any]:
    return {
        "activeProvider": settings.ai_provider,
        "sagemakerConfigured": bool(settings.use_aws and settings.sagemaker_endpoint_name),
        "bedrockConfigured": bool(settings.use_aws and settings.bedrock_model_id),
        "assumptions": ENGINE_ASSUMPTIONS,
    }
