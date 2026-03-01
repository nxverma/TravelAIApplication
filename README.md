# Travel AI Application

AI-Powered Travel Application with AWS Serverless Architecture

## Project Structure

```
travel-ai-app/
├── frontend/          # React web application
├── backend/           # AWS Lambda functions
├── infrastructure/    # AWS CDK infrastructure code
├── docs/             # Documentation
└── shared/           # Shared types and utilities
```

## Prerequisites

- Node.js 18+ and npm
- AWS CLI configured
- AWS CDK CLI installed (`npm install -g aws-cdk`)
- AWS Account with appropriate permissions

## Quick Start

### 1. Install Dependencies

```bash
npm run install:all
```

### 2. Deploy Infrastructure

```bash
cd infrastructure
npm run deploy
```

### 3. Configure Frontend

Update `frontend/.env` with the deployed API endpoint and Cognito details.

### 4. Run Frontend Locally

```bash
npm run dev:frontend
```

### 5. Run Backend Locally (Optional)

```bash
npm run dev:backend
```

## Architecture

This application uses:
- **Frontend**: React + TypeScript + Vite
- **Backend**: AWS Lambda + API Gateway
- **Database**: DynamoDB
- **AI**: Amazon Bedrock
- **Search**: Amazon Kendra / Pinecone
- **Auth**: AWS Cognito
- **Hosting**: AWS Amplify
- **Notifications**: SNS, SES, Pinpoint

## Development

### Frontend Development
```bash
cd frontend
npm run dev
```

### Backend Development
```bash
cd backend
npm run build
npm run test
```

### Infrastructure Updates
```bash
cd infrastructure
npm run deploy
```

## Testing

```bash
npm test
```

## Deployment

### Production Deployment
```bash
# Deploy infrastructure
cd infrastructure
npm run deploy -- --profile production

# Deploy frontend
cd ../frontend
npm run build
# Upload to S3/Amplify
```

## Environment Variables

### Frontend (.env)
```
VITE_API_ENDPOINT=https://api.example.com
VITE_COGNITO_USER_POOL_ID=us-east-1_xxxxx
VITE_COGNITO_CLIENT_ID=xxxxx
VITE_REGION=us-east-1
```

### Backend (AWS Systems Manager Parameter Store)
```
/travel-app/bedrock-model-id
/travel-app/external-api-keys
/travel-app/pinecone-api-key
```

## Documentation

- [Requirements](./requirements.md)
- [Design](./design.md)
- [Wireframes](./wireframes.md)
- [AWS Architecture](./aws-architecture.md)

## License

MIT
