# FogSignal REST API Documentation

Base URL (Local): `http://127.0.0.1:8000`
Interactive OpenAPI Docs (FastAPI): `http://127.0.0.1:8000/docs`

All protected routes require `Authorization: Bearer <JWT>`.

## 1. System
- `GET /health` — Returns service health, `demoMode` flag, and configured AWS/AI adapters.

## 2. Authentication (`/auth`)
- `POST /auth/register` — Register a new user (`name`, `email`, `password` >= 8 chars). Returns JWT + user profile.
- `POST /auth/login` — Authenticate with email/password. Returns JWT + user profile.
- `POST /auth/guest` — Obtain a guest demo token (enabled in development/demo mode only).
- `POST /auth/forgot-password` — Initiate password recovery acknowledgement.
- `GET /auth/me` — Fetch authenticated user profile (protected).
- `PUT /auth/me` — Update display name and notification preferences (protected).

## 3. Fog Reports (`/reports`)
- `POST /reports` — Submit a fog report (protected, rate-limited 6/5min, duplicate detection within 1 km / 15 min unless `forceSubmit=true`). Validates coordinates, computes AI risk assessment, and dispatches alerts if HIGH/CRITICAL.
- `GET /reports` — Paginated report list with `riskLevel`, `status`, `maxAgeHours`, `search`, `page`, `pageSize`.
- `GET /reports/{reportId}` — Retrieve a single report.
- `PUT /reports/{reportId}` — Update report (owner or admin only) and recompute risk score.
- `DELETE /reports/{reportId}` — Delete report (owner or admin only).
- `POST /reports/upload-url` — Request S3 presigned PUT URL (or local dev fallback URL) after validating MIME type (`image/jpeg`, `image/png`, `image/webp`) and size (<= 5 MB).

## 4. Risk Intelligence & Route Awareness (`/risk`)
- `GET /risk/overview` — KPI counts, average risk score, and AI safety insights.
- `GET /risk/nearby?lat=&lon=&radiusKm=` — Active hazards within radius sorted by severity & distance.
- `POST /risk/analyze` — Run explainable AI risk scoring on hypothetical or observed parameters.
- `POST /risk/route-awareness` — Inspect reported fog hazards within `corridorRadiusKm` of an origin-destination corridor (includes explicit prototype safety disclaimer).
- `GET /risk/methodology` — Returns transparent scoring formula weights, thresholds, and limitations.

## 5. Map & Hotspots (`/map`)
- `GET /map/reports` — Active map markers filtered by `riskLevel`, `maxAgeHours`, `search`.
- `GET /map/hotspots` — Clustered geographic fog hotspots with report counts and max/avg scores.

## 6. Notifications (`/notifications`)
- `GET /notifications` — List alert history with unread count and SNS status.
- `PUT /notifications/{notificationId}/read` — Mark single notification read (protected).
- `PUT /notifications/read-all` — Mark all notifications read (protected).

## 7. Analytics (`/analytics`)
- `GET /analytics/overview?days=7` — Distributions (fog intensity, risk level, road condition), top locations, and live vs. demo counts.
- `GET /analytics/trends?days=7` — Daily report volume and 3-hour time-of-day distribution.

## 8. Admin Moderation (`/admin`) — Server-Side `role=admin` Required
- `GET /admin/overview` — Platform totals, suspicious/flagged count, and hotspots.
- `GET /admin/reports` — Full moderation report list.
- `PUT /admin/reports/{reportId}/verify` — Mark report moderator-verified and boost confidence.
- `PUT /admin/reports/{reportId}/flag` — Flag suspicious/inconsistent report.
- `DELETE /admin/reports/{reportId}` — Delete inappropriate report.
- `GET /admin/users` — List accounts (password hashes stripped).
- `PUT /admin/users/{userId}/role?role=` — Update user role.
- `POST /admin/announcements` — Broadcast safety announcement notification.
