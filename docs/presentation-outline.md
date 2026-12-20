# FogSignal Presentation Outline (AWS Winter Hacks 2026)

1. **Title & Hook**: FogSignal — See Through the Fog. Travel Smarter.
2. **The Problem**: Winter radiation/tule fog causes sudden localized visibility drops (<50m) that city-level weather forecasts miss.
3. **Solution Overview**: Community-powered road visibility reporting + Explainable AI Risk Engine + Real-time geospatial intelligence.
4. **Honest AI & Safety Design**: Separating Risk Severity (0–100), Data Confidence (freshness + corroboration), and Report Reliability—never claiming live sensors or guaranteed safe routes.
5. **Live Product Walkthrough**: Interactive Leaflet map, click-to-pin reporting, AI risk breakdown, route corridor scanner, analytics, and admin moderation.
6. **AWS Serverless Architecture**: Amplify → API Gateway → Lambda (Python 3.12 + FastAPI/Mangum) → DynamoDB (4 tables, GSIs, TTL) + S3 + Cognito + SNS + CloudWatch + optional SageMaker/Bedrock.
7. **Security & Production Readiness**: Least-privilege IAM, Cognito JWT verification, rate limiting, duplicate detection, server-side RBAC, automated Pytest & Vitest suites.
8. **Future Roadmap**: DOT roadside camera/RWIS integration, turn-by-turn routing provider API, mobile offline reporting, and SageMaker seasonal model training.
