"""AWS Lambda Powertools for Python shared telemetry instances (Logger, Tracer, Metrics).

Designed to run both in AWS Lambda (CloudWatch Logs/EMF + X-Ray) and locally
without AWS credentials (structured JSON / EMF written to stdout, tracing auto-disabled).
"""

from dataclasses import dataclass
from typing import Any

from aws_lambda_powertools import Logger, Metrics, Tracer
from aws_lambda_powertools.metrics import MetricUnit

SERVICE_NAME = "fogsignal-api"
METRICS_NAMESPACE = "FogSignal"

powertools_logger = Logger(service=SERVICE_NAME)
tracer = Tracer(service=SERVICE_NAME, auto_patch=False)
metrics = Metrics(namespace=METRICS_NAMESPACE, service=SERVICE_NAME)


@dataclass
class LocalLambdaContext:
    """Minimal LambdaContext stand-in when handlers are invoked locally with context=None."""

    function_name: str = "fogsignal-local"
    memory_limit_in_mb: int = 512
    invoked_function_arn: str = "arn:aws:lambda:local:000000000000:function:fogsignal-local"
    aws_request_id: str = "local-request"

    def get_remaining_time_in_millis(self) -> int:
        return 20000


def ensure_lambda_context(context: Any) -> Any:
    """Return provided LambdaContext or a safe local fallback when context is None."""
    return context if context is not None else LocalLambdaContext()


__all__ = [
    "LocalLambdaContext",
    "METRICS_NAMESPACE",
    "MetricUnit",
    "SERVICE_NAME",
    "ensure_lambda_context",
    "metrics",
    "powertools_logger",
    "tracer",
]
