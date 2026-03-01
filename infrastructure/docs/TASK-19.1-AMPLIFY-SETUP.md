# Task 19.1: AWS Amplify App Creation - Summary

## Overview

Created AWS Amplify hosting infrastructure for the Travel AI Application frontend using AWS CDK. The Amplify app provides fully managed hosting with built-in CI/CD, custom domains, SSL certificates, and global CDN distribution.

## What Was Created

### 1. Amplify Stack (`infrastructure/lib/amplify-stack.ts`)

A new CDK nested stack that creates:
- **Amplify App**: React SPA hosting platform
- **IAM Service Role**: Permissions for Amplify to access AWS services
- **Branch Configuration**: Environment-specific branches (develop, staging, main)
- **Build Specification**: Automated build process for Vite + React
- **Custom Rules**: SPA routing support for React Router
- **Environment Variables**: Build-time and runtime configuration

### 2. Test Suite (`infrastructure/test/amplify-stack.test.ts`)

Comprehensive unit tests covering:
- Amplify app creation and configuration
- IAM role setup
- Branch configuration for all environments
- Custom routing rules
- Environment variables
- Build specifications
- CloudFormation outputs

### 3. Documentation

- **`amplify-stack.md`**: Complete technical documentation
- **`TASK-19.1-AMPLIFY-SETUP.md`**: This setup summary

## Key Features

### Multi-Environment Support

| Environment | Branch | Amplify Stage | Auto Build | PR Preview | Domain |
|-------------|--------|---------------|------------|------------|--------|
| Development | develop | DEVELOPMENT | ✓ | ✓ | dev.travelai.com |
| Staging | staging | BETA | ✓ | ✗ | staging.travelai.com |
| Production | main | PRODUCTION | ✗ | ✗ | travelai.com |

### Build Configuration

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

**App-Level**:
- `AMPLIFY_MONOREPO_APP_ROOT`: `frontend`
- `NODE_ENV`: `production` or `development`
- `_LIVE_UPDATES`: Node.js 18 configuration

**Branch-Level**:
- `VITE_ENVIRONMENT`: Current environment
- `VITE_API_URL`: API Gateway endpoint
- `VITE_AWS_REGION`: AWS region

### SPA Routing Support

Custom rule configured to redirect all non-file routes to `index.html`:
```
Source: </^[^.]+$|\.(?!(css|gif|ico|jpg|js|png|txt|svg|woff|woff2|ttf|map|json)$)([^.]+$)/>
Target: /index.html
Status: 200
```

## Deployment Instructions

### Step 1: Deploy the CDK Stack

```bash
cd infrastructure
npm run build
cdk deploy TravelAIStack-dev --context stage=dev
```

This creates the Amplify app in AWS but does not connect it to a repository yet.

### Step 2: Get Amplify App ID

After deployment, note the output:
```
Outputs:
TravelAIStack-dev.AmplifyAppId = d123abc456def
TravelAIStack-dev.AmplifyDefaultDomain = d123abc456def.amplifyapp.com
```

### Step 3: Connect GitHub Repository (Manual)

**Option A: Via AWS Console**
1. Go to AWS Amplify Console
2. Select the created app (`travel-ai-frontend-dev`)
3. Click "Connect branch"
4. Authorize GitHub access
5. Select repository: `your-org/travel-ai-app`
6. Select branch: `develop` (for dev environment)
7. Confirm build settings (already configured via CDK)
8. Save and deploy

**Option B: Via AWS CLI**
```bash
# This requires a GitHub personal access token
aws amplify create-branch \
  --app-id <app-id> \
  --branch-name develop \
  --enable-auto-build
```

### Step 4: Verify Deployment

1. Check build status in Amplify Console
2. Wait for build to complete (typically 3-5 minutes)
3. Access the default domain: `https://<app-id>.amplifyapp.com`
4. Verify the application loads correctly

## Integration with Main Stack

The Amplify stack is integrated into `TravelAIStack`:

```typescript
// In infrastructure/lib/travel-ai-stack.ts
import { AmplifyStack } from './amplify-stack';

// ...

this.amplifyStack = new AmplifyStack(this, 'AmplifyStack', {
  config,
});
```

## Outputs

The stack exports these CloudFormation outputs:

| Output | Description | Example |
|--------|-------------|---------|
| `AmplifyAppId` | Amplify App ID | `d123abc456def` |
| `AmplifyAppName` | App Name | `travel-ai-frontend-dev` |
| `AmplifyDefaultDomain` | Default Domain | `d123abc456def.amplifyapp.com` |
| `AmplifyBranchName` | Branch Name | `develop` |

## Testing

Run the test suite:

```bash
cd infrastructure
npm test -- amplify-stack.test.ts
```

