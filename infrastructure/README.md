# Travel AI Application - Infrastructure

This directory contains the AWS CDK infrastructure code for the Travel AI Application.

## Prerequisites

- Node.js 18+ and npm
- AWS CLI configured with appropriate credentials
- AWS CDK CLI installed globally: `npm install -g aws-cdk`

## Project Structure

```
infrastructure/
├── bin/
│   └── travel-ai-app.ts       # CDK app entry point
├── lib/
│   └── travel-ai-stack.ts     # Main stack definition
├── test/
│   └── travel-ai-stack.test.ts # Stack tests
├── cdk.json                    # CDK configuration
├── tsconfig.json               # TypeScript configuration
├── jest.config.js              # Jest test configuration
└── package.json                # Dependencies and scripts
```

## Getting Started

### Install Dependencies

```bash
npm install
```

### Build the Project

```bash
npm run build
```

### Run Tests

```bash
npm test
```

### Synthesize CloudFormation Template

```bash
npm run synth
```

This will generate CloudFormation templates in the `cdk.out` directory.

### Deploy to AWS

For development environment:
```bash
npm run deploy
```

For specific environment:
```bash
cdk deploy --context stage=dev
cdk deploy --context stage=staging
cdk deploy --context stage=prod
```

### View Differences

To see what changes will be made:
```bash
npm run diff
```

### Destroy Stack

To remove all resources:
```bash
npm run destroy
```

## Environment Configuration

The infrastructure supports multiple environments (dev, staging, prod). Set the environment using CDK context:

```bash
cdk deploy --context stage=dev
```

## AWS Account Setup

Before deploying, ensure your AWS account is bootstrapped for CDK:

```bash
cdk bootstrap aws://ACCOUNT-NUMBER/REGION
```

## Stack Components

The main `TravelAIStack` will orchestrate the following nested stacks:

- **NetworkStack**: VPC, Subnets, Security Groups
- **AuthStack**: Cognito User Pool, Identity Pool
- **ApiStack**: API Gateway, Lambda Functions
- **DataStack**: DynamoDB Tables, S3 Buckets
- **AIStack**: Amazon Bedrock, Kendra
- **NotificationStack**: SNS, SES, Pinpoint
- **MonitoringStack**: CloudWatch, X-Ray

## Useful CDK Commands

- `npm run build` - Compile TypeScript to JavaScript
- `npm run watch` - Watch for changes and compile
- `npm run test` - Run Jest unit tests
- `npm run cdk deploy` - Deploy stack to AWS
- `npm run cdk diff` - Compare deployed stack with current state
- `npm run cdk synth` - Emit synthesized CloudFormation template
- `npm run cdk destroy` - Remove stack from AWS

## Testing

Unit tests are located in the `test/` directory. Run tests with:

```bash
npm test
```

For test coverage:
```bash
npm test -- --coverage
```

## Security

- All resources are tagged with Project, Environment, and ManagedBy tags
- IAM roles follow least privilege principle
- Secrets are stored in AWS Secrets Manager
- Encryption at rest and in transit is enabled by default

## Cost Optimization

- Lambda functions use ARM64 architecture where possible
- DynamoDB uses on-demand capacity mode
- CloudWatch log retention is set to 30 days
- S3 lifecycle policies for cost optimization

## Support

For issues or questions, please refer to the main project documentation.
