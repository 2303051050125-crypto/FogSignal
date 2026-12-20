"""Secure image attachment upload service (S3 presigned URLs + local dev fallback)."""

import os
from pathlib import Path
import re
from typing import Dict
import uuid

from fastapi import HTTPException, status

from app.config.settings import Settings
from app.models.schemas import PresignedUploadRequest
from app.utils.logging_config import get_logger

logger = get_logger("fogsignal.services.storage")

ALLOWED_IMAGE_TYPES = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
}

LOCAL_UPLOAD_DIR = Path(__file__).resolve().parents[2] / "local_uploads"


def validate_upload_request(req: PresignedUploadRequest, settings: Settings) -> str:
    if req.contentType not in ALLOWED_IMAGE_TYPES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Unsupported image format. Allowed types: JPEG, PNG, WebP.",
        )
    if req.fileSizeBytes > settings.max_upload_bytes:
        max_mb = settings.max_upload_bytes // (1024 * 1024)
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Image exceeds maximum allowed size of {max_mb} MB.",
        )
    return ALLOWED_IMAGE_TYPES[req.contentType]


def create_upload_target(
    req: PresignedUploadRequest, user_id: str, settings: Settings
) -> Dict[str, str]:
    ext = validate_upload_request(req, settings)
    safe_stem = re.sub(r"[^a-zA-Z0-9_-]", "", Path(req.fileName).stem)[:32] or "fog"
    object_key = f"reports/{user_id}/{uuid.uuid4().hex[:12]}_{safe_stem}{ext}"

    if settings.use_aws and settings.s3_bucket_name:
        import boto3

        s3 = boto3.client("s3", region_name=settings.aws_region)
        upload_url = s3.generate_presigned_url(
            "put_object",
            Params={
                "Bucket": settings.s3_bucket_name,
                "Key": object_key,
                "ContentType": req.contentType,
            },
            ExpiresIn=300,
        )
        # Store an API-mediated attachment URL so the S3 bucket stays 100% private
        file_url = f"/reports/attachment/{object_key}"
        return {
            "mode": "s3_presigned",
            "uploadUrl": upload_url,
            "fileUrl": file_url,
            "objectKey": object_key,
        }


def get_s3_presigned_download_url(object_key: str, settings: Settings) -> str:
    """Issue a short-lived presigned GET URL for private S3 report attachments."""
    if not object_key.startswith("reports/") or ".." in object_key:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid attachment key."
        )
    import boto3

    s3 = boto3.client("s3", region_name=settings.aws_region)
    return s3.generate_presigned_url(
        "get_object",
        Params={"Bucket": settings.s3_bucket_name, "Key": object_key},
        ExpiresIn=300,
    )

    # Local fallback upload target
    return {
        "mode": "local",
        "uploadUrl": f"/reports/local-upload/{object_key}",
        "fileUrl": f"/uploads/{object_key}",
        "objectKey": object_key,
    }


def save_local_upload(object_key: str, content: bytes, settings: Settings) -> str:
    if len(content) > settings.max_upload_bytes:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded file exceeds size limit.",
        )
    # Prevent path traversal
    clean_parts = [p for p in Path(object_key).parts if p not in {"", ".", ".."}]
    target = (LOCAL_UPLOAD_DIR.joinpath(*clean_parts)).resolve()
    if LOCAL_UPLOAD_DIR.resolve() not in target.parents:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid upload path.")
    os.makedirs(target.parent, exist_ok=True)
    target.write_bytes(content)
    return f"/uploads/{'/'.join(clean_parts)}"
