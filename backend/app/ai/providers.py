"""Pluggable AI/ML Risk & Insight Providers (Deterministic, SageMaker, Bedrock)."""

from abc import ABC, abstractmethod
import json
from typing import Any, Dict, List, Optional

from app.ai.risk_engine import classify_risk_level, evaluate_fog_risk
from app.config.settings import Settings
from app.models.schemas import RiskAnalysisInput, RiskAssessmentResult
from app.utils.logging_config import get_logger

logger = get_logger("fogsignal.ai.providers")


class BaseRiskProvider(ABC):
    @abstractmethod
    def analyze(
        self, data: RiskAnalysisInput, is_verified: bool = False
    ) -> RiskAssessmentResult:
        raise NotImplementedError


class DeterministicRiskProvider(BaseRiskProvider):
    """Default zero-dependency explainable risk scoring engine."""

    def analyze(
        self, data: RiskAnalysisInput, is_verified: bool = False
    ) -> RiskAssessmentResult:
        return evaluate_fog_risk(
            data,
            is_verified=is_verified,
            ai_provider_label="deterministic-baseline-v1",
        )


class SageMakerRiskProvider(BaseRiskProvider):
    """Optional Amazon SageMaker endpoint adapter with deterministic fallback."""

    def __init__(self, settings: Settings):
        self.settings = settings
        self.fallback = DeterministicRiskProvider()

    def analyze(
        self, data: RiskAnalysisInput, is_verified: bool = False
    ) -> RiskAssessmentResult:
        baseline = self.fallback.analyze(data, is_verified=is_verified)
        if not self.settings.use_aws or not self.settings.sagemaker_endpoint_name:
            return baseline

        try:
            import boto3

            runtime = boto3.client(
                "sagemaker-runtime", region_name=self.settings.aws_region
            )
            payload = {
                "visibilityRange": data.visibilityRange.value,
                "fogIntensity": data.fogIntensity.value,
                "roadCondition": data.roadCondition.value,
                "recentReportsCount": data.recentReportsCount,
                "reportAgeMinutes": data.reportAgeMinutes,
            }
            response = runtime.invoke_endpoint(
                EndpointName=self.settings.sagemaker_endpoint_name,
                ContentType="application/json",
                Body=json.dumps(payload),
            )
            result_body = json.loads(response["Body"].read().decode("utf-8"))
            ml_score = result_body.get("riskScore")
            if isinstance(ml_score, (int, float)):
                bounded = max(0, min(100, int(round(ml_score))))
                baseline.riskScore = bounded
                baseline.riskLevel = classify_risk_level(bounded)
                baseline.aiProvider = f"sagemaker:{self.settings.sagemaker_endpoint_name}"
                baseline.contributingFactors["sagemakerScore"] = bounded
            return baseline
        except Exception as exc:
            logger.warning(
                "SageMaker inference unavailable; falling back to deterministic engine",
                extra={"extra_data": {"error": str(exc)}},
            )
            baseline.aiProvider = "deterministic-fallback"
            return baseline


def get_risk_provider(settings: Settings) -> BaseRiskProvider:
    if (
        settings.ai_provider == "sagemaker"
        and settings.use_aws
        and settings.sagemaker_endpoint_name
    ):
        return SageMakerRiskProvider(settings)
    return DeterministicRiskProvider()


def generate_safety_insights(
    reports: List[Dict[str, Any]],
    settings: Settings,
) -> Dict[str, Any]:
    """Generate structured AI safety insights from active reports (Bedrock optional)."""
    active = [r for r in reports if r.get("status") != "resolved"]
    total = len(active)
    critical = [r for r in active if r.get("riskLevel") == "CRITICAL"]
    high = [r for r in active if r.get("riskLevel") == "HIGH"]

    if total == 0:
        return {
            "summary": "No active fog hazards are currently reported in the monitored regions.",
            "highlights": [
                "Community visibility feed is clear at this time.",
                "Continue exercising winter driving caution during early morning and late evening hours.",
            ],
            "provider": "deterministic-insight-v1",
            "disclaimer": "Insights reflect submitted community reports only, not live roadside sensors.",
        }

    top_areas: List[str] = []
    for r in sorted(active, key=lambda x: x.get("riskScore", 0), reverse=True)[:3]:
        loc = r.get("locationName", "Unknown location")
        if loc not in top_areas:
            top_areas.append(loc)

    highlights = [
        f"{len(critical)} CRITICAL and {len(high)} HIGH risk corridors currently active across {total} reported zones.",
        f"Highest-priority corridors: {', '.join(top_areas)}.",
    ]
    if any(r.get("roadCondition") in {"slippery", "accident_reported", "obstruction_reported"} for r in active):
        highlights.append(
            "Surface hazards (slippery pavement or road incidents) overlap with low-visibility zones; increase braking margins."
        )
    else:
        highlights.append(
            "Primary risk factor is reduced visibility (<100m in dense sectors); use low-beam headlights and fog lamps."
        )

    summary = (
        f"AI Risk Intelligence detects {len(critical) + len(high)} elevated-risk fog zones out of {total} active reports. "
        f"Most severe visibility constraints are concentrated near {', '.join(top_areas[:2])}."
    )

    provider_name = "deterministic-insight-v1"
    if settings.use_aws and settings.ai_provider == "bedrock" and settings.bedrock_model_id:
        try:
            import boto3

            bedrock = boto3.client("bedrock-runtime", region_name=settings.aws_region)
            prompt = (
                "Summarize winter road fog safety risks concisely in 2 sentences without predicting accidents or guaranteeing route safety. "
                f"Data: total={total}, critical={len(critical)}, high={len(high)}, top_locations={top_areas}."
            )
            body = json.dumps(
                {
                    "anthropic_version": "bedrock-2023-05-31",
                    "max_tokens": 180,
                    "messages": [{"role": "user", "content": prompt}],
                }
            )
            resp = bedrock.invoke_model(
                modelId=settings.bedrock_model_id, body=body
            )
            parsed = json.loads(resp["body"].read().decode("utf-8"))
            text_blocks = parsed.get("content", [])
            if text_blocks and isinstance(text_blocks[0].get("text"), str):
                summary = text_blocks[0]["text"].strip()
                provider_name = f"bedrock:{settings.bedrock_model_id}"
        except Exception as exc:
            logger.warning(
                "Bedrock insight generation skipped; using structured summary",
                extra={"extra_data": {"error": str(exc)}},
            )

    return {
        "summary": summary,
        "highlights": highlights,
        "topLocations": top_areas,
        "provider": provider_name,
        "disclaimer": "AI-assisted summary derived from community reports and rule/ML scoring; not sensor-verified.",
    }
