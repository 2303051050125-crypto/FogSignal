"""Authentication and user profile endpoints (Local JWT + Cognito-ready)."""

from datetime import datetime, timezone
from typing import Any, Dict
import uuid

from fastapi import APIRouter, Depends, HTTPException, status

from app.auth.security import (
    create_access_token,
    get_current_user,
    hash_password,
    verify_password,
)
from app.config.settings import Settings, get_settings
from app.models.schemas import (
    AuthTokenResponse,
    ForgotPasswordRequest,
    NotificationPreferences,
    UpdateProfileRequest,
    UserLoginRequest,
    UserRegisterRequest,
    UserResponse,
    UserRole,
)
from app.repositories.factory import get_repository
from app.utils.logging_config import get_logger

router = APIRouter(prefix="/auth", tags=["Authentication"])
logger = get_logger("fogsignal.api.auth")


def _to_user_response(user: Dict[str, Any]) -> UserResponse:
    return UserResponse(
        userId=user["userId"],
        name=user["name"],
        email=user["email"],
        role=UserRole(user.get("role", "user")),
        createdAt=datetime.fromisoformat(user["createdAt"]),
        notificationPreferences=NotificationPreferences(
            **(user.get("notificationPreferences") or {})
        ),
        isDemoAccount=bool(user.get("isDemoAccount", False)),
    )


@router.post("/register", response_model=AuthTokenResponse, status_code=status.HTTP_201_CREATED)
def register(
    payload: UserRegisterRequest,
    settings: Settings = Depends(get_settings),
) -> AuthTokenResponse:
    repo = get_repository(settings)
    if settings.auth_provider == "cognito" and settings.cognito_client_id:
        import boto3
        from botocore.exceptions import ClientError

        cognito = boto3.client("cognito-idp", region_name=settings.cognito_region)
        try:
            sign_up_res = cognito.sign_up(
                ClientId=settings.cognito_client_id,
                Username=payload.email,
                Password=payload.password,
                UserAttributes=[
                    {"Name": "email", "Value": payload.email},
                    {"Name": "name", "Value": payload.name.strip()},
                ],
            )
            user_id = sign_up_res.get("UserSub") or f"usr_{uuid.uuid4().hex[:12]}"
            now_iso = datetime.now(timezone.utc).isoformat()
            user_record = {
                "userId": user_id,
                "name": payload.name.strip(),
                "email": payload.email,
                "role": UserRole.USER.value,
                "createdAt": now_iso,
                "notificationPreferences": NotificationPreferences().model_dump(),
                "isDemoAccount": False,
            }
            repo.create_user(user_record)
            try:
                auth_res = cognito.initiate_auth(
                    ClientId=settings.cognito_client_id,
                    AuthFlow="USER_PASSWORD_AUTH",
                    AuthParameters={
                        "USERNAME": payload.email,
                        "PASSWORD": payload.password,
                    },
                )
                token = auth_res["AuthenticationResult"]["IdToken"]
            except ClientError:
                # Email verification required before Cognito issues tokens
                raise HTTPException(
                    status_code=status.HTTP_202_ACCEPTED,
                    detail="Account created in Cognito. Please verify your email before signing in.",
                )
            return AuthTokenResponse(
                accessToken=token,
                expiresInMinutes=60,
                user=_to_user_response(user_record),
            )
        except ClientError as exc:
            code = exc.response.get("Error", {}).get("Code", "")
            if code == "UsernameExistsException":
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail="An account with this email already exists.",
                ) from exc
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=exc.response.get("Error", {}).get("Message", "Cognito registration failed."),
            ) from exc

    if repo.get_user_by_email(payload.email):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists.",
        )

    user_id = f"usr_{uuid.uuid4().hex[:12]}"
    now_iso = datetime.now(timezone.utc).isoformat()
    user_record = {
        "userId": user_id,
        "name": payload.name.strip(),
        "email": payload.email,
        "passwordHash": hash_password(payload.password),
        "role": UserRole.USER.value,
        "createdAt": now_iso,
        "notificationPreferences": NotificationPreferences().model_dump(),
        "isDemoAccount": False,
    }
    repo.create_user(user_record)
    token = create_access_token(
        user_id=user_id,
        email=user_record["email"],
        role=UserRole.USER,
        name=user_record["name"],
        settings=settings,
    )
    logger.info("User registered", extra={"extra_data": {"userId": user_id}})
    return AuthTokenResponse(
        accessToken=token,
        expiresInMinutes=settings.jwt_expire_minutes,
        user=_to_user_response(user_record),
    )


