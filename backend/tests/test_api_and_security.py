"""End-to-end API, validation, ownership, RBAC, and security tests."""

from fastapi.testclient import TestClient
import pytest

from app.main import app
from app.repositories.factory import reset_memory_repo_for_tests
from app.utils.rate_limiter import rate_limiter


@pytest.fixture(autouse=True)
def reset_state():
    reset_memory_repo_for_tests()
    rate_limiter.reset()
    yield


client = TestClient(app)


def _register_and_token(name: str, email: str, password: str = "WinterSafe2026!") -> str:
    res = client.post(
        "/auth/register",
        json={"name": name, "email": email, "password": password},
    )
    assert res.status_code == 201
    return res.json()["accessToken"]


def _login_token(email: str, password: str) -> str:
    res = client.post("/auth/login", json={"email": email, "password": password})
    assert res.status_code == 200
    return res.json()["accessToken"]


def test_unauthenticated_protected_endpoints_rejected():
    assert client.get("/auth/me").status_code == 401
    assert (
        client.post(
            "/reports",
            json={
                "locationName": "Test Road",
                "latitude": 38.5,
                "longitude": -121.5,
                "visibilityRange": "lt_50m",
                "fogIntensity": "dense",
            },
        ).status_code
        == 401
    )
    assert client.get("/admin/overview").status_code == 401


def test_valid_report_submission_appears_on_map():
    token = _register_and_token("Driver One", "driver1@example.com")
    headers = {"Authorization": f"Bearer {token}"}

    payload = {
        "locationName": "I-5 Elk Grove Fog Zone",
        "latitude": 38.4088,
        "longitude": -121.3716,
        "visibilityRange": "lt_50m",
        "fogIntensity": "very_dense",
        "roadCondition": "slippery",
        "description": "Zero visibility near Sheldon exit.",
    }
    res = client.post("/reports", json=payload, headers=headers)
    assert res.status_code == 201
    body = res.json()
    assert body["report"]["locationName"] == "I-5 Elk Grove Fog Zone"
    assert body["report"]["isDemoData"] is False
    assert body["assessment"]["riskLevel"] == "CRITICAL"
    assert body["assessment"]["riskScore"] >= 80

    # Verify it appears on the map endpoint
    map_res = client.get("/map/reports")
    assert map_res.status_code == 200
    ids = [r["reportId"] for r in map_res.json()["items"]]
    assert body["report"]["reportId"] in ids

    # Verify generated notification uses human-friendly visibility text
    notif_res = client.get("/notifications", headers=headers)
    assert notif_res.status_code == 200
    matching = [
        n
        for n in notif_res.json()["items"]
        if n.get("relatedReportId") == body["report"]["reportId"]
    ]
    assert len(matching) == 1
    assert "< 50m" in matching[0]["message"]
    assert "lt_50m" not in matching[0]["message"]


def test_lambda_mangum_handler_executes_apigw_v2_event():
    from app.handlers.lambda_handlers import handler

    apigw_v2_event = {
        "version": "2.0",
        "routeKey": "GET /health",
        "rawPath": "/health",
        "rawQueryString": "",
        "headers": {"host": "example.execute-api.us-east-1.amazonaws.com"},
        "requestContext": {
            "http": {
                "method": "GET",
                "path": "/health",
                "sourceIp": "127.0.0.1",
            }
        },
        "isBase64Encoded": False,
    }
    resp = handler(apigw_v2_event, None)
    assert resp["statusCode"] == 200
    assert '"status":"ok"' in resp["body"] or '"status": "ok"' in resp["body"]


def test_invalid_coordinates_rejected():
    token = _register_and_token("Driver Geo", "geo@example.com")
    headers = {"Authorization": f"Bearer {token}"}
    res = client.post(
        "/reports",
        json={
            "locationName": "Invalid Lat",
            "latitude": 120.5,
            "longitude": -121.5,
            "visibilityRange": "50_100m",
            "fogIntensity": "dense",
        },
        headers=headers,
    )
    assert res.status_code == 422


def test_duplicate_report_detection_and_force_override():
    token = _register_and_token("Driver Dup", "dup@example.com")
    headers = {"Authorization": f"Bearer {token}"}
    payload = {
        "locationName": "CA-99 Corridor",
        "latitude": 37.95,
        "longitude": -121.29,
        "visibilityRange": "50_100m",
        "fogIntensity": "dense",
        "roadCondition": "normal",
    }
    first = client.post("/reports", json=payload, headers=headers)
    assert first.status_code == 201

    dup = client.post("/reports", json=payload, headers=headers)
    assert dup.status_code == 409

    forced = client.post(
        "/reports", json={**payload, "forceSubmit": True}, headers=headers
    )
    assert forced.status_code == 201


