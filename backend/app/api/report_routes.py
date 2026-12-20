"""Community fog reporting CRUD and secure image upload endpoints."""

from typing import Any, Dict, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from fastapi.responses import RedirectResponse

from app.auth.security import get_current_user
from app.config.settings import Settings, get_settings
from app.models.schemas import (
    FogReportCreate,
    FogReportRecord,
    FogReportUpdate,
    PaginatedReportsResponse,
    PresignedUploadRequest,
)
from app.repositories.factory import get_repository
from app.services.report_service import (
    delete_fog_report,
    submit_fog_report,
    update_fog_report,
)
from app.services.storage_service import (
    create_upload_target,
    get_s3_presigned_download_url,
    save_local_upload,
)
from app.utils.rate_limiter import rate_limiter

router = APIRouter(prefix="/reports", tags=["Fog Reports"])


@router.post("", status_code=status.HTTP_201_CREATED)
def create_report(
    payload: FogReportCreate,
    current_user: Dict[str, Any] = Depends(get_current_user),
    settings: Settings = Depends(get_settings),
) -> Dict[str, Any]:
    rate_limiter.check_and_consume(
        key=f"report:{current_user['userId']}",
        max_requests=settings.rate_limit_reports_per_window,
        window_seconds=settings.rate_limit_window_seconds,
    )
    repo = get_repository(settings)
    return submit_fog_report(payload=payload, user=current_user, repo=repo, settings=settings)


@router.get("", response_model=PaginatedReportsResponse)
def list_reports(
    riskLevel: Optional[str] = Query(default=None),
    status_filter: Optional[str] = Query(default=None, alias="status"),
    maxAgeHours: Optional[int] = Query(default=None, ge=1, le=720),
    search: Optional[str] = Query(default=None, max_length=100),
    page: int = Query(default=1, ge=1),
    pageSize: int = Query(default=20, ge=1, le=100),
    settings: Settings = Depends(get_settings),
) -> PaginatedReportsResponse:
    repo = get_repository(settings)
    items = repo.list_reports(
        risk_level=riskLevel,
        status=status_filter,
        max_age_hours=maxAgeHours,
    )
    if search:
        q = search.strip().lower()
        items = [
            r
            for r in items
            if q in r.get("locationName", "").lower()
            or q in r.get("description", "").lower()
        ]
    total = len(items)
    start = (page - 1) * pageSize
    end = start + pageSize
    sliced = [FogReportRecord(**r) for r in items[start:end]]
    return PaginatedReportsResponse(
        items=sliced,
        total=total,
        page=page,
        pageSize=pageSize,
        hasMore=end < total,
        demoMode=settings.is_demo_mode,
    )


@router.post("/upload-url")
def request_upload_url(
    payload: PresignedUploadRequest,
    current_user: Dict[str, Any] = Depends(get_current_user),
    settings: Settings = Depends(get_settings),
) -> Dict[str, str]:
    return create_upload_target(
        req=payload, user_id=current_user["userId"], settings=settings
    )


@router.put("/local-upload/{object_key:path}")
async def upload_local_file(
    object_key: str,
    request: Request,
    current_user: Dict[str, Any] = Depends(get_current_user),
    settings: Settings = Depends(get_settings),
) -> Dict[str, str]:
    if settings.use_aws:
        raise HTTPException(
            status_code=400, detail="Local upload endpoint disabled when AWS S3 is active."
        )
    content = await request.body()
    file_url = save_local_upload(object_key=object_key, content=content, settings=settings)
    return {"fileUrl": file_url}


@router.get("/attachment/{object_key:path}")
def fetch_s3_attachment(
    object_key: str,
    settings: Settings = Depends(get_settings),
) -> RedirectResponse:
    if not settings.use_aws or not settings.s3_bucket_name:
        raise HTTPException(
            status_code=404, detail="S3 attachment redirect is only active in AWS mode."
        )
    signed_url = get_s3_presigned_download_url(object_key=object_key, settings=settings)
    return RedirectResponse(url=signed_url, status_code=status.HTTP_307_TEMPORARY_REDIRECT)


@router.get("/{report_id}", response_model=FogReportRecord)
def get_report_by_id(
    report_id: str,
    settings: Settings = Depends(get_settings),
) -> FogReportRecord:
    repo = get_repository(settings)
    report = repo.get_report(report_id)
    if not report:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Fog report not found."
        )
    return FogReportRecord(**report)


@router.put("/{report_id}", response_model=FogReportRecord)
def edit_report(
    report_id: str,
    payload: FogReportUpdate,
    current_user: Dict[str, Any] = Depends(get_current_user),
    settings: Settings = Depends(get_settings),
) -> FogReportRecord:
    repo = get_repository(settings)
    updated = update_fog_report(
        report_id=report_id,
        payload=payload,
        user=current_user,
        repo=repo,
        settings=settings,
    )
    return FogReportRecord(**updated)


@router.delete("/{report_id}", status_code=status.HTTP_204_NO_CONTENT)
def remove_report(
    report_id: str,
    current_user: Dict[str, Any] = Depends(get_current_user),
    settings: Settings = Depends(get_settings),
) -> None:
    repo = get_repository(settings)
    delete_fog_report(report_id=report_id, user=current_user, repo=repo)
