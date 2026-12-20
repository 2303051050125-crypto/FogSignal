"""Seeded demonstration data for local development and demo mode.

All seeded records are explicitly flagged with `isDemoData = True` and
`dataSource = 'demo_seed'` so demo records are never confused with verified live sensors.
"""

from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List

from app.ai.risk_engine import evaluate_fog_risk
from app.auth.security import hash_password
from app.models.schemas import (
    DataSourceType,
    FogIntensity,
    NotificationPreferences,
    ReportStatus,
    RiskAnalysisInput,
    RoadCondition,
    UserRole,
    VisibilityRange,
)
from app.utils.geo import location_grid_key


def build_seed_users() -> List[Dict[str, Any]]:
    now = datetime.now(timezone.utc)
    return [
        {
            "userId": "usr_demo_commuter",
            "name": "Maya Lin (Demo Commuter)",
            "email": "commuter@fogsignal.dev",
            "passwordHash": hash_password("FogSignal2026!"),
            "role": UserRole.USER.value,
            "createdAt": (now - timedelta(days=14)).isoformat(),
            "notificationPreferences": NotificationPreferences(
                inAppEnabled=True,
                snsEmailEnabled=False,
                minRiskLevel="HIGH",
                radiusKm=30.0,
            ).model_dump(),
            "isDemoAccount": True,
        },
        {
            "userId": "usr_demo_admin",
            "name": "Alex Rivera (Safety Admin)",
            "email": "admin@fogsignal.dev",
            "passwordHash": hash_password("AdminSignal2026!"),
            "role": UserRole.ADMIN.value,
            "createdAt": (now - timedelta(days=30)).isoformat(),
            "notificationPreferences": NotificationPreferences(
                inAppEnabled=True,
                snsEmailEnabled=False,
                minRiskLevel="MODERATE",
                radiusKm=80.0,
            ).model_dump(),
            "isDemoAccount": True,
        },
        {
            "userId": "usr_demo_guest",
            "name": "Guest Driver",
            "email": "guest@fogsignal.dev",
            "passwordHash": hash_password("GuestPass2026!"),
            "role": UserRole.GUEST.value,
            "createdAt": (now - timedelta(days=1)).isoformat(),
            "notificationPreferences": NotificationPreferences().model_dump(),
            "isDemoAccount": True,
        },
    ]


