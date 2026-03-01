# AWS Amplify GitHub Connection - Troubleshooting Guide

## Quick Diagnostics

Run these commands to diagnose common issues:

```bash
# Set your variables
export AMPLIFY_APP_ID="your-app-id"
export BRANCH_NAME="develop"
export REPO_NAME="your-org/travel-ai-app"

# Check app configuration
echo "=== App Configuration ==="
aws amplify get-app --app-id $AMPLIFY_APP_ID \
  --query 'app.{name:name,repository:repository,platform:platform}' \
  --output table

# Check branch configuration
echo "=== Branch Configuration ==="
aws amplify get-branch --app-id $AMPLIFY_APP_ID --branch-name $BRANCH_NAME \
  --query 'branch.{branch:branchName,autoBuild:enableAutoBuild,stage:stage}' \
  --output table

# Check recent builds
echo "=== Recent Builds ==="
aws amplify list-jobs --app-id $AMPLIFY_APP_ID --branch-name $BRANCH_NAME \
  --max-results 5 \
  --query 'jobSummaries[*].[jobId,status,commitMessage]' \
  --output table

# Check webhook (requires GitHub CLI)
echo "=== GitHub Webhooks ==="
gh api repos/$REPO_NAME/hooks \
  --jq '.[] | select(.config.url | contains("amplify")) | {id, active, events, last_response}'
```

## Issue Categories

### 1. Authorization & Authentication Issues

#### Issue 1.1: "Failed to authorize GitHub"

**Symptoms**:
- Error message: "Failed to authorize GitHub"
- Cannot connect repository in console
- OAuth flow fails

**Diagnosis**:
```bash
# Check if you have repo access
gh repo view $REPO_NAME

# Check your GitHub permissions
gh api user/repos --jq '.[] | select(.full_name=="'$REPO_NAME'") | .permissions'
```

**Solutions**:

**A. Revoke and Re-authorize**:
1. Go to https://github.com/settings/applications
2. Find "AWS Amplify" in Authorized OAuth Apps
3. Click "Revoke"
4. Return to Amplify Console
5. Try authorization again

**B. Check Organization Restrictions**:
```bash
# Check if organization blocks third-party access
gh api orgs/your-org/settings/oauth_application_policy
```

If restricted:
1. Go to GitHub Organization Settings
2. Navigate to "Third-party access"
3. Find "AWS Amplify"
4. Click "Grant access"

**C. Use Personal Access Token Instead**:
```bash
# Create token with repo and admin:repo_hook scopes
# Then use CLI method:
aws amplify update-app \
  --app-id $AMPLIFY_APP_ID \
  --repository https://github.com/$REPO_NAME \
  --access-token $GITHUB_TOKEN
```

#### Issue 1.2: "Invalid credentials" or "Access token expired"

**Symptoms**:
- Builds stop working after some time
- Error: "Invalid credentials"
- Webhook deliveries fail

**Diagnosis**:
```bash
# Check when token was last used
aws amplify get-app --app-id $AMPLIFY_APP_ID \
  --query 'app.updateTime' --output text

# Check webhook recent deliveries
gh api repos/$REPO_NAME/hooks/{hook_id}/deliveries \
  --jq '.[0] | {delivered_at, status_code, status}'
```

**Solutions**:

**A. Refresh OAuth Token**:
1. Go to Amplify Console
2. App Settings → General
3. Click "Reconnect repository"
4. Re-authorize GitHub

**B. Update Personal Access Token**:
```bash
# Create new token
# Store in Secrets Manager
aws secretsmanager update-secret \
  --secret-id travel-ai/github-token \
  --secret-string "ghp_new_token"

# Update Amplify app
aws amplify update-app \
  --app-id $AMPLIFY_APP_ID \
  --access-token ghp_new_token
```

#### Issue 1.3: "Repository not found"

**Symptoms**:
- Error: "Repository not found"
- Cannot see repository in dropdown
- 404 errors when connecting

**Diagnosis**:
```bash
# Verify repository exists and is accessible
gh repo view $REPO_NAME

# Check repository visibility
gh api repos/$REPO_NAME --jq '.private'
```

**Solutions**:

**A. For Private Repositories**:
Ensure OAuth token has `repo` scope (not just `public_repo`)

**B. Check Repository Name**:
```bash
# List all accessible repositories
gh repo list your-org --limit 100 | grep travel-ai
```

**C. Grant Amplify Access**:
If using GitHub App:
1. Go to GitHub Organization Settings
2. Navigate to "Installed GitHub Apps"
3. Find "AWS Amplify"
4. Click "Configure"
5. Add repository to allowed list

