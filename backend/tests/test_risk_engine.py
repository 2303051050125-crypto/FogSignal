"""Tests for the explainable AI Fog Risk Engine."""

from app.ai.risk_engine import evaluate_fog_risk
from app.models.schemas import (
    ConfidenceLevel,
    FogIntensity,
    RiskAnalysisInput,
    RiskLevel,
    RoadCondition,
    VisibilityRange,
)


def test_normal_report_produces_low_risk():
    res = evaluate_fog_risk(
        RiskAnalysisInput(
            visibilityRange=VisibilityRange.GT_500M,
            fogIntensity=FogIntensity.LIGHT,
            roadCondition=RoadCondition.NORMAL,
            recentReportsCount=1,
            reportAgeMinutes=5,
        )
    )
    assert res.riskLevel == RiskLevel.LOW
    assert 0 <= res.riskScore <= 29
    assert "not access live roadside visibility sensors" in res.disclaimer


def test_dense_fog_low_visibility_produces_critical_risk():
    res = evaluate_fog_risk(
        RiskAnalysisInput(
            visibilityRange=VisibilityRange.LT_50M,
            fogIntensity=FogIntensity.VERY_DENSE,
            roadCondition=RoadCondition.SLIPPERY,
            recentReportsCount=4,
            reportAgeMinutes=5,
        )
    )
    assert res.riskLevel == RiskLevel.CRITICAL
    assert res.riskScore >= 80
    assert res.confidence in {ConfidenceLevel.MEDIUM, ConfidenceLevel.HIGH}
    assert len(res.reasons) >= 3
    assert len(res.recommendations) >= 3


def test_single_unverified_critical_report_does_not_get_high_confidence():
    res = evaluate_fog_risk(
        RiskAnalysisInput(
            visibilityRange=VisibilityRange.LT_50M,
            fogIntensity=FogIntensity.VERY_DENSE,
            roadCondition=RoadCondition.ACCIDENT_REPORTED,
            recentReportsCount=1,
            reportAgeMinutes=0,
        ),
        is_verified=False,
    )
    assert res.riskLevel == RiskLevel.CRITICAL
    assert res.riskScore >= 80
    assert res.confidence == ConfidenceLevel.LOW
    assert res.confidenceScore < 0.45


def test_old_reports_reduce_confidence_and_score():
    fresh = evaluate_fog_risk(
        RiskAnalysisInput(
            visibilityRange=VisibilityRange.M_50_100,
            fogIntensity=FogIntensity.DENSE,
            roadCondition=RoadCondition.SLIPPERY,
            recentReportsCount=2,
            reportAgeMinutes=5,
        )
    )
    stale = evaluate_fog_risk(
        RiskAnalysisInput(
            visibilityRange=VisibilityRange.M_50_100,
            fogIntensity=FogIntensity.DENSE,
            roadCondition=RoadCondition.SLIPPERY,
            recentReportsCount=2,
            reportAgeMinutes=420,
        )
    )
    assert stale.riskScore < fresh.riskScore
    assert stale.confidenceScore < fresh.confidenceScore


def test_inconsistent_inputs_penalize_reliability():
    consistent = evaluate_fog_risk(
        RiskAnalysisInput(
            visibilityRange=VisibilityRange.LT_50M,
            fogIntensity=FogIntensity.VERY_DENSE,
            roadCondition=RoadCondition.NORMAL,
            recentReportsCount=1,
            reportAgeMinutes=5,
        )
    )
    inconsistent = evaluate_fog_risk(
        RiskAnalysisInput(
            visibilityRange=VisibilityRange.GT_500M,
            fogIntensity=FogIntensity.VERY_DENSE,
            roadCondition=RoadCondition.NORMAL,
            recentReportsCount=1,
            reportAgeMinutes=5,
        )
    )
    assert inconsistent.reliabilityScore < consistent.reliabilityScore
    assert any("mismatch" in r.lower() for r in inconsistent.reasons)


def test_verification_boosts_confidence():
    unverified = evaluate_fog_risk(
        RiskAnalysisInput(
            visibilityRange=VisibilityRange.M_100_200,
            fogIntensity=FogIntensity.MODERATE,
            roadCondition=RoadCondition.NORMAL,
            recentReportsCount=1,
            reportAgeMinutes=10,
        ),
        is_verified=False,
    )
    verified = evaluate_fog_risk(
        RiskAnalysisInput(
            visibilityRange=VisibilityRange.M_100_200,
            fogIntensity=FogIntensity.MODERATE,
            roadCondition=RoadCondition.NORMAL,
            recentReportsCount=1,
            reportAgeMinutes=10,
        ),
        is_verified=True,
    )
    assert verified.confidenceScore > unverified.confidenceScore
