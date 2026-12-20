# FogSignal — AI-Powered Winter Road Safety & Fog Intelligence Platform

**Tagline:** *See Through the Fog. Travel Smarter.*  
**Event:** AWS Winter Hacks 2026 (Solo Developer Submission)

---

## 1. Problem Statement
During winter, dense localized fog (such as valley radiation/tule fog and river-corridor mist) creates sudden, dangerous visibility drops on highways and rural roads. Standard weather apps report broad city-level forecasts rather than granular, road-level visibility conditions and emerging hazards.

## 2. Proposed Solution
**FogSignal** is a community-powered, AI-assisted winter road safety intelligence platform. Drivers and communities report road-level visibility, fog intensity, and surface conditions; an explainable AI risk engine computes severity and confidence scores; and an interactive geospatial dashboard alerts commuters to active hotspots.

**Honest Uncertainty Principle:** FogSignal does not claim access to live roadside visibility sensors, does not predict accidents, and does not guarantee that any road or alternative route is safe. Every record clearly identifies its timestamp and data source (`community_report`, `external_weather`, `ai_risk_engine`, `verified_moderator`, or `demo_seed`).

## 3. Main Features
- **Premium SaaS Landing Page (`/`)**: Live interactive map preview, transparent AI explanation, and direct CTAs.
- **Authentication & Demo Mode (`/login`, `/register`)**: Email/password JWT auth, Cognito JWKS support, Role-Based Access Control (`user`, `admin`, `guest`), and one-click Guest Demo access.
- **Interactive Fog Map (`/dashboard/map`)**: Leaflet + OpenStreetMap geospatial map with risk-coded markers, hotspot overlays, risk & age filters, location search, browser geolocation, and rich detail drawer.
- **Community Fog Reporting (`/dashboard/report`)**: Click-on-map coordinate picker, GPS lookup, visibility bands (`< 50m` to `> 500m`), fog intensity, road surface condition, optional validated image upload, rate limiting, duplicate detection, and instant AI risk evaluation.
- **Explainable AI Risk Engine (`/dashboard/risk`)**: Transparent 0–100 scoring (`LOW`, `MODERATE`, `HIGH`, `CRITICAL`) separated from Data Confidence (`Low`, `Medium`, `High`) and Report Reliability, with pluggable Amazon SageMaker and Amazon Bedrock adapters.
- **Route Corridor Awareness (`/dashboard/routes`)**: Straight-line corridor hazard scanner showing nearby reported fog hazards, report ages, and confidence levels with explicit prototype disclaimers.
- **Analytics Dashboard (`/dashboard/analytics`)**: Recharts visualizations (reports over time, risk category & fog intensity distributions, time-of-day windows, geographic concentration) with date range filtering.
- **Smart Alert Center (`/dashboard/notifications`)**: Deduplicated in-app alerts, read/unread tracking, notification preferences, and Amazon SNS dispatch support.
- **Admin Moderation Console (`/dashboard/admin`)**: Server-side RBAC protected report verification, flagging, deletion, user role management, and safety broadcast announcements.

## 4. Technology Stack
- **Frontend:** React 18, Vite, Tailwind CSS, Framer Motion, Lucide React, React Router, Leaflet / React Leaflet, OpenStreetMap, Recharts, Axios, Vitest.
- **Backend:** Python 3.12+ (verified on 3.14), FastAPI, Uvicorn, Pydantic v2, Boto3, PyJWT, Cryptography, Mangum (AWS Lambda adapter), Pytest.
- **Infrastructure:** AWS SAM (`infrastructure/template.yaml`), Amplify (`amplify.yml`).

## 5. AWS Services Integrated
1. **AWS Lambda** (`app.handlers.lambda_handlers.handler`) — Serverless API execution via Mangum + dedicated risk worker handler.
2. **Amazon API Gateway (HTTP API)** — REST endpoints with strict CORS configuration.
3. **Amazon DynamoDB** — 4 tables (`Users`, `Reports`, `RiskAssessments`, `Notifications`) with GSIs and TTL.
4. **AWS Amplify** — Frontend CI/CD build & hosting (`amplify.yml`).
5. **Amazon S3** — Presigned URL image uploads for report attachments (with local fallback).
6. **Amazon Cognito** — User Pool, App Client, Admin group, and RS256 JWKS verification.
7. **AWS IAM** — Least-privilege execution policies (`infrastructure/policies/lambda-least-privilege.json`).
8. **Amazon CloudWatch** — Structured JSON logging (`app/utils/logging_config.py`) and log group retention.
9. **Amazon SNS** — High/Critical hazard alert topic dispatch (`app/services/notification_service.py`).
10. **Amazon SageMaker AI & Bedrock (Optional/Pluggable)** — Configurable inference adapters (`app/ai/providers.py`).

## 6. System Architecture & Database Design
- See [Architecture Documentation](docs/architecture.md) for the Mermaid cloud architecture diagram.
- See [Database Schema Documentation](docs/database-schema.md) for DynamoDB tables, GSIs, TTL, and access patterns.
- See [API Documentation](docs/api-documentation.md) for full endpoint specifications.

## 7. AI Methodology
The baseline risk engine (`backend/app/ai/risk_engine.py`) calculates:
```text
riskScore = clamp(round((visibility + intensity + road + corroboration + weather) * freshnessDecay), 0, 100)
```
- **Thresholds:** `LOW` (0–29), `MODERATE` (30–59), `HIGH` (60–79), `CRITICAL` (80–100).
- **Confidence (`Low` / `Medium` / `High`):** Computed independently from report freshness, independent nearby corroboration, and moderator verification.
- **Reliability:** Penalizes contradictory inputs (e.g., `>500m` visibility with `very_dense` fog) and aging reports.

## 8. Local Development & Installation

### Backend Setup
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```
API docs will be available at `http://127.0.0.1:8000/docs`.

### Frontend Setup
```powershell
cd frontend
npm install
npm run dev
```
Open `http://127.0.0.1:5173`.

### Demo Credentials (Local Demo Mode)
- **Guest Demo:** One-click *"Continue as Guest Demo Driver"* on `/login`
- **Demo Commuter:** `commuter@fogsignal.dev` / `FogSignal2026!`
- **Demo Admin:** `admin@fogsignal.dev` / `AdminSignal2026!`

## 9. Environment Variables
Copy `.env.example` to `.env` for custom local overrides. Never commit `.env` files or AWS credentials.
- Local Demo Mode defaults: `APP_ENV=development`, `USE_MOCK_DATA=true`, `USE_AWS=false`, `AUTH_PROVIDER=local`.
- AWS Production Mode: `APP_ENV=production`, `USE_MOCK_DATA=false`, `USE_AWS=true`, `AUTH_PROVIDER=cognito`.

## 10. AWS Deployment Instructions
See [AWS Deployment Guide](docs/aws-deployment.md) for SAM deployment and Amplify configuration steps.

## 11. Testing Instructions
### Backend Tests (Pytest)
```powershell
cd backend
.\.venv\Scripts\python.exe -m pytest -v
```
### Frontend Tests (Vitest)
```powershell
cd frontend
npm test
```

## 12. Demo Script & Presentation
- [3-Minute Demo Script](docs/demo-script.md)
- [Presentation Outline](docs/presentation-outline.md)

## 13. Future Improvements
- Integration with public Department of Transportation (DOT) roadside visibility sensors / RWIS feeds.
- Turn-by-turn routing provider integration (e.g., Amazon Location Service Route Calculator).
- Offline mobile report queuing and seasonal SageMaker model retraining pipeline.