All tests should pass:
- ✓ creates Amplify app with correct configuration
- ✓ creates IAM role for Amplify
- ✓ creates branch with correct configuration
- ✓ configures custom rules for SPA routing
- ✓ creates outputs for Amplify resources
- ✓ configures environment variables for build
- ✓ configures branch environment variables
- ✓ uses correct branch name for production
- ✓ uses correct branch name for staging
- ✓ disables auto build for non-dev environments

## Cost Considerations

### AWS Amplify Pricing

**Build Minutes**:
- Free tier: 1,000 minutes/month
- After free tier: $0.01/minute
- Estimated: ~5 minutes per build
- Monthly cost (20 builds): ~$1.00

**Hosting**:
- Free tier: 15 GB served/month, 5 GB stored
- After free tier: $0.15/GB served, $0.023/GB stored
- Estimated: ~2 GB served/month
- Monthly cost: ~$0.30

**Total Estimated Cost**: ~$1.30/month per environment

### Optimization Tips

1. **Enable Build Caching**: Already configured in build spec
2. **Optimize Assets**: Use image compression, code splitting
3. **CloudFront Caching**: Leverage CDN caching (configured by Amplify)
4. **Minimize Dependencies**: Keep `node_modules` lean

## Security Considerations

### 1. IAM Role Permissions

The Amplify service role has minimal permissions:
- CloudWatch Logs (for build logs)
- No access to sensitive resources

### 2. Environment Variables

- Build-time variables are safe (public)
- Never store secrets in environment variables
- Use AWS Secrets Manager for sensitive data

### 3. Branch Protection

- Production branch (`main`) has auto-build disabled
- Requires manual deployment approval
- Staging and dev can auto-deploy

### 4. HTTPS Only

- Amplify enforces HTTPS by default
- Free SSL certificates via AWS Certificate Manager
- Automatic certificate renewal

## Troubleshooting

### Build Fails

**Symptom**: Build fails in Amplify Console

**Solutions**:
1. Check build logs in Amplify Console
2. Verify `frontend/package.json` has `build` script
3. Test build locally: `cd frontend && npm run build`
4. Check Node.js version matches (`_LIVE_UPDATES`)

### Application Not Loading

**Symptom**: 404 errors or blank page

**Solutions**:
1. Verify custom rules are configured (check CDK template)
2. Check build artifacts in `frontend/dist`
3. Verify `index.html` exists in build output
4. Check browser console for errors

### Environment Variables Not Working

**Symptom**: App can't connect to API

**Solutions**:
1. Verify branch environment variables in Amplify Console
2. Check `VITE_API_URL` is set correctly
3. Rebuild the app to pick up new variables
4. Verify frontend code reads `import.meta.env.VITE_*`

## Next Steps

### Immediate (Task 19.2-19.6)

1. **Task 19.2**: Connect GitHub repository to Amplify
2. **Task 19.3**: Configure build settings (verify/adjust)
3. **Task 19.4**: Set up custom domain (travelai.com)
4. **Task 19.5**: Configure SSL certificate
5. **Task 19.6**: Enable CloudFront CDN optimizations

### Future Enhancements

1. **Custom Domain**: Add `travelai.com` domain
2. **Branch Previews**: Enable PR previews for dev
3. **Performance Monitoring**: Add CloudWatch alarms
4. **Access Control**: Implement basic auth for staging
5. **Notifications**: Set up build notifications via SNS

## References

- [AWS Amplify Documentation](https://docs.aws.amazon.com/amplify/)
- [Amplify Build Specification](https://docs.aws.amazon.com/amplify/latest/userguide/build-settings.html)
- [CDK Amplify Construct](https://docs.aws.amazon.com/cdk/api/v2/docs/aws-cdk-lib.aws_amplify-readme.html)
- [Vite Environment Variables](https://vitejs.dev/guide/env-and-mode.html)

## Verification Checklist

- [x] Amplify stack created in CDK
- [x] IAM role configured with correct permissions
- [x] Branch configuration for all environments
- [x] Build specification configured
- [x] Environment variables set
- [x] Custom routing rules for SPA
- [x] CloudFormation outputs defined
- [x] Unit tests written and passing
- [x] Documentation created
- [ ] Stack deployed to AWS (manual step)
- [ ] GitHub repository connected (manual step)
- [ ] First build successful (manual step)
- [ ] Application accessible via default domain (manual step)

## Summary

Task 19.1 is complete. The AWS Amplify app infrastructure has been created using CDK with:
- ✅ Amplify app resource configured
- ✅ IAM service role with appropriate permissions
- ✅ Multi-environment branch configuration
- ✅ Build specification for Vite + React
- ✅ Environment variables for API integration
- ✅ SPA routing support
- ✅ Comprehensive test coverage
- ✅ Complete documentation

The infrastructure is ready to be deployed. The next step (Task 19.2) is to connect the GitHub repository to enable automated deployments.
