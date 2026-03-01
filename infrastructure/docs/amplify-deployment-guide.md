# AWS Amplify Deployment Guide

## Quick Start

This guide walks you through deploying the Travel AI Application frontend to AWS Amplify.

## Prerequisites

- AWS CLI configured with appropriate credentials
- AWS CDK installed (`npm install -g aws-cdk`)
- GitHub repository with the Travel AI Application code
- Node.js 18+ installed

## Step 1: Deploy the Amplify Infrastructure

### Deploy to Development Environment

```bash
cd infrastructure
npm run build
cdk deploy TravelAIStack-dev --context stage=dev
```

### Deploy to Staging Environment

```bash
cdk deploy TravelAIStack-staging --context stage=staging
```

### Deploy to Production Environment

```bash
cdk deploy TravelAIStack-production --context stage=production
```

### Expected Output

After successful deployment, you'll see outputs like:

```
Outputs:
TravelAIStack-dev.AmplifyAppId = d123abc456def
TravelAIStack-dev.AmplifyAppName = travel-ai-frontend-dev
TravelAIStack-dev.AmplifyDefaultDomain = d123abc456def.amplifyapp.com
TravelAIStack-dev.AmplifyBranchName = develop
```

**Save the `AmplifyAppId` - you'll need it for the next steps.**

## Step 2: Connect GitHub Repository

**📚 Detailed Documentation**: See `infrastructure/docs/TASK-19.2-GITHUB-CONNECTION.md` for comprehensive instructions.

**🚀 Quick Start**: See `infrastructure/docs/amplify-github-quickstart.md` for 5-minute setup.

**🔧 Troubleshooting**: See `infrastructure/docs/amplify-github-troubleshooting.md` for common issues.

### Quick Overview

There are three methods to connect your GitHub repository:

1. **AWS Console** (Recommended for first-time setup)
   - Visual interface
   - OAuth authentication
   - Step-by-step wizard

2. **AWS CLI** (For automation)
   - Requires GitHub Personal Access Token
   - Scriptable
   - Good for CI/CD

3. **GitHub Actions** (Full automation)
   - Integrated with existing CI/CD
   - Automatic deployments
   - Best for production workflows

### Quick Console Setup

```bash
# 1. Get your App ID
aws cloudformation describe-stacks \
  --stack-name TravelAIStack-dev \
  --query 'Stacks[0].Outputs[?OutputKey==`AmplifyAppId`].OutputValue' \
  --output text

# 2. Open Amplify Console
open https://console.aws.amazon.com/amplify/home

# 3. Follow the wizard:
#    - Click "Connect branch"
#    - Select "GitHub"
#    - Authorize AWS Amplify
#    - Select repository and branch
#    - Review settings
#    - Click "Save and deploy"
```

### Quick CLI Setup

```bash
# Set variables
export AMPLIFY_APP_ID="your-app-id"
export GITHUB_TOKEN="ghp_your_token"
export REPO_URL="https://github.com/your-org/travel-ai-app"
export BRANCH_NAME="develop"

# Connect and deploy
aws amplify update-app \
  --app-id $AMPLIFY_APP_ID \
  --repository $REPO_URL \
  --access-token $GITHUB_TOKEN

aws amplify start-job \
  --app-id $AMPLIFY_APP_ID \
  --branch-name $BRANCH_NAME \
  --job-type RELEASE
```

**For detailed instructions, authentication setup, troubleshooting, and best practices, see the dedicated documentation files listed above.**

## Step 3: Verify Deployment

### Check Build Status

**Via Console**:
1. Go to AWS Amplify Console
2. Select your app
3. Click on the branch name
4. View build logs and status

**Via CLI**:
```bash
# List recent jobs
aws amplify list-jobs \
  --app-id $AMPLIFY_APP_ID \
  --branch-name $BRANCH_NAME \
  --max-results 5

# Get specific job details
aws amplify get-job \
  --app-id $AMPLIFY_APP_ID \
  --branch-name $BRANCH_NAME \
  --job-id <job-id>
```

### Access the Application

Once the build completes, access your application:

```bash
# Get the default domain
aws amplify get-app --app-id $AMPLIFY_APP_ID \
  --query 'app.defaultDomain' --output text

# Open in browser
open https://$BRANCH_NAME.$DEFAULT_DOMAIN
```