### 2. Webhook Issues

#### Issue 2.1: Webhook not created

**Symptoms**:
- Pushes don't trigger builds
- No webhook visible in GitHub settings
- Manual builds work, automatic don't

**Diagnosis**:
```bash
# Check for Amplify webhooks
gh api repos/$REPO_NAME/hooks \
  --jq '.[] | select(.config.url | contains("amplify"))'

# If empty, webhook doesn't exist
```

**Solutions**:

**A. Manually Create Webhook**:
```bash
# Get webhook URL from Amplify
WEBHOOK_URL=$(aws amplify get-webhook \
  --branch-name $BRANCH_NAME \
  --app-id $AMPLIFY_APP_ID \
  --query 'webhook.webhookUrl' \
  --output text)

# Create webhook in GitHub
gh api repos/$REPO_NAME/hooks \
  -X POST \
  -f name='web' \
  -f active=true \
  -f config[url]="$WEBHOOK_URL" \
  -f config[content_type]='json' \
  -f config[insecure_ssl]='0' \
  -f events[]='push'
```

**B. Reconnect Repository**:
1. Go to Amplify Console
2. App Settings → General
3. Click "Disconnect branch"
4. Click "Connect branch" again
5. Webhook should be recreated

#### Issue 2.2: Webhook exists but builds not triggered

**Symptoms**:
- Webhook exists in GitHub
- Pushes don't trigger builds
- Webhook shows delivery failures

**Diagnosis**:
```bash
# Get webhook ID
HOOK_ID=$(gh api repos/$REPO_NAME/hooks \
  --jq '.[] | select(.config.url | contains("amplify")) | .id')

# Check recent deliveries
gh api repos/$REPO_NAME/hooks/$HOOK_ID/deliveries \
  --jq '.[] | {delivered_at, status_code, status, redelivery}'

# Check specific delivery
gh api repos/$REPO_NAME/hooks/$HOOK_ID/deliveries/{delivery_id} \
  --jq '.response'
```

**Solutions**:

**A. Test Webhook**:
```bash
# Trigger test delivery
gh api repos/$REPO_NAME/hooks/$HOOK_ID/test -X POST

# Check if test succeeded
gh api repos/$REPO_NAME/hooks/$HOOK_ID/deliveries \
  --jq '.[0] | {status_code, status}'
```

**B. Check Webhook Configuration**:
```bash
# Verify webhook settings
gh api repos/$REPO_NAME/hooks/$HOOK_ID \
  --jq '{url: .config.url, content_type: .config.content_type, active, events}'

# Should show:
# {
#   "url": "https://webhooks.amplify.us-east-1.amazonaws.com/...",
#   "content_type": "json",
#   "active": true,
#   "events": ["push"]
# }
```

**C. Recreate Webhook**:
```bash
# Delete old webhook
gh api repos/$REPO_NAME/hooks/$HOOK_ID -X DELETE

# Create new webhook (see Issue 2.1 Solution A)
```

#### Issue 2.3: Multiple webhooks triggering duplicate builds

**Symptoms**:
- Single push triggers multiple builds
- Multiple Amplify webhooks in GitHub
- Wasted build minutes

**Diagnosis**:
```bash
# Count Amplify webhooks
gh api repos/$REPO_NAME/hooks \
  --jq '[.[] | select(.config.url | contains("amplify"))] | length'

# Should be 1 per branch
```

**Solutions**:

**A. Remove Duplicate Webhooks**:
```bash
# List all Amplify webhooks with IDs
gh api repos/$REPO_NAME/hooks \
  --jq '.[] | select(.config.url | contains("amplify")) | {id, url: .config.url}'

# Delete duplicates (keep only one per branch)
gh api repos/$REPO_NAME/hooks/{duplicate_hook_id} -X DELETE
```

**B. Verify Branch Configuration**:
```bash
# Ensure each branch has only one webhook
aws amplify list-branches --app-id $AMPLIFY_APP_ID \
  --query 'branches[*].[branchName,enableAutoBuild]' \
  --output table
```

### 3. Build Issues

#### Issue 3.1: Build not triggered on push

**Symptoms**:
- Push to branch doesn't start build
- Webhook delivers successfully
- Auto-build is enabled

**Diagnosis**:
```bash
# Check auto-build setting
aws amplify get-branch \
  --app-id $AMPLIFY_APP_ID \
  --branch-name $BRANCH_NAME \
  --query 'branch.enableAutoBuild' \
  --output text

# Should output: True
```

