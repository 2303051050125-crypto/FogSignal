"""FastAPI application entrypoint for FogSignal API."""

import os
from typing import Any, Dict

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles

from app.api import (
    admin_routes,
    analytics_routes,
    auth_routes,
    map_routes,
    notification_routes,
    report_routes,
    risk_routes,
)
from app.config.settings import get_settings
from app.services.storage_service import LOCAL_UPLOAD_DIR
from app.utils.logging_config import get_logger

settings = get_settings()
logger = get_logger("fogsignal.main", level=settings.log_level)

is_prod = settings.app_env == "production"

app = FastAPI(
    title=settings.app_name,
    version=settings.app_version,
    description=(
        "FogSignal – AI-Powered Winter Road Safety & Fog Intelligence Platform REST API. "
        "Combines community visibility reports, explainable fog risk scoring, and AWS serverless integrations."
    ),
    docs_url=None if is_prod else "/docs",
    redoc_url=None if is_prod else "/redoc",
    openapi_url=None if is_prod else "/openapi.json",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=False,
    allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
)


@app.exception_handler(ValueError)
async def value_error_handler(request: Request, exc: ValueError) -> JSONResponse:
    return JSONResponse(status_code=400, content={"detail": str(exc)})


@app.exception_handler(Exception)
async def unhandled_exception_handler(request: Request, exc: Exception) -> JSONResponse:
    logger.exception("Unhandled server exception", extra={"extra_data": {"path": request.url.path}})
    return JSONResponse(
        status_code=500,
        content={"detail": "An internal server error occurred."},
    )


@app.get("/health", tags=["System"])
def health_check() -> Dict[str, Any]:
    return {
        "status": "ok",
        "service": settings.app_name,
        "version": settings.app_version,
        "environment": settings.app_env,
        "demoMode": settings.is_demo_mode,
        "aws": {
            "useAws": settings.use_aws,
            "authProvider": settings.auth_provider,
            "aiProvider": settings.ai_provider,
            "s3Configured": bool(settings.s3_bucket_name),
            "snsConfigured": bool(settings.sns_topic_arn),
            "sagemakerConfigured": bool(settings.sagemaker_endpoint_name),
        },
    }


app.include_router(auth_routes.router)
app.include_router(report_routes.router)
app.include_router(risk_routes.router)
app.include_router(map_routes.router)
app.include_router(notification_routes.router)
app.include_router(analytics_routes.router)
app.include_router(admin_routes.router)

if not settings.use_aws:
    os.makedirs(LOCAL_UPLOAD_DIR, exist_ok=True)
    app.mount("/uploads", StaticFiles(directory=str(LOCAL_UPLOAD_DIR)), name="uploads")
