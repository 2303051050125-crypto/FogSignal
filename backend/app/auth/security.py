"""Authentication & authorization utilities (Local JWT + Amazon Cognito JWKS)."""

import base64
import hashlib
import hmac
import json
import os
import time
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, Optional

import httpx
import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from app.config.settings import Settings, get_settings
from app.models.schemas import UserRole
from app.utils.logging_config import get_logger

logger = get_logger("fogsignal.auth")
bearer_scheme = HTTPBearer(auto_error=False)
_jwks_cache: Dict[str, Any] = {"keys": None, "fetched_at": 0.0}


def hash_password(password: str) -> str:
    """Hash password using PBKDF2-HMAC-SHA256 with random 16-byte salt."""
    salt = os.urandom(16)
    digest = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, 120_000)
    return f"pbkdf2_sha256${base64.b64encode(salt).decode()}${base64.b64encode(digest).decode()}"


def verify_password(password: str, stored_hash: str) -> bool:
    """Constant-time verification of PBKDF2 password hash."""
    try:
        scheme, salt_b64, digest_b64 = stored_hash.split("$", 2)
        if scheme != "pbkdf2_sha256":
            return False
        salt = base64.b64decode(salt_b64)
        expected = base64.b64decode(digest_b64)
        actual = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, 120_000)
        return hmac.compare_digest(actual, expected)
    except Exception:
        return False


def create_access_token(
    user_id: str,
    email: str,
    role: UserRole,
    name: str,
    settings: Settings,
) -> str:
    now = datetime.now(timezone.utc)
    exp = now + timedelta(minutes=settings.jwt_expire_minutes)
    payload = {
        "sub": user_id,
        "email": email,
        "role": role.value,
        "name": name,
        "iat": int(now.timestamp()),
        "exp": int(exp.timestamp()),
        "iss": "fogsignal-local",
    }
    return jwt.encode(payload, settings.jwt_secret_key, algorithm=settings.jwt_algorithm)


def _get_cognito_jwks(settings: Settings) -> list:
    now = time.time()
    if _jwks_cache["keys"] and (now - _jwks_cache["fetched_at"] < 3600):
        return _jwks_cache["keys"]

    jwks_url = (
        f"https://cognito-idp.{settings.cognito_region}.amazonaws.com/"
        f"{settings.cognito_user_pool_id}/.well-known/jwks.json"
    )
    resp = httpx.get(jwks_url, timeout=5.0)
    resp.raise_for_status()
    keys = resp.json().get("keys", [])
    _jwks_cache["keys"] = keys
    _jwks_cache["fetched_at"] = now
    return keys


def decode_token(token: str, settings: Settings) -> Dict[str, Any]:
    """Verify JWT using Cognito JWKS when configured, otherwise local HS256 secret."""
    if settings.auth_provider == "cognito" and settings.cognito_user_pool_id:
        try:
            header = jwt.get_unverified_header(token)
            kid = header.get("kid")
            keys = _get_cognito_jwks(settings)
            jwk_dict = next((k for k in keys if k.get("kid") == kid), None)
            if not jwk_dict:
                raise HTTPException(
                    status_code=status.HTTP_401_UNAUTHORIZED,
                    detail="Invalid Cognito token key identifier.",
                )
            public_key = jwt.algorithms.RSAAlgorithm.from_jwk(json.dumps(jwk_dict))
            issuer = (
                f"https://cognito-idp.{settings.cognito_region}.amazonaws.com/"
                f"{settings.cognito_user_pool_id}"
            )
            decode_kwargs: Dict[str, Any] = {
                "algorithms": ["RS256"],
                "issuer": issuer,
            }
            if settings.cognito_client_id:
                decode_kwargs["audience"] = settings.cognito_client_id
            else:
                decode_kwargs["options"] = {"verify_aud": False}
            claims = jwt.decode(token, public_key, **decode_kwargs)
            groups = claims.get("cognito:groups", [])
            role = "admin" if "admin" in groups else "user"
            return {
                "userId": claims.get("sub"),
                "email": claims.get("email", ""),
                "name": claims.get("name", claims.get("cognito:username", "User")),
                "role": role,
            }
        except jwt.PyJWTError as exc:
            logger.warning("Cognito JWT verification failed", extra={"extra_data": {"reason": str(exc)}})
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid or expired authentication token.",
            ) from exc

    # Local HS256 JWT verification
    try:
        claims = jwt.decode(
            token,
            settings.jwt_secret_key,
            algorithms=[settings.jwt_algorithm],
        )
        return {
            "userId": claims["sub"],
            "email": claims.get("email", ""),
            "name": claims.get("name", "Community Member"),
            "role": claims.get("role", "user"),
        }
    except jwt.PyJWTError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired authentication token.",
        ) from exc


def get_current_user(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(bearer_scheme),
    settings: Settings = Depends(get_settings),
) -> Dict[str, Any]:
    if not credentials or not credentials.credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required.",
        )
    return decode_token(credentials.credentials, settings)


def get_optional_user(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(bearer_scheme),
    settings: Settings = Depends(get_settings),
) -> Optional[Dict[str, Any]]:
    if not credentials or not credentials.credentials:
        return None
    try:
        return decode_token(credentials.credentials, settings)
    except HTTPException:
        return None


def require_admin(user: Dict[str, Any] = Depends(get_current_user)) -> Dict[str, Any]:
    if user.get("role") != UserRole.ADMIN.value:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Administrator role required for this operation.",
        )
    return user
