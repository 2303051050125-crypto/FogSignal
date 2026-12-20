"""Transparent, explainable fog-risk scoring engine.

Separates:
1. Risk Severity (0-100 score -> LOW / MODERATE / HIGH / CRITICAL)
2. Data Confidence (Low / Medium / High based on freshness, corroboration, verification)
3. Report Reliability (internal consistency + verification + source metadata)
"""

from datetime import datetime, timezone
from typing import Any, Dict, List, Optional, Tuple
import uuid

from app.models.schemas import (
    ConfidenceLevel,
    DataSourceType,
    FogIntensity,
    RiskAnalysisInput,
    RiskAssessmentResult,
    RiskLevel,
    RoadCondition,
    VisibilityRange,
)
from app.utils.geo import location_grid_key

VISIBILITY_WEIGHTS: Dict[VisibilityRange, Tuple[int, str]] = {
    VisibilityRange.LT_50M: (45, "Extremely low reported visibility (< 50m)"),
    VisibilityRange.M_50_100: (36, "Very low reported visibility (50–100m)"),
    VisibilityRange.M_100_200: (25, "Reduced visibility (100–200m)"),
    VisibilityRange.M_200_500: (14, "Moderately reduced visibility (200–500m)"),
    VisibilityRange.GT_500M: (5, "Visibility above 500m"),
}

INTENSITY_WEIGHTS: Dict[FogIntensity, Tuple[int, str]] = {
    FogIntensity.VERY_DENSE: (25, "Very dense fog reported"),
    FogIntensity.DENSE: (19, "Dense fog reported"),
    FogIntensity.MODERATE: (11, "Moderate fog bank reported"),
    FogIntensity.LIGHT: (4, "Light mist or patchy fog reported"),
}

ROAD_WEIGHTS: Dict[RoadCondition, Tuple[int, str]] = {
    RoadCondition.ACCIDENT_REPORTED: (20, "Road incident / accident reported nearby"),
    RoadCondition.OBSTRUCTION_REPORTED: (17, "Road obstruction reported"),
    RoadCondition.SLIPPERY: (14, "Slippery or icy road surface reported"),
    RoadCondition.WATERLOGGED: (10, "Waterlogged or standing-water road surface"),
    RoadCondition.NORMAL: (0, "Normal road surface reported"),
}

ENGINE_ASSUMPTIONS: Dict[str, Any] = {
    "formula": "riskScore = clamp(round((visibility + intensity + road + corroboration + weather) * freshnessDecay), 0, 100)",
    "maxComponentWeights": {
        "visibilityRange": 45,
        "fogIntensity": 25,
        "roadCondition": 20,
        "corroborationBoost": 10,
        "optionalWeatherContext": 8,
    },
    "thresholds": {
        "LOW": "0-29",
        "MODERATE": "30-59",
        "HIGH": "60-79",
        "CRITICAL": "80-100",
    },
    "freshnessDecay": {
        "<=30m": 1.00,
        "<=90m": 0.94,
        "<=180m": 0.85,
        "<=360m": 0.72,
        ">360m": 0.55,
    },
    "limitations": [
        "Derived from community reports and optional external weather context, not live roadside visibility sensors.",
        "Does not predict traffic collisions or guarantee that any road or alternative route is safe.",
    ],
}

HONEST_DISCLAIMER = (
    "Advisory risk estimate based on community reports and explainable scoring rules. "
    "FogSignal does not access live roadside visibility sensors, predict accidents, or guarantee route safety."
)


def classify_risk_level(score: int) -> RiskLevel:
    if score >= 80:
        return RiskLevel.CRITICAL
    if score >= 60:
        return RiskLevel.HIGH
    if score >= 30:
        return RiskLevel.MODERATE
    return RiskLevel.LOW


def _freshness_decay(age_minutes: float) -> Tuple[float, float, Optional[str]]:
    """Return (severity_decay_multiplier, confidence_age_penalty, note)."""
    if age_minutes <= 30:
        return 1.00, 0.00, None
    if age_minutes <= 90:
        return 0.94, 0.06, "Report is 30–90 minutes old; conditions may be shifting"
    if age_minutes <= 180:
        return 0.85, 0.14, "Report is 1.5–3 hours old; freshness is moderate"
    if age_minutes <= 360:
        return 0.72, 0.24, "Report is 3–6 hours old; conditions may have cleared or worsened"
    return 0.55, 0.35, "Report is over 6 hours old; low temporal confidence"


def _corroboration_score(recent_reports_count: int) -> Tuple[int, float, Optional[str]]:
    if recent_reports_count >= 5:
        return 10, 0.34, f"High corroboration: {recent_reports_count} recent reports in area"
    if recent_reports_count >= 3:
        return 7, 0.24, f"Multiple recent reports ({recent_reports_count}) in area"
    if recent_reports_count == 2:
        return 4, 0.14, "2 corroborating reports in nearby area"
    return 0, 0.00, None


def _check_consistency(
    visibility: VisibilityRange, intensity: FogIntensity
) -> Tuple[float, Optional[str]]:
    """Detect mismatched severity inputs (e.g. >500m visibility with very dense fog)."""
    if visibility == VisibilityRange.GT_500M and intensity in {
        FogIntensity.DENSE,
        FogIntensity.VERY_DENSE,
    }:
        return -0.22, "Input mismatch: dense fog reported alongside >500m visibility"
    if visibility == VisibilityRange.LT_50M and intensity == FogIntensity.LIGHT:
        return -0.18, "Input mismatch: <50m visibility reported with light fog intensity"
    return 0.0, None


