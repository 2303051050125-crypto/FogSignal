# FogSignal — Phase 2 Quality Audit & AWS Deployment Readiness Report

**Audit Date:** 2026-12-17  
**Auditor:** Senior AWS Cloud Architect & Full-Stack QA Engineer  
**Deployment Status:** Codebase hardened and local demo verified; **not yet deployed to AWS** (`sam` / `aws` CLI and Docker are not installed on the local workstation, and no AWS account credentials are configured here).

---

## 1. Features Verified

### Frontend & Live Browser Audit (Desktop `1280x800` & Mobile `390x844`)
- **Landing Page (`/`)**: Hero ("See Through the Fog. Travel Smarter."), live OpenStreetMap corridor preview, CTAs (`Explore Live Map`, `Report Fog`, `Sign In`), transparent AI methodology section, and zero failed HTTP requests.
- **Authentication & Protected Routes (`/login`, `/register`, `/forgot-password`)**: Unauthenticated access to `/dashboard` redirects to `/login`; one-click **Continue as Guest Demo Driver** signs in via `POST /auth/guest`; Demo Commuter and Demo Admin quick-fill buttons work cleanly.
- **Overview Dashboard (`/dashboard`)**: KPI cards, interactive Leaflet fog map, AI Safety Insights, Priority Hazards, Recent Community Reports, and Recent Alerts all render live API data with explicit `DEMO MODE` / `DEMO SEED` badges.
- **Interactive Fog Map (`/dashboard/map`)**: Risk level filter, report age filter, corridor search, hotspot rings toggle, browser geolocation control, click-marker `ReportDetailPanel` (visibility, risk score, confidence, reliability, data source, safety precautions, owner/admin clear & delete actions).
- **Community Fog Reporting (`/dashboard/report`)**: Click-on-map coordinate picking, GPS lookup, coordinate validation, visibility/intensity/road condition selectors, duplicate detection (`409` with override option), rate limiting (`429`), and immediate AI risk assessment card (`CRITICAL 88/100`) with live map update.
- **Risk Intelligence (`/dashboard/risk`)**: Interactive Risk Scoring Simulator, detected hotspots list, and transparent model assumptions (`GET /risk/methodology`).
- **Route Corridor Awareness (`/dashboard/routes`)**: Straight-line corridor hazard scanner with visible prototype safety disclaimer (`never guarantees route safety`).
- **Analytics (`/dashboard/analytics`)**: 4 Recharts charts (`Reports Over Time`, `Risk Category Distribution`, `Fog Intensity Breakdown`, `Reports by Time of Day`) plus Most Reported Locations and Geographic Concentration with date filtering.
- **Notifications (`/dashboard/notifications`)**: Unread filter, Mark as read, Mark All Read, and Alert Preferences persistence (`PUT /auth/me`).
- **Settings (`/dashboard/settings`)**: Profile update and live Runtime & AWS Adapter Status diagnostics (`GET /health`).
- **Admin Console (`/dashboard/admin`)**: Server-side RBAC (`403` for non-admins), moderation table (`Verify`, `Flag`, `Delete`), user role management, and safety announcement broadcasts.
- **Mobile Responsiveness (`390x844`)**: Zero horizontal overflow, stacked KPI/filter controls, and clean mobile navigation drawer.

### Backend & AI Risk Engine Audit
- **Risk vs. Confidence Separation**: Verified via unit tests (`test_single_unverified_critical_report_does_not_get_high_confidence`) that a single unverified report with `<50m` visibility, `very_dense` fog, and `accident_reported` produces `CRITICAL` risk (`>= 80`) while retaining **`ConfidenceLevel.LOW`** (`0.42 < 0.45`). High confidence requires corroboration and/or moderator verification, and stale reports decay both severity and confidence.
- **Validation & Security**: Coordinate bounds (`-90..90`, `-180..180`), duplicate report detection (`1 km` / `15 min`), sliding-window rate limiting (`6 / 5 min`), report ownership checks (`403`), admin RBAC enforcement (`403`), and image upload MIME/size validation (`JPEG/PNG/WebP <= 5 MB`).
- **AWS Lambda / Mangum Compatibility**: Verified `app.handlers.lambda_handlers.handler` processes an API Gateway HTTP API v2 event (`GET /health`) and returns HTTP `200`.

