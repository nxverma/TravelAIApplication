# AWS Amplify GitHub Connection - Quick Start

## 5-Minute Setup Guide

### Prerequisites Checklist

- [ ] Amplify app deployed (Task 19.1 complete)
- [ ] GitHub repository exists with code
- [ ] AWS Console access
- [ ] GitHub repository admin access
- [ ] Branches exist: `develop`, `staging`, `main`

### Quick Setup Steps

#### 1. Get Your Amplify App ID

```bash
aws cloudformation describe-stacks \
  --stack-name TravelAIStack-dev \
  --query 'Stacks[0].Outputs[?OutputKey==`AmplifyAppId`].OutputValue' \
  --output text
```

Save this ID: `________________`

#### 2. Open Amplify Console

```bash
open https://console.aws.amazon.com/amplify/home
```

#### 3. Connect Repository (Console)

1. Click on your app: `travel-ai-frontend-dev`
2. Click **"Connect branch"**
3. Select **"GitHub"**
4. Click **"Authorize AWS Amplify"** (first time only)
5. Select repository: `your-org/travel-ai-app`
6. Select branch: `develop`
7. Verify build settings (should be pre-configured)
8. Click **"Save and deploy"**

#### 4. Wait for Build (3-5 minutes)

Watch the build progress:
- ✅ Provision
- ✅ Build
- ✅ Deploy
- ✅ Verify

#### 5. Test Your App

```bash
# Get the URL from console or:
open https://develop.{your-app-id}.amplifyapp.com
```

### Verification Checklist

- [ ] Build completed successfully
- [ ] Application loads in browser
- [ ] No console errors
- [ ] API calls work
- [ ] Webhook created in GitHub

### Repeat for Other Environments

**Staging**:
- App: `travel-ai-frontend-staging`
- Branch: `staging`

**Production**:
- App: `travel-ai-frontend-production`
- Branch: `main`
- **Note**: Disable auto-build for production

## Common Issues

### Build Fails

```bash
# Check logs
aws amplify list-jobs --app-id {app-id} --branch-name develop --max-results 1

# Test locally
cd frontend && npm ci && npm run build
```

### Webhook Not Working

```bash
# Check webhook exists
gh api repos/your-org/travel-ai-app/hooks | grep amplify
```

### Authorization Failed

1. Go to GitHub Settings → Applications
2. Revoke AWS Amplify
3. Try authorization again

## CLI Alternative (Advanced)

```bash
# Set variables
export AMPLIFY_APP_ID="your-app-id"
export GITHUB_TOKEN="ghp_your_token"
export REPO_URL="https://github.com/your-org/travel-ai-app"

# Connect repository
aws amplify update-app \
  --app-id $AMPLIFY_APP_ID \
  --repository $REPO_URL \
  --access-token $GITHUB_TOKEN

# Trigger build
aws amplify start-job \
  --app-id $AMPLIFY_APP_ID \
  --branch-name develop \
  --job-type RELEASE
```

## Next Steps

- [ ] Task 19.3: Configure build settings
- [ ] Task 19.4: Set up custom domain
- [ ] Task 19.5: Configure SSL certificate
- [ ] Task 19.6: Enable CloudFront CDN

## Need Help?

See detailed documentation: `infrastructure/docs/TASK-19.2-GITHUB-CONNECTION.md`