**Solutions**:

**A. Enable Auto-Build**:
```bash
aws amplify update-branch \
  --app-id $AMPLIFY_APP_ID \
  --branch-name $BRANCH_NAME \
  --enable-auto-build
```

**B. Check Branch Name Match**:
```bash
# Verify branch name in Amplify matches GitHub
aws amplify get-branch \
  --app-id $AMPLIFY_APP_ID \
  --branch-name $BRANCH_NAME \
  --query 'branch.branchName' \
  --output text

# Compare with GitHub branch
git branch -r | grep $BRANCH_NAME
```

**C. Manually Trigger Build**:
```bash
# Force a build to test
aws amplify start-job \
  --app-id $AMPLIFY_APP_ID \
  --branch-name $BRANCH_NAME \
  --job-type RELEASE
```

#### Issue 3.2: Build fails immediately after connection

**Symptoms**:
- First build after connection fails
- Error in "Provision" or "Build" phase
- Local build works fine

**Diagnosis**:
```bash
# Get latest job details
JOB_ID=$(aws amplify list-jobs \
  --app-id $AMPLIFY_APP_ID \
  --branch-name $BRANCH_NAME \
  --max-results 1 \
  --query 'jobSummaries[0].jobId' \
  --output text)

# Get detailed error
aws amplify get-job \
  --app-id $AMPLIFY_APP_ID \
  --branch-name $BRANCH_NAME \
  --job-id $JOB_ID \
  --query 'job.steps[?status==`FAILED`].[stepName,logUrl]' \
  --output table
```

**Solutions**:

**A. Check Build Specification**:
```bash
# Verify build spec in Amplify
aws amplify get-app --app-id $AMPLIFY_APP_ID \
  --query 'app.buildSpec' --output text

# Should match:
# version: 1
# frontend:
#   phases:
#     preBuild:
#       commands:
#         - cd frontend
#         - npm ci
#     build:
#       commands:
#         - npm run build
```

**B. Verify Repository Structure**:
```bash
# Check frontend directory exists
gh api repos/$REPO_NAME/contents/frontend

# Check package.json exists
gh api repos/$REPO_NAME/contents/frontend/package.json
```

**C. Check Environment Variables**:
```bash
# List branch environment variables
aws amplify get-branch \
  --app-id $AMPLIFY_APP_ID \
  --branch-name $BRANCH_NAME \
  --query 'branch.environmentVariables' \
  --output table

# Should include:
# - VITE_ENVIRONMENT
# - VITE_API_URL
# - VITE_AWS_REGION
```

**D. Test Build Locally**:
```bash
cd frontend
npm ci
npm run build

# If this fails, fix the issue before debugging Amplify
```

#### Issue 3.3: Build succeeds but app doesn't load

**Symptoms**:
- Build completes successfully
- Application shows blank page or 404
- Browser console shows errors

**Diagnosis**:
```bash
# Check build artifacts
aws amplify get-job \
  --app-id $AMPLIFY_APP_ID \
  --branch-name $BRANCH_NAME \
  --job-id $JOB_ID \
  --query 'job.steps[?stepName==`BUILD`].artifacts' \
  --output text

# Test the URL
curl -I https://$BRANCH_NAME.{app-id}.amplifyapp.com
```

**Solutions**:

**A. Verify Custom Rules**:
```bash
# Check SPA routing rules
aws amplify get-app --app-id $AMPLIFY_APP_ID \
  --query 'app.customRules' --output json

# Should include rule for SPA routing
```

**B. Check Build Output**:
```bash
# Verify dist directory structure locally
cd frontend
npm run build
ls -la dist/

# Should contain:
# - index.html
# - assets/
# - vite.svg (or other static assets)
```

**C. Check Browser Console**:
Open browser console and look for:
- CORS errors → Check API Gateway CORS settings
- 404 errors → Check custom rules configuration
- API errors → Check VITE_API_URL environment variable

### 4. Permission Issues

#### Issue 4.1: "Access denied" when connecting repository

**Symptoms**:
- Error: "Access denied"
- Cannot select repository
- Authorization succeeds but connection fails

**Diagnosis**:
```bash
# Check IAM permissions for Amplify role
aws iam get-role --role-name travel-ai-amplify-role-dev \
  --query 'Role.AssumeRolePolicyDocument' --output json

# Check if you have Amplify permissions
aws iam simulate-principal-policy \
  --policy-source-arn $(aws sts get-caller-identity --query Arn --output text) \
  --action-names amplify:UpdateApp amplify:CreateBranch \
  --resource-arns "*"
```