---

## 2. Bugs Discovered & Fixed

| Area | Bug Discovered | Fix Applied |
| :--- | :--- | :--- |
| **Map Basemap Tiles** | CARTO `dark_all` tile URL rendered `"API KEY REQUIRED"` watermarks across all map views. | Switched `FogMap.jsx` to free OpenStreetMap tiles (`tile.openstreetmap.org`) with a CSS dark-geospatial filter in `index.css`. |
| **Mobile & Desktop Z-Index** | Leaflet map legend (`z-[400]`) bled above the navigation drawer (`z-40`), obscuring nav links and `Sign out`. | Isolated `FogMap` stacking context (`isolate z-0`) and raised `DashboardLayout` sidebar to `z-50`, backdrop to `z-40`, header to `z-30`. |
| **Map Viewport Snap UX** | Passing a fresh `[lat, lon]` array literal on parent re-render caused `MapViewportController` to snap the map back when selecting a marker. | Tracked primitive `lat`, `lon`, `zoom` in a `useRef` so `map.setView` runs only on actual viewport changes. |
| **Header & Admin Table Layout** | At `1280x800`, header controls squeezed the search bar/select dropdown and `AdminPage` clipped rightmost action buttons horizontally. | Added `shrink-0` / `whitespace-nowrap` / `w-auto` header constraints and constrained `AdminPage` location cell width with clean `overflow-x-auto`. |
| **Alert Message Formatting** | Generated alert messages displayed raw enum `Visibility: lt_50m.` instead of human-readable text. | Added `VISIBILITY_DISPLAY` mapping in `report_service.py` so alerts read `Visibility: < 50m.` |
| **Cognito Auth Parity** | `auth_routes.py` `/register` and `/login` only issued local HS256 JWTs even when `AUTH_PROVIDER=cognito`, which would fail RS256 JWKS verification in AWS. | Wired `auth_routes.py` `/register` and `/login` to `boto3.client("cognito-idp")` (`sign_up`, `initiate_auth`) when `AUTH_PROVIDER=cognito`. |
| **Private S3 Image Access** | `storage_service.py` returned a direct S3 URL while `AttachmentsBucket` blocks all public access (`403 Access Denied` on `<img>`). | Stored `/reports/attachment/{object_key}` and added `GET /reports/attachment/{object_key:path}` issuing short-lived S3 presigned GET redirects; prefixed relative URLs with `API_BASE_URL` in `api.js`. |
| **Admin Verify Consistency** | `admin_verify_report` added a flat `+0.2` confidence boost without applying freshness/corroboration rules. | Updated `admin_verify_report` to recompute via `get_risk_provider(settings).analyze(..., is_verified=True)`. |
| **Lambda Packaging Hygiene** | `backend/requirements.txt` included `pytest` and `CodeUri: ../backend/` lacked `.samignore` to exclude `.venv/`, `tests/`, and `local_uploads/`. | Moved `pytest` to `backend/requirements-dev.txt` and added `backend/.samignore`. |
| **Frontend Error Handling** | `SettingsPage.jsx`, `NotificationsPage.jsx`, and `AdminPage.jsx` lacked `try/catch` UI error feedback on mutations. | Added `try/catch` error banners across all three pages. |

---

## 3. Security Findings & Hardening

- **Secrets & Repo Hygiene**: Confirmed zero `.env` files exist in the repository and zero AWS access keys (`AKIA*`, `AWS_SECRET*`) exist in `frontend/src/`.
- **Least-Privilege IAM (`infrastructure/template.yaml`)**:
  - Replaced `S3CrudPolicy` on `FogSignalApiFunction` with scoped `s3:PutObject` and `s3:GetObject` on `${AttachmentsBucket.Arn}/reports/*`.
  - Added conditional `sagemaker:InvokeEndpoint` and `bedrock:InvokeModel` IAM statements gated by `UseSageMaker` and `UseBedrock` CloudFormation conditions.
