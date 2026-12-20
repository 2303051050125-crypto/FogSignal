"""Pydantic domain schemas and API contracts for FogSignal."""

from datetime import datetime
from enum import Enum
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field, field_validator


class VisibilityRange(str, Enum):
    LT_50M = "lt_50m"
    M_50_100 = "50_100m"
    M_100_200 = "100_200m"
    M_200_500 = "200_500m"
    GT_500M = "gt_500m"


class FogIntensity(str, Enum):
    LIGHT = "light"
    MODERATE = "moderate"
    DENSE = "dense"
    VERY_DENSE = "very_dense"


class RoadCondition(str, Enum):
    NORMAL = "normal"
    SLIPPERY = "slippery"
    WATERLOGGED = "waterlogged"
    ACCIDENT_REPORTED = "accident_reported"
    OBSTRUCTION_REPORTED = "obstruction_reported"


class RiskLevel(str, Enum):
    LOW = "LOW"
    MODERATE = "MODERATE"
    HIGH = "HIGH"
    CRITICAL = "CRITICAL"


class ConfidenceLevel(str, Enum):
    LOW = "Low"
    MEDIUM = "Medium"
    HIGH = "High"


class DataSourceType(str, Enum):
    COMMUNITY_REPORT = "community_report"
    EXTERNAL_WEATHER = "external_weather"
    AI_RISK_ENGINE = "ai_risk_engine"
    VERIFIED_MODERATOR = "verified_moderator"
    DEMO_SEED = "demo_seed"


class ReportStatus(str, Enum):
    ACTIVE = "active"
    VERIFIED = "verified"
    FLAGGED = "flagged"
    RESOLVED = "resolved"


class UserRole(str, Enum):
    USER = "user"
    ADMIN = "admin"
    GUEST = "guest"


class NotificationPreferences(BaseModel):
    inAppEnabled: bool = True
    snsEmailEnabled: bool = False
    snsEmail: Optional[str] = None
    minRiskLevel: RiskLevel = RiskLevel.HIGH
    radiusKm: float = Field(default=25.0, ge=1.0, le=200.0)


class UserRegisterRequest(BaseModel):
    name: str = Field(..., min_length=2, max_length=80)
    email: str = Field(..., min_length=5, max_length=160)
    password: str = Field(..., min_length=8, max_length=128)

    @field_validator("email")
    @classmethod
    def validate_email(cls, v: str) -> str:
        val = v.strip().lower()
        if "@" not in val or "." not in val.split("@")[-1]:
            raise ValueError("Please provide a valid email address.")
        return val


class UserLoginRequest(BaseModel):
    email: str
    password: str = Field(..., min_length=1)


class ForgotPasswordRequest(BaseModel):
    email: str


class UpdateProfileRequest(BaseModel):
    name: Optional[str] = Field(default=None, min_length=2, max_length=80)
    notificationPreferences: Optional[NotificationPreferences] = None


class UserResponse(BaseModel):
    userId: str
    name: str
    email: str
    role: UserRole
    createdAt: datetime
    notificationPreferences: NotificationPreferences
    isDemoAccount: bool = False


class AuthTokenResponse(BaseModel):
    accessToken: str
    tokenType: str = "bearer"
    expiresInMinutes: int
    user: UserResponse


class FogReportCreate(BaseModel):
    locationName: str = Field(..., min_length=2, max_length=160)
    latitude: float = Field(..., ge=-90.0, le=90.0)
    longitude: float = Field(..., ge=-180.0, le=180.0)
    visibilityRange: VisibilityRange
    fogIntensity: FogIntensity
    roadCondition: RoadCondition = RoadCondition.NORMAL
    description: Optional[str] = Field(default="", max_length=600)
    imageUrl: Optional[str] = Field(default=None, max_length=500)
    forceSubmit: bool = False

    @field_validator("locationName")
    @classmethod
    def clean_location_name(cls, v: str) -> str:
        cleaned = " ".join(v.strip().split())
        if len(cleaned) < 2:
            raise ValueError("Location name must be at least 2 characters.")
        return cleaned