**Solutions**:

**A. Add Required IAM Permissions**:
```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": [
        "amplify:*"
      ],
      "Resource": "*"
    }
  ]
}
```

**B. Check Service Role**:
```bash
# Verify Amplify service role exists
aws iam get-role --role-name travel-ai-amplify-role-dev

# If missing, redeploy CDK stack
cd infrastructure
cdk deploy TravelAIStack-dev
```

### 5. Network & Connectivity Issues

#### Issue 5.1: Webhook delivery fails with timeout

**Symptoms**:
- Webhook shows "Timeout" in delivery status
- Builds not triggered
- GitHub shows red X for webhook

**Diagnosis**:
```bash
# Check webhook delivery status
gh api repos/$REPO_NAME/hooks/$HOOK_ID/deliveries \
  --jq '.[0] | {status_code, status, duration}'
```

**Solutions**:

**A. Check AWS Service Health**:
Visit: https://status.aws.amazon.com/
Look for Amplify service issues in your region

**B. Retry Delivery**:
```bash
# Get failed delivery ID
DELIVERY_ID=$(gh api repos/$REPO_NAME/hooks/$HOOK_ID/deliveries \
  --jq '.[0].id')

# Redeliver
gh api repos/$REPO_NAME/hooks/$HOOK_ID/deliveries/$DELIVERY_ID/attempts \
  -X POST
```

**C. Recreate Webhook**:
If timeouts persist, delete and recreate webhook (see Issue 2.1)

## Prevention Best Practices

### 1. Regular Maintenance

```bash
# Weekly: Check webhook health
gh api repos/$REPO_NAME/hooks/$HOOK_ID/deliveries \
  --jq '.[0:10] | .[] | {delivered_at, status_code}'

# Monthly: Rotate access tokens
# Update token in Secrets Manager and Amplify

# Quarterly: Review and clean up old branches
aws amplify list-branches --app-id $AMPLIFY_APP_ID
```

### 2. Monitoring Setup

```bash
# Create CloudWatch alarm for build failures
aws cloudwatch put-metric-alarm \
  --alarm-name amplify-build-failures-$BRANCH_NAME \
  --alarm-description "Alert on Amplify build failures" \
  --metric-name BuildFailures \
  --namespace AWS/Amplify \
  --statistic Sum \
  --period 300 \
  --threshold 1 \
  --comparison-operator GreaterThanThreshold \
  --evaluation-periods 1 \
  --dimensions Name=App,Value=$AMPLIFY_APP_ID Name=Branch,Value=$BRANCH_NAME
```

### 3. Documentation

Keep a record of:
- App IDs for each environment
- Branch names and their purposes
- Token rotation schedule
- Webhook URLs
- Common issues and solutions

## Emergency Procedures

### Complete Reset

If all else fails, perform a complete reset:

```bash
# 1. Disconnect branch
aws amplify delete-branch \
  --app-id $AMPLIFY_APP_ID \
  --branch-name $BRANCH_NAME

# 2. Delete webhook from GitHub
gh api repos/$REPO_NAME/hooks/$HOOK_ID -X DELETE

# 3. Recreate branch
aws amplify create-branch \
  --app-id $AMPLIFY_APP_ID \
  --branch-name $BRANCH_NAME \
  --enable-auto-build \
  --stage DEVELOPMENT

# 4. Reconnect via Console
# Follow Method 1 in TASK-19.2-GITHUB-CONNECTION.md
```

## Getting Help

### AWS Support

```bash
# Create support case
aws support create-case \
  --subject "Amplify GitHub connection issue" \
  --service-code "amplify" \
  --severity-code "normal" \
  --category-code "other" \
  --communication-body "Description of issue..."
```

### Community Resources

- AWS Amplify Discord: https://discord.gg/amplify
- AWS re:Post: https://repost.aws/tags/TA4ckwBfXyR_qy_Ij_Aw-Iqg/aws-amplify
- Stack Overflow: Tag `aws-amplify`

### Internal Escalation

1. Check internal documentation
2. Review recent changes to infrastructure
3. Consult with DevOps team
4. Review CloudWatch logs
5. Contact AWS support if needed

## Diagnostic Script

Save this as `diagnose-amplify-github.sh`:

