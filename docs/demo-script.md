# FogSignal 3-Minute Hackathon Demo Script

**Target Duration:** ~3 minutes  
**Pre-flight:** Start backend (`uvicorn app.main:app --port 8000`) and frontend (`npm run dev`), open `http://localhost:5173`.

## 0:00–0:25 — Problem & Landing Page
- Show the landing page (`/`): highlight the tagline **"See Through the Fog. Travel Smarter."**
- Point out the live interactive map preview and explain why traditional weather apps miss road-level visibility drops.
- Highlight the **DEMO MODE** label and honest uncertainty philosophy (community reports + AI risk scoring, not fake live road sensors).

## 0:25–0:55 — Quick Entry & Main Dashboard
- Click **Explore Live Map** (or **Sign In** → **Continue as Guest Demo Driver**).
- Show the **Overview Dashboard**: top KPI cards, prominent interactive Leaflet fog map with hotspot rings, AI Safety Insights panel, and priority hazards.

## 0:55–1:40 — Core Journey: Submit a Fog Report & Live AI Scoring
- Click **Report Fog** in the sidebar.
- Click directly on the interactive map to pick coordinates (or click a corridor preset like *I-5 Yolo Causeway*), select `< 50 metres` visibility, `Very dense` fog, and `Slippery` road surface.
- Submit the report and show the instant **Explainable AI Risk Assessment**: Risk Score, Risk Level (`CRITICAL`), separate **Data Confidence** and **Reliability**, contributing factors, and driver precautions.
- Click **View on Live Map** to confirm the new report marker appears immediately on the map.

## 1:40–2:25 — Intelligence, Route Awareness, Notifications & Analytics
- Open **Route Awareness**: scan the *Sacramento (I-5) → Stockton (CA-99)* corridor and show the straight-line corridor hazard overlay and honest prototype disclaimer.
- Open **Risk Intelligence**: adjust inputs in the Risk Scoring Simulator to demonstrate freshness decay and corroboration boosts.
- Open **Notifications** and **Analytics** (Recharts charts with date filtering).

## 2:25–3:00 — Admin Moderation & AWS Architecture
- Briefly demonstrate Admin verification (`admin@fogsignal.dev`) and explain the **AWS SAM** architecture (`infrastructure/template.yaml`): API Gateway HTTP API, Lambda (FastAPI + Mangum), DynamoDB with GSIs & TTL, S3 presigned uploads, Cognito JWT auth, SNS alerts, CloudWatch logs, and pluggable SageMaker inference.