Example URLs:
- Dev: `https://develop.d123abc456def.amplifyapp.com`
- Staging: `https://staging.d123abc456def.amplifyapp.com`
- Production: `https://main.d123abc456def.amplifyapp.com`

## Step 4: Configure Custom Domain (Optional)

### Prerequisites

- Domain registered (e.g., `travelai.com`)
- Access to DNS settings

### Add Custom Domain

**Via Console**:
1. Go to AWS Amplify Console
2. Select your app
3. Click "Domain management" in the left sidebar
4. Click "Add domain"
5. Enter your domain name: `travelai.com`
6. Configure subdomains:
   - `dev.travelai.com` → `develop` branch
   - `staging.travelai.com` → `staging` branch
   - `travelai.com` → `main` branch
7. Click "Configure domain"

**Via CLI**:
```bash
aws amplify create-domain-association \
  --app-id $AMPLIFY_APP_ID \
  --domain-name travelai.com \
  --sub-domain-settings \
    prefix=,branchName=main \
    prefix=staging,branchName=staging \
    prefix=dev,branchName=develop
```

### Update DNS Records

Amplify will provide CNAME records. Add them to your DNS provider:

```
Type: CNAME
Name: dev
Value: <provided-by-amplify>.cloudfront.net
TTL: 300

Type: CNAME
Name: staging
Value: <provided-by-amplify>.cloudfront.net
TTL: 300

Type: CNAME
Name: @
Value: <provided-by-amplify>.cloudfront.net
TTL: 300
```

### Verify SSL Certificate

Amplify automatically provisions SSL certificates. Check status:

```bash
aws amplify get-domain-association \
  --app-id $AMPLIFY_APP_ID \
  --domain-name travelai.com
```

Wait for certificate status to be `AVAILABLE` (can take up to 48 hours for DNS propagation).

## Step 5: Configure Environment Variables

### Add Secrets (if needed)

If your frontend needs additional environment variables:

**Via Console**:
1. Go to AWS Amplify Console
2. Select your app
3. Click on the branch
4. Go to "Environment variables"
5. Add variables (e.g., `VITE_ANALYTICS_ID`)

**Via CLI**:
```bash
aws amplify update-branch \
  --app-id $AMPLIFY_APP_ID \
  --branch-name $BRANCH_NAME \
  --environment-variables \
    VITE_ANALYTICS_ID=UA-123456789 \
    VITE_FEATURE_FLAG=enabled
```

### Redeploy After Changes

```bash
aws amplify start-job \
  --app-id $AMPLIFY_APP_ID \
  --branch-name $BRANCH_NAME \
  --job-type RELEASE
```

## Troubleshooting

### Build Fails

**Check Build Logs**:
```bash
aws amplify get-job \
  --app-id $AMPLIFY_APP_ID \
  --branch-name $BRANCH_NAME \
  --job-id <job-id> \
  --query 'job.steps[*].[stepName,status,logUrl]' \
  --output table
```

**Common Issues**:

1. **Missing Dependencies**:
   - Ensure `frontend/package.json` has all dependencies
   - Check `package-lock.json` is committed

2. **Build Script Error**:
   - Verify `npm run build` works locally
   - Check Node.js version matches (`_LIVE_UPDATES`)

3. **Environment Variables**:
   - Verify all required `VITE_*` variables are set
   - Check variable names (case-sensitive)

### Application Not Loading

**Check CloudFront Distribution**:
```bash
# Get distribution ID
aws amplify get-branch \
  --app-id $AMPLIFY_APP_ID \
  --branch-name $BRANCH_NAME \
  --query 'branch.associatedResources[?resourceType==`CloudFrontDistribution`].resourceArn'
```

**Common Issues**:

1. **404 Errors**:
   - Verify custom rules are configured (check CDK template)
   - Ensure `index.html` exists in `frontend/dist`

2. **Blank Page**:
   - Check browser console for errors
   - Verify API URL is correct (`VITE_API_URL`)

3. **CORS Errors**:
   - Verify API Gateway CORS settings
   - Check `VITE_API_URL` matches API domain

### DNS Not Resolving

