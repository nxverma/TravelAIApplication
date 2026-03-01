# Infrastructure Deployment Guide

This guide provides comprehensive instructions for deploying the Travel AI infrastructure using AWS CDK.

## Table of Contents

1. [Overview](#overview)
2. [Prerequisites](#prerequisites)
3. [Environment Setup](#environment-setup)
4. [Deployment Process](#deployment-process)
5. [Validation](#validation)
6. [Rollback Procedures](#rollback-procedures)
7. [CI/CD Pipeline](#cicd-pipeline)
8. [Troubleshooting](#troubleshooting)

## Overview

The Travel AI infrastructure is deployed using AWS CDK (Cloud Development Kit) with TypeScript. The deployment process includes:

- Infrastructure as Code (IaC) using CDK
- Multi-environment support (dev, staging, production)
- Automated validation and health checks
- Rollback capabilities
- Deployment artifact management

### Architecture Components

- **Network Stack**: VPC, subnets, security groups
- **Auth Stack**: Cognito User Pool and Identity Pool
- **Data Stack**: DynamoDB tables
- **AI Stack**: Amazon Bedrock configuration
- **API Stack**: API Gateway and Lambda functions
- **Notification Stack**: SNS, SES, Pinpoint
- **Monitoring Stack**: CloudWatch dashboards and alarms

## Prerequisites

### Required Software

1. **Node.js 18+**
   ```bash
   node --version  # Should be 18.x or higher
   ```

2. **AWS CLI v2**
   ```bash
   aws --version  # Should be 2.x
   ```

3. **AWS CDK CLI**
   ```bash
   npm install -g aws-cdk
   cdk --version
   ```

4. **Git**
   ```bash
   git --version
   ```

### AWS Account Setup

1. **AWS Account**: You need an AWS account with appropriate permissions

2. **IAM User/Role**: Create an IAM user or role with the following permissions:
   - CloudFormation (full access)
   - Lambda (full access)
   - API Gateway (full access)
   - DynamoDB (full access)
   - Cognito (full access)
   - IAM (role creation)
   - S3 (CDK assets)
   - CloudWatch (logs and metrics)
   - SNS, SES (notifications)

3. **AWS Credentials**: Configure AWS credentials
   ```bash
   aws configure
   # Enter your AWS Access Key ID
   # Enter your AWS Secret Access Key
   # Enter your default region (e.g., us-east-1)
   # Enter your default output format (json)
   ```

### Project Setup

1. **Clone Repository**
   ```bash
   git clone <repository-url>
   cd travel-ai-application
   ```

2. **Install Dependencies**
   ```bash
   npm install
   cd infrastructure
   npm install
   ```

3. **Build Infrastructure**
   ```bash
   npm run build
   ```

## Environment Setup

### Environment Variables

Set the following environment variables before deployment:

```bash
# Required
export ENVIRONMENT=dev          # dev, staging, or production
export AWS_REGION=us-east-1     # Your AWS region

# Optional
export DEPLOYMENT_TIMEOUT=1800  # Deployment timeout in seconds
export VALIDATION_TIMEOUT=300   # Validation timeout in seconds
```

### Environment Configuration

Edit `infrastructure/cdk.context.json` to configure environment-specific settings:

```json
{
  "environments": {
    "dev": {
      "region": "us-east-1",
      "tags": {
        "Environment": "dev",
        "Project": "TravelAI"
      },
      "config": {
        "enableDetailedMonitoring": false,
        "logRetentionDays": 7
      }
    }
  }
}
```

## Deployment Process

### Step 1: CDK Bootstrap

Bootstrap CDK in your AWS account (one-time setup per account/region):

```bash
cd infrastructure
cdk bootstrap aws://ACCOUNT-ID/REGION
```

Or use the deployment script which checks bootstrap status:

```bash
ENVIRONMENT=dev AWS_REGION=us-east-1 ./scripts/deploy.sh
```

### Step 2: Review Changes

Before deploying, review what will be changed:

```bash
cd infrastructure
npm run diff
```

This shows:
- Resources to be created
- Resources to be modified
- Resources to be deleted (⚠️ breaking changes)

### Step 3: Deploy Infrastructure

#### Option A: Using Deployment Script (Recommended)

```bash
cd infrastructure
ENVIRONMENT=dev AWS_REGION=us-east-1 ./scripts/deploy.sh
```

The script will:
1. Verify AWS credentials
2. Check CDK bootstrap
3. Validate CloudFormation templates
4. Run CDK diff
5. Deploy infrastructure
6. Capture outputs
7. Check for stack drift
8. Generate deployment summary

#### Option B: Using CDK Directly

```bash
cd infrastructure
npm run deploy -- --context environment=dev --context region=us-east-1
```

### Step 4: Validate Deployment

After deployment, validate the infrastructure:

```bash
ENVIRONMENT=dev AWS_REGION=us-east-1 ./scripts/validate-deployment.sh
```

This validates:
- CloudFormation stack status
- Nested stacks
- API Gateway endpoints
- Lambda functions
- DynamoDB tables
- Cognito User Pool

### Step 5: Review Outputs

Check deployment outputs:

```bash
cat infrastructure/cdk-outputs-dev.json
```

Key outputs include:
- API Gateway URL
- Cognito User Pool ID
- DynamoDB table names
- Lambda function ARNs

## Validation

### Automated Validation

The `validate-deployment.sh` script performs comprehensive checks:

```bash
ENVIRONMENT=dev AWS_REGION=us-east-1 ./scripts/validate-deployment.sh
```

### Manual Validation

1. **Check Stack Status**
   ```bash
   aws cloudformation describe-stacks \
     --stack-name TravelAIStack-dev \
     --region us-east-1 \
     --query 'Stacks[0].StackStatus'
   ```

2. **Test API Gateway**
   ```bash
   API_URL=$(cat infrastructure/cdk-outputs-dev.json | jq -r '.[] | .ApiUrl')
   curl $API_URL/health
   ```

3. **Check Lambda Functions**
   ```bash
   aws lambda list-functions \
     --region us-east-1 \
     --query 'Functions[?contains(FunctionName, `TravelAI`)].FunctionName'
   ```

4. **Verify DynamoDB Tables**
   ```bash
   aws dynamodb list-tables \
     --region us-east-1 \
     --query 'TableNames[?contains(@, `TravelAI`)]'
   ```

## Rollback Procedures

### Automatic Rollback

If deployment fails, CloudFormation automatically rolls back. You can also trigger rollback manually:

```bash
ENVIRONMENT=dev AWS_REGION=us-east-1 ./scripts/rollback.sh
```

### Manual Rollback Steps

1. **Check Stack Status**
   ```bash
   aws cloudformation describe-stacks \
     --stack-name TravelAIStack-dev \
     --region us-east-1
   ```

2. **Continue Update Rollback** (if stack is in UPDATE_FAILED state)
   ```bash
   aws cloudformation continue-update-rollback \
     --stack-name TravelAIStack-dev \
     --region us-east-1
   ```

3. **Delete Failed Stack** (if necessary)
   ```bash
   aws cloudformation delete-stack \
     --stack-name TravelAIStack-dev \
     --region us-east-1
   ```

### Rollback to Previous Version

To rollback to a previous working version:

1. Checkout the previous commit
   ```bash
   git log --oneline  # Find the commit hash
   git checkout <commit-hash>
   ```

2. Redeploy
   ```bash
   ENVIRONMENT=dev AWS_REGION=us-east-1 ./scripts/deploy.sh
   ```

## CI/CD Pipeline

### GitHub Actions Workflow

The CI/CD pipeline is defined in `.github/workflows/ci-cd.yml`:

**Workflow Stages:**

1. **Lint & Code Quality**
   - ESLint checks
   - TypeScript type checking
   - CDK validation

2. **Test**
   - Unit tests (frontend, backend, infrastructure)
   - Integration tests
   - Coverage reporting

3. **Build**
   - Build infrastructure (CDK synth)
   - Build frontend

4. **Deploy Dev**
   - Triggered on push to develop/main
   - Automated deployment
   - Validation checks

5. **Deploy Staging**
   - Triggered on push to main
   - Requires dev deployment success
   - Manual approval (optional)

6. **Deploy Production**
   - Triggered on push to main
   - Requires staging deployment success
   - Manual approval (required)

### Triggering Deployments

**Automatic Deployment:**
```bash
git push origin develop  # Deploys to dev
git push origin main     # Deploys to dev, staging, and production
```

**Manual Deployment:**
1. Go to GitHub Actions
2. Select "CI/CD Pipeline" workflow
3. Click "Run workflow"
4. Select environment (dev, staging, production)
5. Click "Run workflow"

### Monitoring Deployments

1. **GitHub Actions UI**
   - View workflow runs
   - Check logs
   - Download artifacts

2. **AWS CloudFormation Console**
   - Monitor stack events
   - View resource changes
   - Check error messages

3. **CloudWatch Logs**
   - Lambda function logs
   - API Gateway logs
   - CDK deployment logs

## Troubleshooting

### Common Issues

#### 1. CDK Bootstrap Not Found

**Error:** `CDKToolkit stack not found`

**Solution:**
```bash
cd infrastructure
cdk bootstrap aws://$(aws sts get-caller-identity --query Account --output text)/us-east-1
```

#### 2. Insufficient Permissions

**Error:** `User is not authorized to perform: cloudformation:CreateStack`

**Solution:**
- Verify IAM permissions
- Ensure user has CloudFormation, Lambda, API Gateway, DynamoDB access
- Check AWS credentials are configured correctly

#### 3. Resource Already Exists

**Error:** `Resource already exists`

**Solution:**
- Check if resources exist from previous deployment
- Delete conflicting resources manually
- Use unique resource names in CDK code

#### 4. Deployment Timeout

**Error:** `Deployment timed out`

**Solution:**
```bash
DEPLOYMENT_TIMEOUT=3600 ./scripts/deploy.sh
```

#### 5. Stack in UPDATE_ROLLBACK_FAILED State

**Error:** `Stack is in UPDATE_ROLLBACK_FAILED state`

**Solution:**
```bash
# Continue rollback
aws cloudformation continue-update-rollback \
  --stack-name TravelAIStack-dev \
  --region us-east-1

# Or delete and recreate
ENVIRONMENT=dev AWS_REGION=us-east-1 ./scripts/rollback.sh
```

#### 6. Breaking Changes Detected

**Warning:** `Resources will be destroyed or replaced`

**Solution:**
- Review CDK diff output carefully
- Backup data if necessary
- Confirm changes before proceeding
- Consider blue-green deployment for zero downtime

### Debug Mode

Enable verbose logging:

```bash
# CDK debug mode
CDK_DEBUG=true npm run deploy

# AWS CLI debug mode
aws cloudformation describe-stacks --stack-name TravelAIStack-dev --debug
```

### Getting Help

1. **Check Logs:**
   - CloudFormation events
   - CloudWatch logs
   - GitHub Actions logs

2. **Review Documentation:**
   - AWS CDK documentation
   - CloudFormation documentation
   - This deployment guide

3. **Contact Support:**
   - Infrastructure team
   - AWS Support (if needed)

## Best Practices

### 1. Environment Isolation

- Use separate AWS accounts for production
- Use different regions for disaster recovery
- Tag all resources with environment

### 2. Deployment Strategy

- Always deploy to dev first
- Test in staging before production
- Use manual approval for production
- Deploy during maintenance windows

### 3. Monitoring

- Set up CloudWatch alarms
- Monitor deployment metrics
- Review logs regularly
- Track deployment history

### 4. Security

- Rotate AWS credentials regularly
- Use IAM roles in CI/CD
- Enable CloudTrail logging
- Encrypt sensitive data

### 5. Backup and Recovery

- Enable DynamoDB point-in-time recovery
- Backup configuration files
- Document rollback procedures
- Test disaster recovery

## Appendix

### Useful Commands

```bash
# List all stacks
aws cloudformation list-stacks --region us-east-1

# Describe stack
aws cloudformation describe-stacks --stack-name TravelAIStack-dev

# View stack events
aws cloudformation describe-stack-events --stack-name TravelAIStack-dev

# Get stack outputs
aws cloudformation describe-stacks \
  --stack-name TravelAIStack-dev \
  --query 'Stacks[0].Outputs'

# Delete stack
aws cloudformation delete-stack --stack-name TravelAIStack-dev

# CDK commands
cdk list                    # List all stacks
cdk synth                   # Synthesize CloudFormation template
cdk diff                    # Show differences
cdk deploy                  # Deploy stack
cdk destroy                 # Destroy stack
```

### Environment Variables Reference

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| ENVIRONMENT | Yes | - | Target environment (dev/staging/production) |
| AWS_REGION | Yes | - | AWS region for deployment |
| DEPLOYMENT_TIMEOUT | No | 1800 | Deployment timeout in seconds |
| VALIDATION_TIMEOUT | No | 300 | Validation timeout in seconds |
| ROLLBACK_TIMEOUT | No | 1800 | Rollback timeout in seconds |
| SKIP_BREAKING_CHANGE_CHECK | No | false | Skip breaking change confirmation |
| DEPLOYMENT_NOTIFICATION_TOPIC | No | - | SNS topic ARN for notifications |

### Resource Naming Convention

Resources are named using the pattern:
```
TravelAI-{Environment}-{ResourceType}-{Identifier}
```

Examples:
- `TravelAI-dev-UserPool`
- `TravelAI-staging-UsersTable`
- `TravelAI-production-ApiGateway`

### Tags

All resources are tagged with:
- `Environment`: dev/staging/production
- `Project`: TravelAI
- `ManagedBy`: CDK
- `CostCenter`: Environment-specific

### Support Contacts

- Infrastructure Team: infrastructure@travelai.com
- DevOps Team: devops@travelai.com
- AWS Support: [AWS Support Center](https://console.aws.amazon.com/support/)
