# FogSignal AWS Deployment Guide

## Prerequisites
- AWS Account & IAM user/role with permissions to deploy CloudFormation/SAM stacks (never use root credentials).
- AWS CLI v2 and AWS SAM CLI installed.
- Node.js 20+ (for Amplify frontend build).

## 1. Deploy Backend & Data Infrastructure with AWS SAM

```bash
cd infrastructure
sam build --template-file template.yaml
sam deploy --guided \
  --stack-name fogsignal-prod \
  --capabilities CAPABILITY_IAM \
  --parameter-overrides \
    Environment=production \
    CorsOrigin=https://your-amplify-domain.amplifyapp.com \
    AiProvider=deterministic
```

Record the CloudFormation Stack Outputs:
- `ApiEndpoint`
- `CognitoUserPoolId`
- `CognitoClientId`
- `SnsTopicArn`
- `AttachmentsBucketName`

## 2. Deploy Frontend on AWS Amplify

1. Connect the repository to **AWS Amplify Hosting**.
2. Amplify automatically reads `amplify.yml` at the repository root (`appRoot: frontend`).
3. Set the following Amplify Environment Variables:
   - `VITE_API_BASE_URL` = `<ApiEndpoint output>`
   - `VITE_DEMO_MODE` = `false`
   - `VITE_AUTH_PROVIDER` = `cognito`
   - `VITE_COGNITO_USER_POOL_ID` = `<CognitoUserPoolId>`
   - `VITE_COGNITO_CLIENT_ID` = `<CognitoClientId>`
   - `VITE_COGNITO_REGION` = `<your AWS region>`
4. Update the SAM stack `CorsOrigin` parameter to match your assigned `https://*.amplifyapp.com` domain so production CORS remains strictly scoped.

## 3. Optional SageMaker / Bedrock Integration
- Deploy a SageMaker endpoint accepting JSON `{visibilityRange, fogIntensity, roadCondition, recentReportsCount, reportAgeMinutes}` and returning `{"riskScore": <0-100>}`.
- Redeploy SAM with `AiProvider=sagemaker` and `SageMakerEndpointName=<endpoint-name>`, and grant `sagemaker:InvokeEndpoint` to the Lambda execution role.

## 4. Monitoring & Logs
- Backend structured JSON logs flow automatically to `/aws/lambda/fogsignal-api-production` in Amazon CloudWatch Logs with 14-day retention.
