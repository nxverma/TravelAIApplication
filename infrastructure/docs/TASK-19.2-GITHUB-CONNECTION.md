# Task 19.2: Connect GitHub Repository to AWS Amplify

## Overview

This document provides comprehensive instructions for connecting a GitHub repository to AWS Amplify for automated deployments. The connection enables CI/CD workflows where code changes pushed to specific branches automatically trigger builds and deployments.

## Prerequisites

Before connecting your GitHub repository, ensure:

1. ✅ **Amplify App Created**: Task 19.1 completed (Amplify app infrastructure deployed via CDK)
2. ✅ **GitHub Repository**: Repository exists with the Travel AI Application code
3. ✅ **AWS Access**: Appropriate AWS permissions to manage Amplify resources
4. ✅ **GitHub Access**: Repository admin access or appropriate permissions
5. ✅ **Branch Structure**: Branches exist for each environment:
   - `develop` for development environment
   - `staging` for staging environment
   - `main` for production environment

## Connection Methods

There are three primary methods to connect your GitHub repository to Amplify:

| Method | Best For | Complexity | Automation |
|--------|----------|------------|------------|
| AWS Console | First-time setup, visual learners | Low | Manual |
| AWS CLI | Scripting, automation | Medium | Semi-automated |
| GitHub Actions | Full CI/CD integration | High | Fully automated |

## Method 1: AWS Console (Recommended for First-Time Setup)

### Step 1: Get Amplify App Information

First, retrieve your Amplify App ID from the CDK deployment outputs:

```bash
# Get the App ID from CloudFormation outputs
aws cloudformation describe-stacks \
  --stack-name TravelAIStack-dev \
  --query 'Stacks[0].Outputs[?OutputKey==`AmplifyAppId`].OutputValue' \
  --output text
```

Save this App ID - you'll need it throughout the process.

### Step 2: Open AWS Amplify Console

1. Navigate to the AWS Amplify Console:
   ```bash
   # Open in your default browser
   open https://console.aws.amazon.com/amplify/home?region=us-east-1
   ```

2. Or manually:
   - Go to AWS Console
   - Search for "Amplify" in the services search bar
   - Click "AWS Amplify"

### Step 3: Select Your Amplify App

1. In the Amplify Console, you'll see a list of apps
2. Find your app by name:
   - Development: `travel-ai-frontend-dev`
   - Staging: `travel-ai-frontend-staging`
   - Production: `travel-ai-frontend-production`
3. Click on the app name to open its details

### Step 4: Connect Repository

1. **Click "Connect branch"** button (usually prominently displayed)

2. **Select Repository Provider**:
   - Choose "GitHub"
   - Click "Continue"

3. **Authorize AWS Amplify** (First time only):
   - Click "Authorize AWS Amplify"
   - You'll be redirected to GitHub
   - Review the permissions requested:
     - Read access to code
     - Read access to metadata
     - Read and write access to webhooks
   - Click "Authorize aws-amplify-console"
   - You may need to enter your GitHub password or 2FA code

4. **Select Repository**:
   - Choose your GitHub organization (if applicable)
   - Select the repository: `your-org/travel-ai-app`
   - Click "Next"

5. **Select Branch**:
   - Choose the appropriate branch for your environment:
     - Development: `develop`
     - Staging: `staging`
     - Production: `main`
   - Click "Next"

### Step 5: Review Build Settings

The build settings should already be configured via CDK. Verify they match:

```yaml
version: 1
frontend:
  phases:
    preBuild:
      commands:
        - cd frontend
        - npm ci
    build:
      commands:
        - npm run build
  artifacts:
    baseDirectory: frontend/dist
    files:
      - '**/*'
  cache:
    paths:
      - frontend/node_modules/**/*
```

**Important**: Do NOT modify these settings unless necessary. They are managed by CDK.

Click "Next" to continue.

### Step 6: Review and Deploy

1. **Review Configuration**:
   - App name: `travel-ai-frontend-{environment}`
   - Repository: `your-org/travel-ai-app`
   - Branch: `develop` (or appropriate branch)
   - Build settings: Verified above

2. **Environment Variables**:
   - These are already configured via CDK
   - Verify they are present:
     - `VITE_ENVIRONMENT`
     - `VITE_API_URL`
     - `VITE_AWS_REGION`