**Check DNS Propagation**:
```bash
# Check CNAME record
dig dev.travelai.com CNAME

# Check from different DNS servers
nslookup dev.travelai.com 8.8.8.8
```

**Wait Time**:
- DNS propagation can take up to 48 hours
- SSL certificate provisioning can take up to 24 hours

## Monitoring

### View Metrics

**Via Console**:
1. Go to AWS Amplify Console
2. Select your app
3. Click "Monitoring" tab
4. View:
   - Build success rate
   - Build duration
   - Traffic (requests, data transfer)

**Via CloudWatch**:
```bash
# View build metrics
aws cloudwatch get-metric-statistics \
  --namespace AWS/Amplify \
  --metric-name BuildDuration \
  --dimensions Name=App,Value=$AMPLIFY_APP_ID \
  --start-time $(date -u -d '1 day ago' +%Y-%m-%dT%H:%M:%S) \
  --end-time $(date -u +%Y-%m-%dT%H:%M:%S) \
  --period 3600 \
  --statistics Average
```

### Set Up Alarms

Create CloudWatch alarms for build failures:

```bash
aws cloudwatch put-metric-alarm \
  --alarm-name amplify-build-failures-dev \
  --alarm-description "Alert on Amplify build failures" \
  --metric-name BuildFailures \
  --namespace AWS/Amplify \
  --statistic Sum \
  --period 300 \
  --threshold 1 \
  --comparison-operator GreaterThanThreshold \
  --evaluation-periods 1 \
  --dimensions Name=App,Value=$AMPLIFY_APP_ID
```

## Cost Management

### Monitor Costs

**Build Minutes**:
- Free tier: 1,000 minutes/month
- Cost: $0.01/minute after free tier

**Hosting**:
- Free tier: 15 GB served/month
- Cost: $0.15/GB served after free tier

**View Current Usage**:
```bash
# Via AWS Cost Explorer
aws ce get-cost-and-usage \
  --time-period Start=$(date -d '1 month ago' +%Y-%m-%d),End=$(date +%Y-%m-%d) \
  --granularity MONTHLY \
  --metrics BlendedCost \
  --filter file://amplify-cost-filter.json
```

### Optimize Costs

1. **Enable Build Caching**: Already configured in build spec
2. **Optimize Assets**: Compress images, minify code
3. **Use CloudFront Caching**: Configured automatically by Amplify
4. **Disable Unused Branches**: Delete old feature branches

## Rollback

### Rollback to Previous Deployment

**Via Console**:
1. Go to AWS Amplify Console
2. Select your app and branch
3. Click "Deployments" tab
4. Find the previous successful deployment
5. Click "Redeploy this version"

**Via CLI**:
```bash
# List recent jobs
aws amplify list-jobs \
  --app-id $AMPLIFY_APP_ID \
  --branch-name $BRANCH_NAME \
  --max-results 10

# Redeploy a specific commit
aws amplify start-job \
  --app-id $AMPLIFY_APP_ID \
  --branch-name $BRANCH_NAME \
  --job-type RELEASE \
  --commit-id <previous-commit-sha>
```

## Cleanup

### Delete Amplify App

**Warning**: This will delete all deployments and configurations.

```bash
# Via CDK (recommended)
cdk destroy TravelAIStack-dev

# Via CLI (if needed)
aws amplify delete-app --app-id $AMPLIFY_APP_ID
```

## Next Steps

1. ✅ Deploy infrastructure (Task 19.1)
2. ✅ Connect GitHub repository (Task 19.2)
3. ⏭️ Configure build settings (Task 19.3)
4. ⏭️ Set up custom domain (Task 19.4)
5. ⏭️ Configure SSL certificate (Task 19.5)
6. ⏭️ Enable CloudFront CDN (Task 19.6)

## References

- [AWS Amplify Documentation](https://docs.aws.amazon.com/amplify/)
- [Amplify CLI Reference](https://docs.aws.amazon.com/cli/latest/reference/amplify/)
- [Amplify Build Specification](https://docs.aws.amazon.com/amplify/latest/userguide/build-settings.html)
- [Custom Domain Setup](https://docs.aws.amazon.com/amplify/latest/userguide/custom-domains.html)
