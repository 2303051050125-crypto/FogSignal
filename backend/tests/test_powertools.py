"""Local tests for AWS Lambda Powertools (Logger, Tracer, Metrics) without AWS credentials."""

from dataclasses import dataclass
import io
import json
from typing import Any, Dict, List

import pytest

from app.handlers.lambda_handlers import handler, risk_worker_handler
from app.utils.telemetry import LocalLambdaContext, metrics, powertools_logger, tracer


@dataclass
class MockLambdaContext:
    function_name: str = "fogsignal-api-test"
    memory_limit_in_mb: int = 512
    invoked_function_arn: str = "arn:aws:lambda:ap-southeast-2:000000000000:function:fogsignal-api-test"
    aws_request_id: str = "req-powertools-test-001"

    def get_remaining_time_in_millis(self) -> int:
        return 15000


@pytest.fixture(autouse=True)
def clear_powertools_metrics():
    metrics.clear_metrics()
    yield
    metrics.clear_metrics()


def _parse_json_lines(stdout_text: str) -> List[Dict[str, Any]]:
    records: List[Dict[str, Any]] = []
    for line in stdout_text.splitlines():
        line = line.strip()
        if not line.startswith("{"):
            continue
        try:
            records.append(json.loads(line))
        except json.JSONDecodeError:
            continue
    return records


def test_powertools_logger_injects_lambda_context(monkeypatch):
    log_buffer = io.StringIO()
    for h in powertools_logger.handlers:
        monkeypatch.setattr(h, "stream", log_buffer)

    event = {
        "version": "2.0",
        "routeKey": "GET /health",
        "rawPath": "/health",
        "rawQueryString": "",
        "headers": {"host": "localhost"},
        "requestContext": {
            "http": {"method": "GET", "path": "/health", "sourceIp": "127.0.0.1"}
        },
        "isBase64Encoded": False,
    }
    resp = handler(event, MockLambdaContext())
    assert resp["statusCode"] == 200

    json_records = _parse_json_lines(log_buffer.getvalue())
    log_records = [
        r
        for r in json_records
        if r.get("service") == "fogsignal-api" and "function_request_id" in r
    ]
    assert len(log_records) >= 1
    assert any(r["function_request_id"] == "req-powertools-test-001" for r in log_records)
    assert any(r["function_name"] == "fogsignal-api-test" for r in log_records)


def test_powertools_metrics_emits_emf_json_locally(capsys, monkeypatch):
    log_buffer = io.StringIO()
    for h in powertools_logger.handlers:
        monkeypatch.setattr(h, "stream", log_buffer)

    result = risk_worker_handler(
        {
            "visibilityRange": "lt_50m",
            "fogIntensity": "very_dense",
            "roadCondition": "slippery",
            "recentReportsCount": 2,
            "reportAgeMinutes": 5,
        },
        None,
    )
    assert result["riskLevel"] == "CRITICAL"
    assert result["riskScore"] >= 80

    # Verify RiskWorkerInvocations Count metric in EMF output and absence of RiskScoreCalculated
    captured = capsys.readouterr()
    json_records = _parse_json_lines(captured.out)
    emf_records = [r for r in json_records if "_aws" in r]
    assert len(emf_records) >= 1

    emf = emf_records[-1]
    cw_metrics = emf["_aws"]["CloudWatchMetrics"]
    assert cw_metrics[0]["Namespace"] == "FogSignal"
    metric_names = {m["Name"] for m in cw_metrics[0]["Metrics"]}
    assert "RiskWorkerInvocations" in metric_names
    assert "RiskScoreCalculated" not in metric_names
    assert emf["RiskWorkerInvocations"] == [1.0]

    # Verify riskScore remains recorded in structured Powertools logs
    log_records = _parse_json_lines(log_buffer.getvalue())
    assert any(
        r.get("riskScore") == result["riskScore"]
        and r.get("riskLevel") == "CRITICAL"
        for r in log_records
    )


def test_powertools_tracer_safe_outside_aws_lambda():
    # Outside AWS Lambda (no AWS_LAMBDA_FUNCTION_NAME), Tracer disables active X-Ray emission
    assert tracer.service == "fogsignal-api"
    assert powertools_logger.service == "fogsignal-api"
    local_ctx = LocalLambdaContext()
    assert local_ctx.function_name == "fogsignal-local"

    result = risk_worker_handler(
        {
            "visibilityRange": "gt_500m",
            "fogIntensity": "light",
            "roadCondition": "normal",
            "recentReportsCount": 1,
            "reportAgeMinutes": 0,
        },
        None,
    )
    assert result["riskLevel"] == "LOW"
