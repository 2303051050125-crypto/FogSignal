# FogSignal System & AWS Cloud Architecture

## High-Level Architecture

FogSignal uses a decoupled serverless cloud architecture designed for low-latency community reporting, explainable AI risk scoring, and safe local development parity.

```mermaid
flowchart LR
    User["Commuter / Safety Admin Browser"] -->|HTTPS| Amplify["AWS Amplify (React + Vite + Leaflet)"]
    User -->|JWT Auth| Cognito["Amazon Cognito User Pool"]
    Amplify -->|REST + Bearer JWT| APIGW["Amazon API Gateway (HTTP API)"]
    APIGW --> Lambda["AWS Lambda (FastAPI + Mangum)"]
    Lambda --> DDB[("Amazon DynamoDB (4 Tables + GSIs + TTL)")]
    Lambda -->|Presigned URL| S3["Amazon S3 (Report Photos)"]
    Lambda -->|High/Critical Alerts| SNS["Amazon SNS (Topic Dispatch)"]
    Lambda -->|Logs & Metrics| CW["Amazon CloudWatch"]
    Lambda -->|Optional ML Inference| SM["Amazon SageMaker Endpoint"]
    Lambda -->|Optional Narrative| BR["Amazon Bedrock"]
    Lambda -->|Optional Weather Context| Weather["External Weather API (Open-Meteo)"]
```

## Architectural Design Principles

1. **Zero Frontend Credentials**: The React application never embeds AWS access keys or communicates directly with DynamoDB, SNS, or S3 buckets without backend-issued presigned URLs.
2. **Honest Data Provenance**: Every record distinguishes `community_report`, `external_weather`, `ai_risk_engine`, `verified_moderator`, and `demo_seed`.
3. **Repository & Adapter Parity**:
   - Local development (`USE_AWS=false`, `USE_MOCK_DATA=true`): In-memory thread-safe repository with seeded demo corridors, HS256 JWT fallback, local file upload storage, and deterministic risk scoring.
   - AWS deployment (`USE_AWS=true`, `USE_MOCK_DATA=false`): DynamoDB with GSI queries, Cognito RS256 JWKS verification, S3 presigned uploads, SNS topic publishing, and optional SageMaker/Bedrock inference.
