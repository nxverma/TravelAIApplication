# AWS Amplify Hosting Stack

## Overview

The Amplify Stack creates and configures AWS Amplify hosting for the Travel AI Application frontend. AWS Amplify provides a fully managed hosting service with built-in CI/CD, custom domains, SSL certificates, and global CDN distribution.

## Documentation

- **Build Configuration**: See `amplify-build-configuration.md` for detailed build settings
- **Quick Reference**: See `amplify-build-quick-reference.md` for common commands
- **Deployment Guide**: See `amplify-deployment-guide.md` for deployment instructions
- **GitHub Connection**: See `amplify-github-quickstart.md` for repository setup
- **Troubleshooting**: See `amplify-github-troubleshooting.md` for common issues

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                     AWS Amplify App                          │
├─────────────────────────────────────────────────────────────┤
│                                                               │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐      │
│  │   develop    │  │   staging    │  │     main     │      │
│  │   (dev)      │  │  (staging)   │  │ (production) │      │
│  └──────────────┘  └──────────────┘  └──────────────┘      │
│         │                 │                  │               │
│         ▼                 ▼                  ▼               │
│  ┌──────────────────────────────────────────────────┐      │
│  │           CloudFront Distribution                 │      │
│  │         (Global CDN with SSL/TLS)                │      │
│  └──────────────────────────────────────────────────┘      │
│                                                               │
└─────────────────────────────────────────────────────────────┘
```

## Resources Created

### 1. Amplify App

- **Name**: `travel-ai-frontend-{environment}`
- **Platform**: Web (React SPA)
- **Build Framework**: React with Vite
- **Auto Build**: Enabled for dev, manual for staging/production

### 2. IAM Service Role

- **Purpose**: Allows Amplify to access AWS services
- **Permissions**:
  - CloudWatch Logs (for build logs)
  - Additional permissions as needed

### 3. Branch Configuration

Each environment has a dedicated branch:

| Environment | Branch Name | Amplify Stage | Auto Build | PR Preview |
|-------------|-------------|---------------|------------|------------|
| dev         | develop     | DEVELOPMENT   | ✓          | ✓          |
| staging     | staging     | BETA          | ✓          | ✗          |
| production  | main        | PRODUCTION    | ✗          | ✗          |

## Build Configuration

### Build Spec

The Amplify build process follows this specification:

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

### Environment Variables

#### App-Level Variables

- `AMPLIFY_MONOREPO_APP_ROOT`: `frontend` (for monorepo structure)
- `NODE_ENV`: `production` or `development`
- `_LIVE_UPDATES`: Node.js version configuration

#### Branch-Level Variables

- `VITE_ENVIRONMENT`: Current environment (dev/staging/production)
- `VITE_API_URL`: API Gateway endpoint URL
- `VITE_AWS_REGION`: AWS region for the deployment

## Custom Rules

### SPA Routing

Amplify is configured with custom rules to support React Router:

```
Source: </^[^.]+$|\.(?!(css|gif|ico|jpg|js|png|txt|svg|woff|woff2|ttf|map|json)$)([^.]+$)/>
Target: /index.html
Status: 200
```

This ensures all non-file routes are redirected to `index.html` for client-side routing.

## Deployment Process

### Manual Setup (First Time)

1. **Deploy the CDK Stack**:
   ```bash
   cd infrastructure
   npm run build
   cdk deploy TravelAIStack-dev --context stage=dev
   ```

2. **Connect GitHub Repository**:
   - Go to AWS Amplify Console
   - Select the created app
   - Click "Connect branch"
   - Authorize GitHub access
   - Select repository and branch
   - Confirm build settings

3. **Configure Build Settings** (if needed):
   - The build spec is already configured via CDK
   - Environment variables are set automatically
   - Adjust if custom configuration is needed

### Automated Deployment (CI/CD)

Once connected, Amplify automatically:
1. Detects commits to the configured branch
2. Runs the build process
3. Deploys to CloudFront CDN
4. Updates the domain

## Custom Domain Configuration

### Prerequisites

1. Domain registered in Route 53 or external registrar
2. SSL certificate (Amplify provides free SSL)

### Setup Steps

1. **Add Custom Domain** (via Console or CDK):
   ```typescript
   const domain = new amplify.CfnDomain(this, 'Domain', {
     appId: amplifyApp.attrAppId,
     domainName: 'travelai.com',
     subDomainSettings: [
       {
         branchName: 'main',
         prefix: '',
       },
       {
         branchName: 'staging',
         prefix: 'staging',
       },
       {
         branchName: 'develop',
         prefix: 'dev',
       },
     ],
   });
   ```

2. **DNS Configuration**:
   - Amplify provides CNAME records
   - Add records to your DNS provider
   - Wait for DNS propagation (up to 48 hours)

3. **SSL Certificate**:
   - Amplify automatically provisions SSL certificate
   - Certificate is managed by AWS Certificate Manager
   - Auto-renewal is handled by Amplify

## Monitoring

### Build Logs

- Available in Amplify Console
- Also sent to CloudWatch Logs
- Retention: 7 days (configurable)

### Metrics

Amplify provides metrics for:
- Build duration
- Build success/failure rate
- Deployment frequency
- Traffic (via CloudFront)

### Alarms

Consider setting up CloudWatch alarms for:
- Build failures
- High error rates (4xx/5xx)
- Unusual traffic patterns

## Cost Optimization

### Build Minutes

- **Free Tier**: 1,000 build minutes/month
- **Cost**: $0.01 per build minute after free tier
- **Optimization**: 
  - Use build caching
  - Minimize dependencies
  - Optimize build scripts

### Hosting

- **Free Tier**: 15 GB served/month, 5 GB stored
- **Cost**: $0.15 per GB served, $0.023 per GB stored
- **Optimization**:
  - Enable compression
  - Optimize assets (images, fonts)
  - Use code splitting

### Data Transfer

- **CloudFront**: Standard CloudFront pricing
- **Optimization**: Use CloudFront caching effectively

## Troubleshooting

### Build Failures

1. **Check Build Logs**:
   - Go to Amplify Console
   - Select the app and branch
   - View build logs

2. **Common Issues**:
   - Missing environment variables
   - Node.js version mismatch
   - Dependency installation failures
   - Build script errors

3. **Solutions**:
   - Verify environment variables
   - Check `_LIVE_UPDATES` configuration
   - Review `package.json` scripts
   - Test build locally

### Deployment Issues

1. **DNS Not Resolving**:
   - Verify CNAME records
   - Wait for DNS propagation
   - Use `dig` or `nslookup` to check

2. **SSL Certificate Issues**:
   - Verify domain ownership
   - Check certificate status in ACM
   - Ensure DNS records are correct

3. **404 Errors**:
   - Verify custom rules are configured
   - Check build artifacts location
   - Ensure `index.html` exists in dist/

## Security Best Practices

### 1. Access Control

- Use IAM roles with least privilege
- Restrict Amplify Console access
- Enable MFA for AWS accounts

### 2. Environment Variables

- Never commit secrets to repository
- Use AWS Secrets Manager for sensitive data
- Rotate credentials regularly

### 3. Branch Protection

- Require pull request reviews
- Enable branch protection rules
- Use manual approvals for production

### 4. Content Security

- Implement Content Security Policy (CSP)
- Use Subresource Integrity (SRI)
- Enable HTTPS-only access

## Integration with CI/CD

### GitHub Actions Integration

The Amplify app can be triggered from GitHub Actions:

```yaml
- name: Trigger Amplify Build
  run: |
    aws amplify start-job \
      --app-id ${{ secrets.AMPLIFY_APP_ID }} \
      --branch-name ${{ github.ref_name }} \
      --job-type RELEASE