3. **Click "Save and deploy"**

### Step 7: Monitor First Build

1. You'll be redirected to the build page
2. Watch the build progress through these stages:
   - **Provision**: Setting up build environment (~30 seconds)
   - **Build**: Running npm install and build (~2-4 minutes)
   - **Deploy**: Deploying to CloudFront (~1-2 minutes)
   - **Verify**: Running verification checks (~30 seconds)

3. **Build Logs**: Click on each stage to view detailed logs

4. **Expected Duration**: 3-7 minutes for first build

### Step 8: Verify Deployment

Once the build completes successfully:

1. **Get the URL**:
   - Copy the URL shown in the Amplify Console
   - Format: `https://{branch}.{app-id}.amplifyapp.com`
   - Example: `https://develop.d123abc456def.amplifyapp.com`

2. **Test the Application**:
   ```bash
   # Open in browser
   open https://develop.d123abc456def.amplifyapp.com
   ```

3. **Verify Functionality**:
   - ✅ Application loads without errors
   - ✅ Landing page displays correctly
   - ✅ Navigation works (React Router)
   - ✅ API calls work (check browser console)
   - ✅ Authentication flow works

### Step 9: Configure Webhook (Automatic)

AWS Amplify automatically creates a webhook in your GitHub repository. Verify it:

1. Go to your GitHub repository
2. Click "Settings" → "Webhooks"
3. You should see a webhook with:
   - **Payload URL**: `https://webhooks.amplify.{region}.amazonaws.com/...`
   - **Content type**: `application/json`
   - **Events**: Just the push event
   - **Active**: ✅ Checked

This webhook triggers builds when you push to the connected branch.

## Method 2: AWS CLI with GitHub Personal Access Token

### Step 1: Create GitHub Personal Access Token

1. Go to GitHub Settings → Developer settings → Personal access tokens → Tokens (classic)
2. Click "Generate new token (classic)"
3. Configure the token:
   - **Note**: `AWS Amplify - Travel AI App`
   - **Expiration**: 90 days (or as per your policy)
   - **Scopes**: Select:
     - ✅ `repo` (Full control of private repositories)
     - ✅ `admin:repo_hook` (Full control of repository hooks)