def _build_recommendations(
    risk_level: RiskLevel,
    road_condition: RoadCondition,
    visibility: VisibilityRange,
) -> List[str]:
    recs: List[str] = []
    if risk_level in {RiskLevel.CRITICAL, RiskLevel.HIGH}:
        recs.append("Significantly reduce driving speed and match speed to stopping sight distance.")
        recs.append("Increase following distance to at least 4–6 seconds behind vehicles ahead.")
        recs.append("Use low-beam headlights and fog lights; avoid high beams which reflect off fog.")
    elif risk_level == RiskLevel.MODERATE:
        recs.append("Reduce speed modestly and stay alert for sudden pockets of denser fog.")
        recs.append("Keep low-beam headlights on and maintain extra following distance.")
    else:
        recs.append("Maintain standard winter driving vigilance; localized mist can thicken rapidly.")

    if road_condition in {RoadCondition.SLIPPERY, RoadCondition.WATERLOGGED}:
        recs.append("Avoid sudden braking or sharp steering due to reported wet/slippery pavement.")
    elif road_condition in {
        RoadCondition.ACCIDENT_REPORTED,
        RoadCondition.OBSTRUCTION_REPORTED,
    }:
        recs.append("Expect lane slowdowns or emergency vehicles; consider delaying non-essential travel.")

    if visibility in {VisibilityRange.LT_50M, VisibilityRange.M_50_100}:
        recs.append("Avoid unnecessary travel until visibility improves; pull safely off roadway if visibility drops near zero.")

    return recs


def evaluate_fog_risk(
    data: RiskAnalysisInput,
    is_verified: bool = False,
    ai_provider_label: str = "deterministic-v1",
) -> RiskAssessmentResult:
    """Compute an explainable fog risk assessment from report & contextual inputs."""
    vis_pts, vis_reason = VISIBILITY_WEIGHTS[data.visibilityRange]
    int_pts, int_reason = INTENSITY_WEIGHTS[data.fogIntensity]
    road_pts, road_reason = ROAD_WEIGHTS[data.roadCondition]
    corr_pts, corr_conf_boost, corr_reason = _corroboration_score(data.recentReportsCount)

    weather_pts = 0
    weather_reason: Optional[str] = None
    if data.weatherContext:
        humidity = data.weatherContext.get("humidityPct")
        temp_c = data.weatherContext.get("temperatureC")
        if isinstance(humidity, (int, float)) and humidity >= 90:
            weather_pts += 4
        if isinstance(temp_c, (int, float)) and temp_c <= 4:
            weather_pts += 4
        if weather_pts > 0:
            weather_reason = "External weather context indicates high humidity / low temperature conducive to fog"

    freshness_mult, age_conf_penalty, age_note = _freshness_decay(data.reportAgeMinutes)
    consistency_adj, consistency_note = _check_consistency(
        data.visibilityRange, data.fogIntensity
    )

    raw_score = vis_pts + int_pts + road_pts + corr_pts + weather_pts
    risk_score = max(0, min(100, round(raw_score * freshness_mult)))
    risk_level = classify_risk_level(risk_score)

    # Confidence calculation (freshness + corroboration + moderator verification)
    base_conf = 0.42
    if is_verified:
        base_conf += 0.20
    confidence_score = max(
        0.10,
        min(0.98, round(base_conf + corr_conf_boost - age_conf_penalty + (consistency_adj * 0.5), 2)),
    )
    if confidence_score >= 0.72:
        confidence = ConfidenceLevel.HIGH
    elif confidence_score >= 0.45:
        confidence = ConfidenceLevel.MEDIUM
    else:
        confidence = ConfidenceLevel.LOW

    # Reliability score (internal consistency + freshness + verification)
    reliability_score = max(
        0.15,
        min(
            0.99,
            round(
                0.70
                + (0.18 if is_verified else 0.0)
                + (0.08 if data.recentReportsCount >= 2 else 0.0)
                - (age_conf_penalty * 0.7)
                + consistency_adj,
                2,
            ),
        ),
    )

    reasons: List[str] = [vis_reason, int_reason]
    if road_pts > 0:
        reasons.append(road_reason)
    if corr_reason:
        reasons.append(corr_reason)
    if weather_reason:
        reasons.append(weather_reason)
    if age_note:
        reasons.append(age_note)
    if consistency_note:
        reasons.append(consistency_note)
    if is_verified:
        reasons.append("Corroborated or verified by a platform moderator")

    recommendations = _build_recommendations(
        risk_level=risk_level,
        road_condition=data.roadCondition,
        visibility=data.visibilityRange,
    )

    loc_key = (
        location_grid_key(data.latitude, data.longitude)
        if data.latitude is not None and data.longitude is not None
        else "manual-analysis"
    )

    return RiskAssessmentResult(
        assessmentId=f"asmt_{uuid.uuid4().hex[:12]}",
        locationKey=loc_key,
        riskScore=risk_score,
        riskLevel=risk_level,
        confidence=confidence,
        confidenceScore=confidence_score,
        reliabilityScore=reliability_score,
        reasons=reasons,
        recommendations=recommendations,
        contributingFactors={
            "visibilityPoints": vis_pts,
            "intensityPoints": int_pts,
            "roadConditionPoints": road_pts,
            "corroborationPoints": corr_pts,
            "weatherContextPoints": weather_pts,
            "freshnessMultiplier": freshness_mult,
            "rawScoreBeforeDecay": raw_score,
            "recentReportsCount": data.recentReportsCount,
            "reportAgeMinutes": round(data.reportAgeMinutes, 1),
            "isVerified": is_verified,
        },
        aiProvider=ai_provider_label,
        dataSource=DataSourceType.AI_RISK_ENGINE,
        disclaimer=HONEST_DISCLAIMER,
        assessmentTimestamp=datetime.now(timezone.utc),
    )