class FogReportUpdate(BaseModel):
    locationName: Optional[str] = Field(default=None, min_length=2, max_length=160)
    visibilityRange: Optional[VisibilityRange] = None
    fogIntensity: Optional[FogIntensity] = None
    roadCondition: Optional[RoadCondition] = None
    description: Optional[str] = Field(default=None, max_length=600)
    status: Optional[ReportStatus] = None


class RiskAnalysisInput(BaseModel):
    visibilityRange: VisibilityRange
    fogIntensity: FogIntensity
    roadCondition: RoadCondition = RoadCondition.NORMAL
    recentReportsCount: int = Field(default=1, ge=0, le=500)
    reportAgeMinutes: float = Field(default=0.0, ge=0.0, le=43200.0)
    latitude: Optional[float] = Field(default=None, ge=-90.0, le=90.0)
    longitude: Optional[float] = Field(default=None, ge=-180.0, le=180.0)
    locationName: Optional[str] = None
    weatherContext: Optional[Dict[str, Any]] = None


class RiskAssessmentResult(BaseModel):
    assessmentId: str
    locationKey: str
    riskScore: int = Field(..., ge=0, le=100)
    riskLevel: RiskLevel
    confidence: ConfidenceLevel
    confidenceScore: float = Field(..., ge=0.0, le=1.0)
    reliabilityScore: float = Field(..., ge=0.0, le=1.0)
    reasons: List[str]
    recommendations: List[str]
    contributingFactors: Dict[str, Any]
    aiProvider: str
    dataSource: DataSourceType = DataSourceType.AI_RISK_ENGINE
    disclaimer: str
    assessmentTimestamp: datetime


class FogReportRecord(BaseModel):
    reportId: str
    userId: str
    reporterName: str = "Community Member"
    locationName: str
    locationKey: str
    latitude: float
    longitude: float
    visibilityRange: VisibilityRange
    fogIntensity: FogIntensity
    roadCondition: RoadCondition
    description: str = ""
    imageUrl: Optional[str] = None
    riskScore: int
    riskLevel: RiskLevel
    confidence: ConfidenceLevel
    confidenceScore: float
    reliabilityScore: float
    supportingReportsCount: int = 1
    reasons: List[str] = Field(default_factory=list)
    recommendations: List[str] = Field(default_factory=list)
    status: ReportStatus = ReportStatus.ACTIVE
    dataSource: DataSourceType = DataSourceType.COMMUNITY_REPORT
    isDemoData: bool = False
    verifiedBy: Optional[str] = None
    createdAt: datetime
    updatedAt: datetime


class PaginatedReportsResponse(BaseModel):
    items: List[FogReportRecord]
    total: int
    page: int
    pageSize: int
    hasMore: bool
    demoMode: bool


class NotificationRecord(BaseModel):
    notificationId: str
    userId: str
    title: str
    message: str
    type: str
    riskLevel: RiskLevel
    locationName: Optional[str] = None
    relatedReportId: Optional[str] = None
    isRead: bool = False
    snsDispatched: bool = False
    isDemoData: bool = False
    createdAt: datetime


class RouteAwarenessRequest(BaseModel):
    originName: str = Field(..., min_length=2, max_length=120)
    originLat: float = Field(..., ge=-90.0, le=90.0)
    originLon: float = Field(..., ge=-180.0, le=180.0)
    destinationName: str = Field(..., min_length=2, max_length=120)
    destinationLat: float = Field(..., ge=-90.0, le=90.0)
    destinationLon: float = Field(..., ge=-180.0, le=180.0)
    corridorRadiusKm: float = Field(default=15.0, ge=1.0, le=100.0)


class PresignedUploadRequest(BaseModel):
    fileName: str = Field(..., min_length=3, max_length=120)
    contentType: str
    fileSizeBytes: int = Field(..., ge=1)


class AdminAnnouncementRequest(BaseModel):
    title: str = Field(..., min_length=3, max_length=120)
    message: str = Field(..., min_length=5, max_length=500)
    riskLevel: RiskLevel = RiskLevel.HIGH
    locationName: Optional[str] = None