def test_cannot_modify_another_users_report():
    token_a = _register_and_token("User A", "usera@example.com")
    token_b = _register_and_token("User B", "userb@example.com")

    created = client.post(
        "/reports",
        json={
            "locationName": "Owner Road",
            "latitude": 38.2,
            "longitude": -121.4,
            "visibilityRange": "100_200m",
            "fogIntensity": "moderate",
        },
        headers={"Authorization": f"Bearer {token_a}"},
    )
    report_id = created.json()["report"]["reportId"]

    update_attempt = client.put(
        f"/reports/{report_id}",
        json={"description": "Tampered"},
        headers={"Authorization": f"Bearer {token_b}"},
    )
    assert update_attempt.status_code == 403

    delete_attempt = client.delete(
        f"/reports/{report_id}",
        headers={"Authorization": f"Bearer {token_b}"},
    )
    assert delete_attempt.status_code == 403


def test_admin_permissions_enforced_server_side():
    user_token = _register_and_token("Normal User", "normal@example.com")
    assert (
        client.get(
            "/admin/overview", headers={"Authorization": f"Bearer {user_token}"}
        ).status_code
        == 403
    )
    assert (
        client.put(
            "/admin/reports/rep_demo_001/verify",
            headers={"Authorization": f"Bearer {user_token}"},
        ).status_code
        == 403
    )

    admin_token = _login_token("admin@fogsignal.dev", "AdminSignal2026!")
    admin_headers = {"Authorization": f"Bearer {admin_token}"}
    ov = client.get("/admin/overview", headers=admin_headers)
    assert ov.status_code == 200
    assert ov.json()["totalReports"] >= 1

    verified = client.put(
        "/admin/reports/rep_demo_002/verify", headers=admin_headers
    )
    assert verified.status_code == 200
    assert verified.json()["status"] == "verified"


def test_upload_validation_rejects_bad_types_and_oversized_files():
    token = _register_and_token("Uploader", "upload@example.com")
    headers = {"Authorization": f"Bearer {token}"}

    bad_type = client.post(
        "/reports/upload-url",
        json={
            "fileName": "malware.pdf",
            "contentType": "application/pdf",
            "fileSizeBytes": 1024,
        },
        headers=headers,
    )
    assert bad_type.status_code == 400

    too_big = client.post(
        "/reports/upload-url",
        json={
            "fileName": "huge.jpg",
            "contentType": "image/jpeg",
            "fileSizeBytes": 20 * 1024 * 1024,
        },
        headers=headers,
    )
    assert too_big.status_code == 400


def test_route_awareness_and_analytics_endpoints():
    route_res = client.post(
        "/risk/route-awareness",
        json={
            "originName": "Sacramento",
            "originLat": 38.5816,
            "originLon": -121.4944,
            "destinationName": "Stockton",
            "destinationLat": 37.9577,
            "destinationLon": -121.2908,
            "corridorRadiusKm": 20,
        },
    )
    assert route_res.status_code == 200
    assert "never guarantees route safety" in route_res.json()["prototypeNotice"].lower()

    analytics_res = client.get("/analytics/overview?days=7")
    assert analytics_res.status_code == 200
    assert "fogIntensityDistribution" in analytics_res.json()


def test_valid_local_image_upload_target_and_put():
    token = _register_and_token("Photo Reporter", "photo@example.com")
    headers = {"Authorization": f"Bearer {token}"}

    target_res = client.post(
        "/reports/upload-url",
        json={
            "fileName": "road_fog.jpg",
            "contentType": "image/jpeg",
            "fileSizeBytes": 2048,
        },
        headers=headers,
    )
    assert target_res.status_code == 200
    target_data = target_res.json()
    assert target_data["mode"] == "local"
    assert target_data["uploadUrl"].startswith("/reports/local-upload/reports/")

    put_res = client.put(
        target_data["uploadUrl"],
        content=b"\xff\xd8\xff\xe0dummy-jpeg",
        headers={**headers, "Content-Type": "image/jpeg"},
    )
    assert put_res.status_code == 200
    assert put_res.json()["fileUrl"].startswith("/uploads/reports/")


def test_production_settings_enforce_safe_cors_and_jwt_secret():
    from app.config.settings import Settings

    with pytest.raises(ValueError, match="JWT_SECRET_KEY"):
        Settings(app_env="production", auth_provider="local")

    prod_settings = Settings(
        app_env="production",
        auth_provider="local",
        jwt_secret_key="a-very-strong-random-production-secret-key-2026!",
        cors_origins="https://fogsignal-winter-safety.vercel.app/,http://localhost:5173,http://127.0.0.1:5173,*",
    )
    assert prod_settings.cors_origin_list == ["https://fogsignal-winter-safety.vercel.app"]