@router.post("/login", response_model=AuthTokenResponse)
def login(
    payload: UserLoginRequest,
    settings: Settings = Depends(get_settings),
) -> AuthTokenResponse:
    repo = get_repository(settings)
    if settings.auth_provider == "cognito" and settings.cognito_client_id:
        import boto3
        from botocore.exceptions import ClientError
        from app.auth.security import decode_token

        cognito = boto3.client("cognito-idp", region_name=settings.cognito_region)
        try:
            auth_res = cognito.initiate_auth(
                ClientId=settings.cognito_client_id,
                AuthFlow="USER_PASSWORD_AUTH",
                AuthParameters={
                    "USERNAME": payload.email.strip().lower(),
                    "PASSWORD": payload.password,
                },
            )
            id_token = auth_res["AuthenticationResult"]["IdToken"]
            claims = decode_token(id_token, settings)
            user = repo.get_user_by_id(claims["userId"])
            if not user:
                user = repo.create_user(
                    {
                        "userId": claims["userId"],
                        "name": claims.get("name", "Community Member"),
                        "email": claims.get("email", payload.email.strip().lower()),
                        "role": claims.get("role", UserRole.USER.value),
                        "createdAt": datetime.now(timezone.utc).isoformat(),
                        "notificationPreferences": NotificationPreferences().model_dump(),
                        "isDemoAccount": False,
                    }
                )
            return AuthTokenResponse(
                accessToken=id_token,
                expiresInMinutes=60,
                user=_to_user_response(user),
            )
        except ClientError as exc:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail=exc.response.get("Error", {}).get("Message", "Invalid email or password."),
            ) from exc

    user = repo.get_user_by_email(payload.email)
    if not user or not verify_password(payload.password, user.get("passwordHash", "")):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )
    role = UserRole(user.get("role", "user"))
    token = create_access_token(
        user_id=user["userId"],
        email=user["email"],
        role=role,
        name=user["name"],
        settings=settings,
    )
    return AuthTokenResponse(
        accessToken=token,
        expiresInMinutes=settings.jwt_expire_minutes,
        user=_to_user_response(user),
    )


@router.post("/guest", response_model=AuthTokenResponse)
def guest_demo_login(settings: Settings = Depends(get_settings)) -> AuthTokenResponse:
    """Instant demo/guest access when local demo mode is active."""
    if not settings.is_demo_mode and settings.app_env == "production":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Guest demo access is disabled in production.",
        )
    repo = get_repository(settings)
    guest = repo.get_user_by_id("usr_demo_guest")
    if not guest:
        now_iso = datetime.now(timezone.utc).isoformat()
        guest = repo.create_user(
            {
                "userId": "usr_demo_guest",
                "name": "Guest Driver",
                "email": "guest@fogsignal.dev",
                "passwordHash": hash_password("GuestPass2026!"),
                "role": UserRole.GUEST.value,
                "createdAt": now_iso,
                "notificationPreferences": NotificationPreferences().model_dump(),
                "isDemoAccount": True,
            }
        )
    token = create_access_token(
        user_id=guest["userId"],
        email=guest["email"],
        role=UserRole(guest.get("role", "guest")),
        name=guest["name"],
        settings=settings,
    )
    return AuthTokenResponse(
        accessToken=token,
        expiresInMinutes=settings.jwt_expire_minutes,
        user=_to_user_response(guest),
    )


@router.post("/forgot-password")
def forgot_password(
    payload: ForgotPasswordRequest,
    settings: Settings = Depends(get_settings),
) -> Dict[str, Any]:
    """Local dev password-reset acknowledgement (Cognito handles verification emails in AWS)."""
    return {
        "accepted": True,
        "provider": settings.auth_provider,
        "message": (
            "If an account exists for that email, password recovery instructions have been initiated."
        ),
    }


@router.get("/me", response_model=UserResponse)
def get_me(
    current_user: Dict[str, Any] = Depends(get_current_user),
    settings: Settings = Depends(get_settings),
) -> UserResponse:
    repo = get_repository(settings)
    user = repo.get_user_by_id(current_user["userId"])
    if not user:
        # Handle Cognito federated user first-time profile provisioning
        now_iso = datetime.now(timezone.utc).isoformat()
        user = repo.create_user(
            {
                "userId": current_user["userId"],
                "name": current_user.get("name", "Community Member"),
                "email": current_user.get("email", ""),
                "passwordHash": "",
                "role": current_user.get("role", "user"),
                "createdAt": now_iso,
                "notificationPreferences": NotificationPreferences().model_dump(),
                "isDemoAccount": False,
            }
        )
    return _to_user_response(user)


@router.put("/me", response_model=UserResponse)
def update_me(
    payload: UpdateProfileRequest,
    current_user: Dict[str, Any] = Depends(get_current_user),
    settings: Settings = Depends(get_settings),
) -> UserResponse:
    repo = get_repository(settings)
    updates: Dict[str, Any] = {}
    if payload.name:
        updates["name"] = payload.name.strip()
    if payload.notificationPreferences:
        updates["notificationPreferences"] = payload.notificationPreferences.model_dump()

    updated = repo.update_user(current_user["userId"], updates)
    if not updated:
        raise HTTPException(status_code=404, detail="User profile not found.")
    return _to_user_response(updated)
