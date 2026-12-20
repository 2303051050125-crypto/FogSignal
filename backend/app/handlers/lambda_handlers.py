"""AWS Lambda-compatible entrypoints via Mangum + AWS Lambda Powertools."""

from typing import Any, Dict

from mangum import Mangum

from app.ai.providers import get_risk_provider
from app.config.settings import get_settings
from app.main import app
from app.models.schemas import RiskAnalysisInput
from app.utils.telemetry import (
    MetricUnit,
    ensure_lambda_context,
    metrics,
    powertools_logger,
    tracer,
)

# Primary API Gateway (REST v1 / HTTP v2) Lambda ASGI adapter
api_handler = Mangum(app, lifespan="off")


@tracer.capture_method
def _score_risk_event(payload: RiskAnalysisInput) -> Dict[str, Any]:
    settings = get_settings()
    provider = get_risk_provider(settings)
    result = provider.analyze(payload)
    return result.model_dump(mode="json")


@tracer.capture_lambda_handler
@powertools_logger.inject_lambda_context(clear_state=True)
@metrics.log_metrics(capture_cold_start_metric=True, raise_on_empty_metrics=False)
def _invoke_api(event: Dict[str, Any], context: Any) -> Dict[str, Any]:
    http_ctx = event.get("requestContext", {}).get("http", {})
    method = http_ctx.get("method") or event.get("httpMethod") or "UNKNOWN"
    path = event.get("rawPath") or event.get("path") or "/"

    powertools_logger.info(
        "Lambda API invocation received",
        extra={"method": method, "path": path},
    )
    metrics.add_metric(name="ApiGatewayInvocations", unit=MetricUnit.Count, value=1)

    response = api_handler(event, context)
    status_code = response.get("statusCode", 200)
    powertools_logger.info(
        "Lambda API invocation completed",
        extra={"method": method, "path": path, "statusCode": status_code},
    )
    return response


def handler(event: Dict[str, Any], context: Any = None) -> Dict[str, Any]:
    """Unified Lambda handler for API Gateway events with local context=None safety."""
    return _invoke_api(event, ensure_lambda_context(context))


@tracer.capture_lambda_handler
@powertools_logger.inject_lambda_context(clear_state=True)
@metrics.log_metrics(capture_cold_start_metric=True, raise_on_empty_metrics=False)
def _invoke_risk_worker(event: Dict[str, Any], context: Any) -> Dict[str, Any]:
    payload = RiskAnalysisInput(**event)
    result = _score_risk_event(payload)

    metrics.add_metric(name="RiskWorkerInvocations", unit=MetricUnit.Count, value=1)
    powertools_logger.info(
        "Risk worker assessment completed",
        extra={
            "riskScore": result["riskScore"],
            "riskLevel": result["riskLevel"],
            "confidence": result["confidence"],
        },
    )
    return result


def risk_worker_handler(event: Dict[str, Any], context: Any = None) -> Dict[str, Any]:
    """Dedicated AWS Lambda handler for asynchronous or direct risk scoring invocations."""
    return _invoke_risk_worker(event, ensure_lambda_context(context))