- **CORS Alignment**: Set `allow_credentials=False` in `backend/app/main.py` to match API Gateway HTTP API `CorsConfiguration` (bearer tokens are passed in `Authorization` headers, not cookies) and restricted `AllowOrigins` to the parameterized `CorsOrigin` (never `*` in production).
- **API Gateway Throttling**: Added `DefaultRouteSettings` (`ThrottlingBurstLimit: 50`, `ThrottlingRateLimit: 25`) to `FogSignalHttpApi` to complement per-container rate limiting.
- **Remaining Operational Note (Non-Blocking for MVP)**:
  - `DynamoDBRepository.mark_notification_read` updates `isRead` directly on broadcast (`userId="ALL"`) notification items; for multi-tenant per-user read tracking on broadcast alerts in production, introduce a per-user `NotificationReads` table or composite `userId#notificationId` key.
  - `DynamoDBRepository.list_users` uses `users_table.scan(Limit=200)` (admin-only route); add an `entityPartition-createdAt-index` GSI on `UsersTable` if user counts exceed 200.

---

## 4. AWS Deployment Compatibility & Blockers

### Compatibility Verified
- **Lambda Runtime**: `python3.12` (`x86_64`) configured in `infrastructure/template.yaml`.
- **Handler & ASGI Adapter**: `app.handlers.lambda_handlers.handler` wraps FastAPI via `mangum>=0.19.0` (`lifespan="off"`).
- **DynamoDB Schema**: 4 tables (`UsersTable`, `ReportsTable`, `RiskAssessmentsTable`, `NotificationsTable`) with GSIs (`email-index`, `status-createdAt-index`, `entityPartition-createdAt-index`, `locationKey-createdAt-index`, `entityPartition-timestamp-index`, `userId-createdAt-index`) and `expiresAt` TTL enabled on Assessments and Notifications.
- **CloudWatch Logs**: Explicit `AWS::Logs::LogGroup` (`/aws/lambda/fogsignal-api-${Environment}`, 14-day retention) wired to Lambda `LoggingConfig` with structured JSON logs (`app/utils/logging_config.py`).

### Deployment Blockers on Current Workstation
1. **AWS SAM CLI (`sam`) and AWS CLI (`aws`) Not Installed**: Neither binary is installed or on `PATH` on this Windows machine, so `sam validate` and `sam build` could not be executed locally.
2. **Docker Not Installed (Windows Build Consideration)**: `requirements.txt` includes binary-wheel packages (`pydantic-core`, `cryptography`). Building on Windows without Docker (`sam build --use-container`) would pull `win_amd64` wheels instead of Amazon Linux `manylinux_x86_64` wheels for Lambda `python3.12`.
3. **No AWS Credentials Configured**: AWS IAM user/SSO credentials for the target account are required before deploying.

---

## 5. Required AWS Configuration

1. Install **AWS CLI v2**, **AWS SAM CLI**, and **Docker Desktop** (or run `sam build` inside Linux/WSL2/CI).
2. Configure non-root IAM deployment credentials (`aws configure` or `aws sso login`).
3. Set `CorsOrigin` parameter to your assigned **AWS Amplify** domain (e.g., `https://main.<app-id>.amplifyapp.com`).
4. In AWS Amplify Hosting environment variables, configure:
   - `VITE_API_BASE_URL` = `<ApiEndpoint output from SAM>`
   - `VITE_DEMO_MODE` = `false`
   - `VITE_AUTH_PROVIDER` = `cognito`
   - `VITE_COGNITO_USER_POOL_ID` = `<CognitoUserPoolId output>`
   - `VITE_COGNITO_CLIENT_ID` = `<CognitoClientId output>`
   - `VITE_COGNITO_REGION` = `<your deployment region>`

---

## 6. Exact Next Commands for Deployment

```powershell
# 1. Validate the SAM template
cd infrastructure
sam validate --template-file template.yaml --lint

# 2. Build Lambda artifact inside Linux container (required on Windows for manylinux python3.12 wheels)
sam build --template-file template.yaml --use-container

# 3. Deploy to AWS (after AWS credentials are configured)
sam deploy --guided `
  --stack-name fogsignal-prod `
  --capabilities CAPABILITY_IAM `
  --parameter-overrides Environment=production CorsOrigin=https://your-amplify-domain.amplifyapp.com AiProvider=deterministic
```
