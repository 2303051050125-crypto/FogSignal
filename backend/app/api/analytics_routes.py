"""Analytics overview and trend visualizations endpoints."""

from collections import Counter, defaultdict
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List

from fastapi import APIRouter, Depends, Query

from app.config.settings import Settings, get_settings
from app.repositories.factory import get_repository
from app.services.report_service import compute_hotspots

router = APIRouter(prefix="/analytics", tags=["Analytics"])


def _parse_dt(ts: str) -> datetime:
    dt = datetime.fromisoformat(ts)
    return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)


@router.get("/overview")
def analytics_overview(
    days: int = Query(default=7, ge=1, le=90),
    settings: Settings = Depends(get_settings),
) -> Dict[str, Any]:
    repo = get_repository(settings)
    all_reports = repo.list_reports()
    cutoff = datetime.now(timezone.utc) - timedelta(days=days)
    filtered = [r for r in all_reports if _parse_dt(r["createdAt"]) >= cutoff]

    intensity_counts = Counter(r.get("fogIntensity", "unknown") for r in filtered)
    risk_counts = Counter(r.get("riskLevel", "LOW") for r in filtered)
    road_counts = Counter(r.get("roadCondition", "normal") for r in filtered)
    location_counts = Counter(r.get("locationName", "Unknown") for r in filtered)

    hotspots = compute_hotspots(filtered)
    demo_count = sum(1 for r in filtered if r.get("isDemoData", False))
    live_count = len(filtered) - demo_count

    return {
        "days": days,
        "totalReports": len(filtered),
        "liveCommunityReports": live_count,
        "demoSeedReports": demo_count,
        "averageRiskScore": round(
            sum(r.get("riskScore", 0) for r in filtered) / len(filtered)
        )
        if filtered
        else 0,
        "fogIntensityDistribution": [
            {"name": k.replace("_", " ").title(), "value": v, "key": k}
            for k, v in intensity_counts.items()
        ],
        "riskCategoryDistribution": [
            {"name": lvl, "value": risk_counts.get(lvl, 0)}
            for lvl in ("CRITICAL", "HIGH", "MODERATE", "LOW")
        ],
        "roadConditionDistribution": [
            {"name": k.replace("_", " ").title(), "value": v}
            for k, v in road_counts.items()
        ],
        "mostReportedLocations": [
            {"location": loc, "reports": count}
            for loc, count in location_counts.most_common(6)
        ],
        "geographicConcentration": hotspots[:6],
        "demoMode": settings.is_demo_mode,
    }


@router.get("/trends")
def analytics_trends(
    days: int = Query(default=7, ge=1, le=90),
    settings: Settings = Depends(get_settings),
) -> Dict[str, Any]:
    repo = get_repository(settings)
    all_reports = repo.list_reports()
    now = datetime.now(timezone.utc)
    cutoff = now - timedelta(days=days)
    filtered = [r for r in all_reports if _parse_dt(r["createdAt"]) >= cutoff]

    by_hour: Dict[int, int] = defaultdict(int)
    by_day: Dict[str, Dict[str, Any]] = {}

    # Pre-populate recent days so chart has continuous axis
    for offset in range(min(days, 14) - 1, -1, -1):
        day_str = (now - timedelta(days=offset)).date().isoformat()
        by_day[day_str] = {"date": day_str, "reports": 0, "avgRiskScore": 0, "_scores": []}

    for rep in filtered:
        dt = _parse_dt(rep["createdAt"])
        by_hour[dt.hour] += 1
        d_str = dt.date().isoformat()
        if d_str not in by_day:
            by_day[d_str] = {"date": d_str, "reports": 0, "avgRiskScore": 0, "_scores": []}
        by_day[d_str]["reports"] += 1
        by_day[d_str]["_scores"].append(rep.get("riskScore", 0))

    reports_over_time: List[Dict[str, Any]] = []
    for d_str in sorted(by_day.keys()):
        entry = by_day[d_str]
        scores = entry.pop("_scores")
        entry["avgRiskScore"] = round(sum(scores) / len(scores)) if scores else 0
        reports_over_time.append(entry)

    reports_by_hour = [
        {"hour": f"{h:02d}:00", "reports": by_hour.get(h, 0)} for h in range(0, 24, 3)
    ]
    # Bucket into 3-hour windows for crisp chart display
    bucketed_hours: List[Dict[str, Any]] = []
    for start_h in range(0, 24, 3):
        total_bucket = sum(by_hour.get(h, 0) for h in range(start_h, start_h + 3))
        bucketed_hours.append(
            {"timeWindow": f"{start_h:02d}:00–{start_h+3:02d}:00", "reports": total_bucket}
        )

    return {
        "days": days,
        "reportsOverTime": reports_over_time,
        "reportsByTimeOfDay": bucketed_hours,
        "demoMode": settings.is_demo_mode,
    }