4. Click "Generate token"
5. **IMPORTANT**: Copy the token immediately (you won't see it again)

### Step 2: Store Token Securely

```bash
# Store in AWS Secrets Manager (recommended)
aws secretsmanager create-secret \
  --name travel-ai/github-token \
  --description "GitHub personal access token for Amplify" \
  --secret-string "ghp_your_token_here"

# Or store in environment variable (temporary)
export GITHUB_TOKEN="ghp_your_token_here"
```

### Step 3: Update Amplify App with Repository

```bash
# Set variables
export AMPLIFY_APP_ID="d123abc456def"  # From CDK output
export GITHUB_TOKEN="ghp_your_token_here"  # Your PAT
export REPO_URL="https://github.com/your-org/travel-ai-app"

# Update Amplify app with repository connection
aws amplify update-app \
  --app-id $AMPLIFY_APP_ID \
  --repository $REPO_URL \
  --access-token $GITHUB_TOKEN \
  --oauth-token $GITHUB_TOKEN
```

### Step 4: Trigger First Build

```bash
# Set the branch name based on environment
export BRANCH_NAME="develop"  # or staging/main

# Start the build
aws amplify start-job \
  --app-id $AMPLIFY_APP_ID \
  --branch-name $BRANCH_NAME \
  --job-type RELEASE
```

### Step 5: Monitor Build Progress

```bash
# Get the job ID from the previous command output
export JOB_ID="1"  # Usually starts at 1

# Check build status
aws amplify get-job \
  --app-id $AMPLIFY_APP_ID \
  --branch-name $BRANCH_NAME \
  --job-id $JOB_ID \
  --query 'job.summary.status' \
  --output text

# Watch build logs (requires jq)
aws amplify get-job \
  --app-id $AMPLIFY_APP_ID \
  --branch-name $BRANCH_NAME \
  --job-id $JOB_ID \
  --query 'job.steps[*].[stepName,status,logUrl]' \
  --output table
```

### Step 6: Verify Deployment

```bash
# Get the default domain
DEFAULT_DOMAIN=$(aws amplify get-app \
  --app-id $AMPLIFY_APP_ID \
  --query 'app.defaultDomain' \
  --output text)

# Construct the URL
APP_URL="https://${BRANCH_NAME}.${DEFAULT_DOMAIN}"

echo "Application URL: $APP_URL"

# Open in browser
open $APP_URL
```

## Method 3: GitHub Actions Integration

### Overview

This method integrates Amplify deployments into your existing GitHub Actions CI/CD pipeline. The repository already has GitHub Actions configured (`.github/workflows/ci-cd.yml`).

### Step 1: Add GitHub Secrets

Add these secrets to your GitHub repository:

1. Go to GitHub repository → Settings → Secrets and variables → Actions
2. Click "New repository secret"
3. Add the following secrets:

| Secret Name | Description | How to Get |
|-------------|-------------|------------|
| `AWS_ACCESS_KEY_ID` | AWS access key | IAM user credentials |
| `AWS_SECRET_ACCESS_KEY` | AWS secret key | IAM user credentials |
| `AWS_REGION` | AWS region | `us-east-1` (or your region) |
| `AMPLIFY_APP_ID_DEV` | Dev Amplify App ID | CDK output |
| `AMPLIFY_APP_ID_STAGING` | Staging Amplify App ID | CDK output |
| `AMPLIFY_APP_ID_PROD` | Production Amplify App ID | CDK output |

### Step 2: Update GitHub Actions Workflow

The workflow file `.github/workflows/ci-cd.yml` should include Amplify deployment steps. Add or verify:

```yaml
# Add to .github/workflows/ci-cd.yml

jobs:
  deploy-frontend:
    name: Deploy Frontend to Amplify
    runs-on: ubuntu-latest
    needs: [test-frontend]  # Run after tests pass
    
    steps:
      - name: Checkout code
        uses: actions/checkout@v3
      
      - name: Configure AWS credentials
        uses: aws-actions/configure-aws-credentials@v2
        with:
          aws-access-key-id: ${{ secrets.AWS_ACCESS_KEY_ID }}
          aws-secret-access-key: ${{ secrets.AWS_SECRET_ACCESS_KEY }}
          aws-region: ${{ secrets.AWS_REGION }}
      
      - name: Trigger Amplify build (dev)
        if: github.ref == 'refs/heads/develop'
        run: |
          aws amplify start-job \
            --app-id ${{ secrets.AMPLIFY_APP_ID_DEV }} \
            --branch-name develop \
            --job-type RELEASE
      
      - name: Trigger Amplify build (staging)
        if: github.ref == 'refs/heads/staging'
        run: |
          aws amplify start-job \
            --app-id ${{ secrets.AMPLIFY_APP_ID_STAGING }} \
            --branch-name staging \
            --job-type RELEASE
      
      - name: Trigger Amplify build (production)
        if: github.ref == 'refs/heads/main'
        run: |
          aws amplify start-job \
            --app-id ${{ secrets.AMPLIFY_APP_ID_PROD }} \
            --branch-name main \
            --job-type RELEASE
      
      - name: Wait for deployment
        run: |
          echo "Deployment triggered. Check Amplify Console for status."
```

### Step 3: Test the Workflow

```bash
# Push to trigger the workflow
git add .
git commit -m "feat: trigger Amplify deployment"
git push origin develop

# Or trigger manually via GitHub CLI
gh workflow run ci-cd.yml
```

### Step 4: Monitor in GitHub Actions

1. Go to GitHub repository → Actions tab
2. Click on the running workflow
3. View the "Deploy Frontend to Amplify" job
4. Check logs for deployment status

## Authentication Setup

### GitHub OAuth (Recommended)

When using the AWS Console method, OAuth is the simplest approach:

**Advantages**:
- ✅ No token management required
- ✅ Automatic token refresh
- ✅ Revocable from GitHub settings
- ✅ Scoped to specific repositories

**Setup**:
1. Follow Method 1 (AWS Console) steps above
2. Click "Authorize AWS Amplify" when prompted
3. OAuth token is managed automatically by AWS

### GitHub Personal Access Token (PAT)

When using CLI or automation:

**Advantages**:
- ✅ Works with CLI and scripts
- ✅ Can be stored in Secrets Manager
- ✅ Suitable for CI/CD pipelines

**Disadvantages**:
- ⚠️ Requires manual token rotation
- ⚠️ Broader permissions than OAuth
- ⚠️ Must be stored securely

**Token Permissions Required**:
- `repo` - Full control of private repositories
- `admin:repo_hook` - Full control of repository hooks

**Security Best Practices**:
1. Use fine-grained tokens when possible
2. Set expiration (90 days recommended)
3. Store in AWS Secrets Manager
4. Rotate regularly
5. Revoke immediately if compromised

### GitHub App (Advanced)

For enterprise setups with multiple repositories:

**Advantages**:
- ✅ Fine-grained permissions
- ✅ Organization-level management
- ✅ Better audit logging
- ✅ Automatic token refresh

**Setup** (requires GitHub organization admin):
1. Create GitHub App in organization settings
2. Configure permissions (repository contents, webhooks)
3. Install app on specific repositories
4. Use app credentials with Amplify

## Verification Steps

### 1. Verify Repository Connection

```bash
# Check app configuration
aws amplify get-app \
  --app-id $AMPLIFY_APP_ID \
  --query 'app.repository' \
  --output text

# Expected output: https://github.com/your-org/travel-ai-app
```

### 2. Verify Branch Configuration

```bash
# List all branches
aws amplify list-branches \
  --app-id $AMPLIFY_APP_ID \
  --query 'branches[*].[branchName,stage,enableAutoBuild]' \
  --output table

# Expected output:
# ---------------------------------
# |        ListBranches           |
# +---------+--------------+------+
# | develop | DEVELOPMENT  | True |
# | staging | BETA         | True |
# | main    | PRODUCTION   | True |
# +---------+--------------+------+
```

### 3. Verify Webhook

```bash
# Check GitHub webhook (requires GitHub CLI)
gh api repos/your-org/travel-ai-app/hooks \
  --jq '.[] | select(.config.url | contains("amplify")) | {id, active, events}'

# Expected output:
# {
#   "id": 123456789,
#   "active": true,
#   "events": ["push"]
# }
```

### 4. Test Automatic Deployment

```bash
# Make a small change
echo "# Test deployment" >> README.md
git add README.md
git commit -m "test: verify Amplify auto-deployment"
git push origin develop

# Wait 30 seconds, then check for new build
aws amplify list-jobs \
  --app-id $AMPLIFY_APP_ID \
  --branch-name develop \
  --max-results 1 \
  --query 'jobSummaries[0].[jobId,status,commitMessage]' \
  --output table
```

### 5. Verify Application Accessibility

```bash
# Get the URL
APP_URL=$(aws amplify get-branch \
  --app-id $AMPLIFY_APP_ID \
  --branch-name develop \
  --query 'branch.branchName' \
  --output text)

DEFAULT_DOMAIN=$(aws amplify get-app \
  --app-id $AMPLIFY_APP_ID \
  --query 'app.defaultDomain' \
  --output text)

FULL_URL="https://${APP_URL}.${DEFAULT_DOMAIN}"

# Test HTTP response
curl -I $FULL_URL

# Expected: HTTP/2 200
```

## Troubleshooting

### Issue 1: Authorization Failed

**Symptom**: "Failed to authorize GitHub" or "Invalid credentials"

**Solutions**:

1. **Check GitHub Permissions**:
   ```bash
   # Verify you have admin access to the repository
   gh api repos/your-org/travel-ai-app \
     --jq '.permissions'
   ```

2. **Revoke and Re-authorize**:
   - Go to GitHub Settings → Applications → Authorized OAuth Apps
   - Find "AWS Amplify"
   - Click "Revoke"
   - Try authorization again in Amplify Console

3. **Check Organization Settings**:
   - Go to GitHub Organization Settings → Third-party access
   - Ensure AWS Amplify is not blocked

### Issue 2: Webhook Not Created

**Symptom**: Pushes don't trigger builds

**Solutions**:

1. **Manually Create Webhook**:
   ```bash
   # Get webhook URL from Amplify
   WEBHOOK_URL=$(aws amplify get-webhook \
     --branch-name develop \
     --app-id $AMPLIFY_APP_ID \
     --query 'webhook.webhookUrl' \
     --output text)
   
   # Create webhook in GitHub
   gh api repos/your-org/travel-ai-app/hooks \
     -X POST \
     -f name='web' \
     -f active=true \
     -f config[url]="$WEBHOOK_URL" \
     -f config[content_type]='json' \
     -f events[]='push'
   ```

2. **Check Webhook Status**:
   ```bash
   # List webhooks
   gh api repos/your-org/travel-ai-app/hooks
   
   # Test webhook
   gh api repos/your-org/travel-ai-app/hooks/{hook_id}/test \
     -X POST
   ```

### Issue 3: Build Not Triggered

**Symptom**: Push to branch doesn't start a build

**Solutions**:

1. **Check Auto-Build Setting**:
   ```bash
   aws amplify get-branch \
     --app-id $AMPLIFY_APP_ID \
     --branch-name develop \
     --query 'branch.enableAutoBuild' \
     --output text
   
   # Should output: True
   ```

2. **Enable Auto-Build**:
   ```bash
   aws amplify update-branch \
     --app-id $AMPLIFY_APP_ID \
     --branch-name develop \
     --enable-auto-build
   ```

3. **Manually Trigger Build**:
   ```bash
   aws amplify start-job \
     --app-id $AMPLIFY_APP_ID \
     --branch-name develop \
     --job-type RELEASE
   ```

### Issue 4: Build Fails After Connection

**Symptom**: Build starts but fails during execution

**Solutions**:

1. **Check Build Logs**:
   ```bash
   # Get latest job
   JOB_ID=$(aws amplify list-jobs \
     --app-id $AMPLIFY_APP_ID \
     --branch-name develop \
     --max-results 1 \
     --query 'jobSummaries[0].jobId' \
     --output text)
   
   # Get detailed logs
   aws amplify get-job \
     --app-id $AMPLIFY_APP_ID \
     --branch-name develop \
     --job-id $JOB_ID \
     --query 'job.steps[*].[stepName,status,logUrl]' \
     --output table
   ```

2. **Common Build Issues**:
   - **Missing dependencies**: Check `package.json` and `package-lock.json`
   - **Build script error**: Test `npm run build` locally
   - **Environment variables**: Verify all required `VITE_*` variables are set
   - **Node version**: Check `_LIVE_UPDATES` environment variable

3. **Test Build Locally**:
   ```bash
   cd frontend
   npm ci
   npm run build
   
   # Check output
   ls -la dist/
   ```

### Issue 5: Repository Not Found

**Symptom**: "Repository not found" or "Access denied"

**Solutions**:

1. **Verify Repository URL**:
   ```bash
   # Check repository exists and is accessible
   gh repo view your-org/travel-ai-app
   ```

2. **Check Repository Visibility**:
   - Private repositories require appropriate OAuth scopes
   - Ensure AWS Amplify has access to private repositories

3. **Re-authenticate**:
   - Revoke OAuth authorization
   - Re-authorize with correct permissions

### Issue 6: Multiple Builds Triggered

**Symptom**: Single push triggers multiple builds

**Solutions**:

1. **Check for Duplicate Webhooks**:
   ```bash
   gh api repos/your-org/travel-ai-app/hooks \
     --jq '.[] | select(.config.url | contains("amplify"))'
   ```

2. **Remove Duplicate Webhooks**:
   ```bash
   # Get webhook IDs
   gh api repos/your-org/travel-ai-app/hooks \
     --jq '.[] | select(.config.url | contains("amplify")) | .id'
   
   # Delete duplicates (keep only one)
   gh api repos/your-org/travel-ai-app/hooks/{hook_id} -X DELETE
   ```

## Environment-Specific Configuration

### Development Environment

```bash
# Configuration
ENVIRONMENT=dev
BRANCH=develop
AUTO_BUILD=true
PR_PREVIEW=true
STAGE=DEVELOPMENT

# Connect repository
aws amplify update-branch \
  --app-id $AMPLIFY_APP_ID_DEV \
  --branch-name develop \
  --enable-auto-build \
  --enable-pull-request-preview \
  --stage DEVELOPMENT
```

### Staging Environment

```bash
# Configuration
ENVIRONMENT=staging
BRANCH=staging
AUTO_BUILD=true
PR_PREVIEW=false
STAGE=BETA

# Connect repository
aws amplify update-branch \
  --app-id $AMPLIFY_APP_ID_STAGING \
  --branch-name staging \
  --enable-auto-build \
  --no-enable-pull-request-preview \
  --stage BETA
```

### Production Environment

```bash
# Configuration
ENVIRONMENT=production
BRANCH=main
AUTO_BUILD=false  # Manual deployment for production
PR_PREVIEW=false
STAGE=PRODUCTION

# Connect repository
aws amplify update-branch \
  --app-id $AMPLIFY_APP_ID_PROD \
  --branch-name main \
  --no-enable-auto-build \
  --no-enable-pull-request-preview \
  --stage PRODUCTION
```

**Note**: Production has auto-build disabled for safety. Deployments must be triggered manually or through approved CI/CD pipelines.

## Security Best Practices

### 1. Token Management

- ✅ Store tokens in AWS Secrets Manager
- ✅ Rotate tokens every 90 days
- ✅ Use fine-grained tokens when possible
- ✅ Revoke tokens immediately if compromised
- ❌ Never commit tokens to repository
- ❌ Never log tokens in build output

### 2. Repository Access

- ✅ Use OAuth for console access
- ✅ Limit PAT scope to specific repositories
- ✅ Enable branch protection rules
- ✅ Require pull request reviews
- ❌ Don't use organization-wide tokens
- ❌ Don't share tokens between environments

### 3. Webhook Security

- ✅ Webhooks use HTTPS only
- ✅ Amplify validates webhook signatures
- ✅ Webhooks are scoped to push events only
- ✅ Monitor webhook delivery logs
- ❌ Don't expose webhook URLs publicly
- ❌ Don't disable webhook signature validation

### 4. Build Security

- ✅ Use locked dependency versions (`package-lock.json`)
- ✅ Scan dependencies for vulnerabilities
- ✅ Limit build environment permissions
- ✅ Review build logs for sensitive data
- ❌ Don't install untrusted packages
- ❌ Don't expose secrets in build logs

## Cost Considerations

### Build Minutes

- **Free Tier**: 1,000 build minutes/month
- **Cost**: $0.01/minute after free tier
- **Typical Build**: 3-5 minutes
- **Estimated Monthly Cost**: $1-2 per environment (20 builds)

### Optimization Tips

1. **Enable Build Caching**: Already configured in build spec
2. **Optimize Dependencies**: Remove unused packages
3. **Parallel Builds**: Disable for cost savings
4. **Scheduled Builds**: Avoid unnecessary builds

### Monitoring Costs

```bash
# View build minutes usage
aws amplify list-jobs \
  --app-id $AMPLIFY_APP_ID \
  --branch-name develop \
  --max-results 30 \
  --query 'jobSummaries[*].[startTime,endTime]' \
  --output table

# Calculate total build time (requires jq)
aws amplify list-jobs \
  --app-id $AMPLIFY_APP_ID \
  --branch-name develop \
  --max-results 30 \
  --query 'jobSummaries[*].{start:startTime,end:endTime}' \
  | jq '[.[] | ((.end | fromdateiso8601) - (.start | fromdateiso8601)) / 60] | add'
```

## Next Steps

After successfully connecting the GitHub repository:

1. ✅ **Task 19.2 Complete**: Repository connected and verified
2. ⏭️ **Task 19.3**: Configure build settings (verify/optimize)
3. ⏭️ **Task 19.4**: Set up custom domain (`travelai.com`)
4. ⏭️ **Task 19.5**: Configure SSL certificate
5. ⏭️ **Task 19.6**: Enable CloudFront CDN optimizations

## References

- [AWS Amplify Documentation](https://docs.aws.amazon.com/amplify/)
- [Amplify GitHub Integration](https://docs.aws.amazon.com/amplify/latest/userguide/getting-started.html)
- [GitHub Personal Access Tokens](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/creating-a-personal-access-token)
- [GitHub Webhooks](https://docs.github.com/en/developers/webhooks-and-events/webhooks/about-webhooks)
- [Amplify CLI Reference](https://docs.aws.amazon.com/cli/latest/reference/amplify/)

## Summary

Task 19.2 provides three methods for connecting a GitHub repository to AWS Amplify:

1. **AWS Console**: Best for first-time setup, visual interface, OAuth authentication
2. **AWS CLI**: Best for scripting and automation, requires PAT
3. **GitHub Actions**: Best for full CI/CD integration, automated deployments

Choose the method that best fits your workflow and security requirements. The AWS Console method is recommended for initial setup, with GitHub Actions for ongoing CI/CD automation.