def build_seed_reports() -> List[Dict[str, Any]]:
    now = datetime.now(timezone.utc)
    raw_specs = [
        {
            "reportId": "rep_demo_001",
            "userId": "usr_demo_commuter",
            "reporterName": "Maya Lin (Demo)",
            "locationName": "I-5 Yolo Causeway, Sacramento",
            "latitude": 38.5612,
            "longitude": -121.6295,
            "visibilityRange": VisibilityRange.LT_50M,
            "fogIntensity": FogIntensity.VERY_DENSE,
            "roadCondition": RoadCondition.SLIPPERY,
            "description": "Demo report: Thick valley tule fog blanketing the causeway eastbound lanes. Brake lights barely visible ahead.",
            "ageMinutes": 14,
            "supportingReportsCount": 4,
            "status": ReportStatus.VERIFIED,
        },
        {
            "reportId": "rep_demo_002",
            "userId": "usr_demo_commuter",
            "reporterName": "Logistics Driver #42 (Demo)",
            "locationName": "CA-99 Northbound near Stockton",
            "latitude": 37.9882,
            "longitude": -121.2691,
            "visibilityRange": VisibilityRange.M_50_100,
            "fogIntensity": FogIntensity.DENSE,
            "roadCondition": RoadCondition.ACCIDENT_REPORTED,
            "description": "Demo report: Dense morning fog near Hammer Lane exit; right shoulder blocked due to minor fender-bender.",
            "ageMinutes": 22,
            "supportingReportsCount": 3,
            "status": ReportStatus.ACTIVE,
        },
        {
            "reportId": "rep_demo_003",
            "userId": "usr_demo_admin",
            "reporterName": "Central Valley Watch (Demo)",
            "locationName": "I-580 Altamont Pass, Tracy",
            "latitude": 37.7475,
            "longitude": -121.6512,
            "visibilityRange": VisibilityRange.M_100_200,
            "fogIntensity": FogIntensity.MODERATE,
            "roadCondition": RoadCondition.SLIPPERY,
            "description": "Demo report: Low cloud bank over summit with damp asphalt and gusty crosswinds.",
            "ageMinutes": 45,
            "supportingReportsCount": 2,
            "status": ReportStatus.VERIFIED,
        },
        {
            "reportId": "rep_demo_004",
            "userId": "usr_demo_commuter",
            "reporterName": "Delta Commuter (Demo)",
            "locationName": "CA-12 Rio Vista Bridge",
            "latitude": 38.1588,
            "longitude": -121.6874,
            "visibilityRange": VisibilityRange.LT_50M,
            "fogIntensity": FogIntensity.VERY_DENSE,
            "roadCondition": RoadCondition.NORMAL,
            "description": "Demo report: River fog dropping visibility near zero across the bridge approach.",
            "ageMinutes": 18,
            "supportingReportsCount": 3,
            "status": ReportStatus.ACTIVE,
        },
        {
            "reportId": "rep_demo_005",
            "userId": "usr_demo_commuter",
            "reporterName": "Valley Freight (Demo)",
            "locationName": "CA-99 Corridor, Modesto",
            "latitude": 37.6391,
            "longitude": -120.9969,
            "visibilityRange": VisibilityRange.M_50_100,
            "fogIntensity": FogIntensity.DENSE,
            "roadCondition": RoadCondition.WATERLOGGED,
            "description": "Demo report: Standing water in outer lane combined with heavy fog pockets.",
            "ageMinutes": 68,
            "supportingReportsCount": 2,
            "status": ReportStatus.ACTIVE,
        },
        {
            "reportId": "rep_demo_006",
            "userId": "usr_demo_guest",
            "reporterName": "Bay Commuter (Demo)",
            "locationName": "I-80 Bay Bridge Toll Plaza, Oakland",
            "latitude": 37.8245,
            "longitude": -122.3125,
            "visibilityRange": VisibilityRange.M_200_500,
            "fogIntensity": FogIntensity.MODERATE,
            "roadCondition": RoadCondition.NORMAL,
            "description": "Demo report: Marine fog drifting through toll plaza; traffic flowing steadily.",
            "ageMinutes": 55,
            "supportingReportsCount": 1,
            "status": ReportStatus.ACTIVE,
        },
        {
            "reportId": "rep_demo_007",
            "userId": "usr_demo_commuter",
            "reporterName": "South Bay Driver (Demo)",
            "locationName": "US-101 Northbound, San Jose",
            "latitude": 37.3688,
            "longitude": -121.9289,
            "visibilityRange": VisibilityRange.GT_500M,
            "fogIntensity": FogIntensity.LIGHT,
            "roadCondition": RoadCondition.NORMAL,
            "description": "Demo report: Light early-morning haze clearing quickly near airport exit.",
            "ageMinutes": 95,
            "supportingReportsCount": 1,
            "status": ReportStatus.ACTIVE,
        },
        {
            "reportId": "rep_demo_008",
            "userId": "usr_demo_admin",
            "reporterName": "Sierra Corridor Watch (Demo)",
            "locationName": "I-80 Donner Summit Approach",
            "latitude": 39.3185,
            "longitude": -120.3292,
            "visibilityRange": VisibilityRange.M_50_100,
            "fogIntensity": FogIntensity.DENSE,
            "roadCondition": RoadCondition.SLIPPERY,
            "description": "Demo report: Freezing fog and black-ice risk above 6,000 ft elevation.",
            "ageMinutes": 34,
            "supportingReportsCount": 2,
            "status": ReportStatus.VERIFIED,
        },
        {
            "reportId": "rep_demo_009",
            "userId": "usr_demo_commuter",
            "reporterName": "Fresno Fleet (Demo)",
            "locationName": "I-5 / CA-198 Junction, Coalinga",
            "latitude": 36.2244,
            "longitude": -120.2361,
            "visibilityRange": VisibilityRange.M_100_200,
            "fogIntensity": FogIntensity.MODERATE,
            "roadCondition": RoadCondition.NORMAL,
            "description": "Demo report: Patchy agricultural fog along open highway stretch.",
            "ageMinutes": 150,
            "supportingReportsCount": 1,
            "status": ReportStatus.ACTIVE,
        },
        {
            "reportId": "rep_demo_010",
            "userId": "usr_demo_guest",
            "reporterName": "Anonymous Tip (Demo)",
            "locationName": "I-80 Vacaville Corridor",
            "latitude": 38.3566,
            "longitude": -121.9877,
            "visibilityRange": VisibilityRange.GT_500M,
            "fogIntensity": FogIntensity.VERY_DENSE,
            "roadCondition": RoadCondition.NORMAL,
            "description": "Demo report flagged for review: Conflicting visibility and fog intensity readings.",
            "ageMinutes": 210,
            "supportingReportsCount": 1,
            "status": ReportStatus.FLAGGED,
        },
    ]

    reports: List[Dict[str, Any]] = []
    for spec in raw_specs:
        created_at = now - timedelta(minutes=spec["ageMinutes"])
        assessment = evaluate_fog_risk(
            RiskAnalysisInput(
                visibilityRange=spec["visibilityRange"],
                fogIntensity=spec["fogIntensity"],
                roadCondition=spec["roadCondition"],
                recentReportsCount=spec["supportingReportsCount"],
                reportAgeMinutes=spec["ageMinutes"],
                latitude=spec["latitude"],
                longitude=spec["longitude"],
                locationName=spec["locationName"],
            ),
            is_verified=(spec["status"] == ReportStatus.VERIFIED),
            ai_provider_label="deterministic-baseline-v1",
        )
        reports.append(
            {
                "reportId": spec["reportId"],
                "userId": spec["userId"],
                "reporterName": spec["reporterName"],
                "locationName": spec["locationName"],
                "locationKey": location_grid_key(spec["latitude"], spec["longitude"]),
                "latitude": spec["latitude"],
                "longitude": spec["longitude"],
                "visibilityRange": spec["visibilityRange"].value,
                "fogIntensity": spec["fogIntensity"].value,
                "roadCondition": spec["roadCondition"].value,
                "description": spec["description"],
                "imageUrl": None,
                "riskScore": assessment.riskScore,
                "riskLevel": assessment.riskLevel.value,
                "confidence": assessment.confidence.value,
                "confidenceScore": assessment.confidenceScore,
                "reliabilityScore": assessment.reliabilityScore,
                "supportingReportsCount": spec["supportingReportsCount"],
                "reasons": assessment.reasons,
                "recommendations": assessment.recommendations,
                "status": spec["status"].value,
                "dataSource": DataSourceType.DEMO_SEED.value,
                "isDemoData": True,
                "verifiedBy": "usr_demo_admin"
                if spec["status"] == ReportStatus.VERIFIED
                else None,
                "createdAt": created_at.isoformat(),
                "updatedAt": created_at.isoformat(),
            }
        )
    return reports


