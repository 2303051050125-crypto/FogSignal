"""Geospatial map reports and hotspot endpoints."""

from typing import Any, Dict, Optional

from fastapi import APIRouter, Depends, Query

from app.config.settings import Settings, get_settings
from app.repositories.factory import get_repository
from app.services.report_service import compute_hotspots

router = APIRouter(prefix="/map", tags=["Map & Hotspots"])


@router.get("/reports")
def map_reports(
    riskLevel: Optional[str] = Query(default=None),
    maxAgeHours: Optional[int] = Query(default=None, ge=1, le=720),
    search: Optional[str] = Query(default=None, max_length=100),
    settings: Settings = Depends(get_settings),
) -> Dict[str, Any]:
    repo = get_repository(settings)
    items = repo.list_reports(risk_level=riskLevel, max_age_hours=maxAgeHours)
    items = [r for r in items if r.get("status") != "resolved"]
    if search:
        q = search.strip().lower()
        items = [r for r in items if q in r.get("locationName", "").lower()]
    return {
        "count": len(items),
        "items": items,
        "demoMode": settings.is_demo_mode,
        "attribution": "Community-reported road visibility & AI risk assessment (not live roadside sensors).",
    }


@router.get("/hotspots")
def map_hotspots(
    maxAgeHours: Optional[int] = Query(default=24, ge=1, le=720),
    settings: Settings = Depends(get_settings),
) -> Dict[str, Any]:
    repo = get_repository(settings)
    reports = repo.list_reports(max_age_hours=maxAgeHours)
    hotspots = compute_hotspots(reports)
    return {
        "count": len(hotspots),
        "items": hotspots,
        "demoMode": settings.is_demo_mode,
    }