```bash
#!/bin/bash

# Amplify GitHub Connection Diagnostic Script

set -e

# Configuration
AMPLIFY_APP_ID="${1:-}"
BRANCH_NAME="${2:-develop}"
REPO_NAME="${3:-}"

if [ -z "$AMPLIFY_APP_ID" ] || [ -z "$REPO_NAME" ]; then
  echo "Usage: $0 <amplify-app-id> [branch-name] <repo-name>"
  echo "Example: $0 d123abc456def develop your-org/travel-ai-app"
  exit 1
fi

echo "=== Amplify GitHub Connection Diagnostics ==="
echo "App ID: $AMPLIFY_APP_ID"
echo "Branch: $BRANCH_NAME"
echo "Repository: $REPO_NAME"
echo ""

# Check AWS connectivity
echo "1. Checking AWS connectivity..."
aws sts get-caller-identity > /dev/null && echo "✅ AWS CLI configured" || echo "❌ AWS CLI not configured"
echo ""

# Check Amplify app
echo "2. Checking Amplify app..."
aws amplify get-app --app-id $AMPLIFY_APP_ID > /dev/null && echo "✅ App exists" || echo "❌ App not found"
echo ""

# Check branch
echo "3. Checking branch configuration..."
aws amplify get-branch --app-id $AMPLIFY_APP_ID --branch-name $BRANCH_NAME > /dev/null && echo "✅ Branch exists" || echo "❌ Branch not found"
echo ""

# Check auto-build
echo "4. Checking auto-build setting..."
AUTO_BUILD=$(aws amplify get-branch --app-id $AMPLIFY_APP_ID --branch-name $BRANCH_NAME --query 'branch.enableAutoBuild' --output text)
[ "$AUTO_BUILD" = "True" ] && echo "✅ Auto-build enabled" || echo "⚠️  Auto-build disabled"
echo ""

# Check recent builds
echo "5. Checking recent builds..."
BUILD_COUNT=$(aws amplify list-jobs --app-id $AMPLIFY_APP_ID --branch-name $BRANCH_NAME --max-results 5 --query 'length(jobSummaries)' --output text)
echo "Recent builds: $BUILD_COUNT"
if [ "$BUILD_COUNT" -gt 0 ]; then
  aws amplify list-jobs --app-id $AMPLIFY_APP_ID --branch-name $BRANCH_NAME --max-results 5 --query 'jobSummaries[*].[jobId,status,commitMessage]' --output table
fi
echo ""

# Check GitHub connectivity
echo "6. Checking GitHub connectivity..."
gh auth status > /dev/null 2>&1 && echo "✅ GitHub CLI authenticated" || echo "❌ GitHub CLI not authenticated"
echo ""

# Check repository
echo "7. Checking repository..."
gh repo view $REPO_NAME > /dev/null 2>&1 && echo "✅ Repository accessible" || echo "❌ Repository not accessible"
echo ""

# Check webhooks
echo "8. Checking webhooks..."
WEBHOOK_COUNT=$(gh api repos/$REPO_NAME/hooks --jq '[.[] | select(.config.url | contains("amplify"))] | length')
echo "Amplify webhooks found: $WEBHOOK_COUNT"
if [ "$WEBHOOK_COUNT" -gt 0 ]; then
  gh api repos/$REPO_NAME/hooks --jq '.[] | select(.config.url | contains("amplify")) | {id, active, events, last_response}'
fi
echo ""

echo "=== Diagnostics Complete ==="
echo ""
echo "Next steps:"
echo "- If any checks failed, review the corresponding section in the troubleshooting guide"
echo "- Check detailed logs: aws amplify get-job --app-id $AMPLIFY_APP_ID --branch-name $BRANCH_NAME --job-id <job-id>"
echo "- Review webhook deliveries: gh api repos/$REPO_NAME/hooks/<hook-id>/deliveries"
```

Make it executable:
```bash
chmod +x diagnose-amplify-github.sh
```

Run it:
```bash
./diagnose-amplify-github.sh d123abc456def develop your-org/travel-ai-app
```

## Summary

This troubleshooting guide covers the most common issues when connecting GitHub to AWS Amplify:

1. **Authorization Issues**: OAuth failures, token expiration, permission problems
2. **Webhook Issues**: Missing webhooks, delivery failures, duplicate webhooks
3. **Build Issues**: Builds not triggered, build failures, deployment problems
4. **Permission Issues**: IAM role problems, access denied errors
5. **Network Issues**: Timeouts, connectivity problems

For each issue, the guide provides:
- Symptoms to identify the problem
- Diagnostic commands to investigate
- Step-by-step solutions
- Prevention strategies

Use the diagnostic script for quick health checks and refer to specific sections for detailed troubleshooting.