```

### Manual Deployment

Deploy manually using AWS CLI:

```bash
# Start a new deployment
aws amplify start-job \
  --app-id <app-id> \
  --branch-name develop \
  --job-type RELEASE

# Check deployment status
aws amplify get-job \
  --app-id <app-id> \
  --branch-name develop \
  --job-id <job-id>
```

## Outputs

The stack exports the following outputs:

| Output Name | Description | Export Name |
|-------------|-------------|-------------|
| AmplifyAppId | Amplify App ID | `travel-ai-amplify-app-id-{env}` |
| AmplifyAppName | Amplify App Name | `travel-ai-amplify-app-name-{env}` |
| AmplifyDefaultDomain | Default Amplify Domain | `travel-ai-amplify-domain-{env}` |
| AmplifyBranchName | Branch Name | `travel-ai-amplify-branch-{env}` |

## References

- [AWS Amplify Documentation](https://docs.aws.amazon.com/amplify/)
- [Amplify Hosting Guide](https://docs.aws.amazon.com/amplify/latest/userguide/welcome.html)
- [CDK Amplify Construct](https://docs.aws.amazon.com/cdk/api/v2/docs/aws-cdk-lib.aws_amplify-readme.html)
- [Amplify Build Specification](https://docs.aws.amazon.com/amplify/latest/userguide/build-settings.html)

## Next Steps

1. **Task 19.2**: Connect GitHub repository to Amplify
2. **Task 19.3**: Configure build settings and environment variables
3. **Task 19.4**: Set up custom domain (travelai.com)
4. **Task 19.5**: Configure SSL certificate
5. **Task 19.6**: Enable CloudFront CDN optimizations