def build_seed_notifications() -> List[Dict[str, Any]]:
    now = datetime.now(timezone.utc)
    return [
        {
            "notificationId": "notif_demo_001",
            "userId": "ALL",
            "title": "Critical Fog Hotspot: I-5 Yolo Causeway",
            "message": "4 community reports indicate visibility < 50m with slippery road conditions (Demo alert).",
            "type": "critical_hotspot",
            "riskLevel": "CRITICAL",
            "locationName": "I-5 Yolo Causeway, Sacramento",
            "relatedReportId": "rep_demo_001",
            "isRead": False,
            "snsDispatched": False,
            "isDemoData": True,
            "createdAt": (now - timedelta(minutes=12)).isoformat(),
        },
        {
            "notificationId": "notif_demo_002",
            "userId": "ALL",
            "title": "High Risk + Incident: CA-99 Stockton",
            "message": "Dense fog (50–100m) with minor accident reported near Hammer Lane (Demo alert).",
            "type": "new_high_risk_report",
            "riskLevel": "CRITICAL",
            "locationName": "CA-99 Northbound near Stockton",
            "relatedReportId": "rep_demo_002",
            "isRead": False,
            "snsDispatched": False,
            "isDemoData": True,
            "createdAt": (now - timedelta(minutes=20)).isoformat(),
        },
        {
            "notificationId": "notif_demo_003",
            "userId": "ALL",
            "title": "Winter Safety Advisory: Sierra & Delta Corridors",
            "message": "Early morning freezing fog expected across elevated passes and river bridges (Demo announcement).",
            "type": "safety_announcement",
            "riskLevel": "HIGH",
            "locationName": "Northern California Corridors",
            "relatedReportId": None,
            "isRead": True,
            "snsDispatched": False,
            "isDemoData": True,
            "createdAt": (now - timedelta(hours=2)).isoformat(),
        },
    ]
