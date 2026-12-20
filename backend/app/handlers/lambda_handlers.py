"""AWS Lambda-compatible entrypoint via Mangum + dedicated risk/notification event handlers."""

from typing import Any, Dict
from mangum import Mangum

from app.ai.providers import get_risk_provider
from app.config.settings import get_settings
from app.main import app
from app.models.schemas import RiskAnalysisInput
from app.utils.logging_config import get_logger

logger = get_logger("fogsignal.lambda")

# Primary API Gateway (REST v1 / HTTP v2) Lambda handler
api_handler = Mangum(app, lifespan="off")


def handler(event: Dict[str, Any], context: Any) -> Dict[str, Any]:
    """Unified Lambda handler for API Gateway events."""
    logger.info(
        "Lambda invocation received",
        extra={
            "extra_data": {
                "requestId": getattr(context, "aws_request_id", "local"),
                "path": event.get("rawPath") or event.get("path"),
            }
        },
    )
    return api_handler(event, context)


def risk_worker_handler(event: Dict[str, Any], context: Any) -> Dict[str, Any]:
    """Dedicated AWS Lambda handler for asynchronous or direct risk scoring invocations."""
    settings = get_settings()
    payload = RiskAnalysisInput(**event)
    provider = get_risk_provider(settings)
    result = provider.analyze(payload)
    return result.model_dump(mode="json")
