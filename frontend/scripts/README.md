# Frontend Deployment Scripts

This directory contains scripts for building, analyzing, and deploying the Travel AI frontend application.

## Scripts Overview

### 1. deploy.sh

Handles deployment of the frontend application to various targets (S3, Amplify, etc.).

**Usage:**
```bash
# Deploy to S3 + CloudFront (dev)
ENVIRONMENT=dev TARGET=s3 S3_BUCKET=my-bucket ./deploy.sh

# Deploy to staging
ENVIRONMENT=staging TARGET=s3 S3_BUCKET=my-bucket CLOUDFRONT_DISTRIBUTION_ID=E123456 ./deploy.sh

# Deploy to production
ENVIRONMENT=production TARGET=s3 S3_BUCKET=my-bucket CLOUDFRONT_DISTRIBUTION_ID=E123456 ./deploy.sh

# Dry run (test without making changes)
DRY_RUN=true ENVIRONMENT=dev TARGET=s3 S3_BUCKET=my-bucket ./deploy.sh
```

**Environment Variables:**
- `ENVIRONMENT` - Deployment environment (dev|staging|production) [required]
- `TARGET` - Deployment target (s3|amplify|custom) [required]
- `AWS_REGION` - AWS region (default: us-east-1)
- `S3_BUCKET` - S3 bucket name (required for S3 deployments)
- `CLOUDFRONT_DISTRIBUTION_ID` - CloudFront distribution ID (optional)
- `AMPLIFY_APP_ID` - Amplify app ID (required for Amplify deployments)
- `DRY_RUN` - Set to 'true' to simulate deployment (default: false)
- `DEPLOYMENT_URL` - URL for smoke tests (optional)

**Features:**
- ✅ Validates environment and prerequisites
- ✅ Verifies build artifacts before deployment
- ✅ Creates backups of current deployment
- ✅ Syncs files to S3 with appropriate cache headers
- ✅ Invalidates CloudFront cache
- ✅ Runs smoke tests after deployment
- ✅ Generates deployment summary
- ✅ Automatic rollback on failure

### 2. build-report.sh

Analyzes the frontend build and generates a comprehensive report including bundle size analysis, asset optimization checks, and performance metrics.

**Usage:**
```bash
# Basic report
./build-report.sh

# Detailed report with recommendations
DETAILED=true ./build-report.sh

# Custom build directory
BUILD_DIR=/path/to/dist ./build-report.sh
```

**Environment Variables:**
- `DETAILED` - Set to 'true' for detailed analysis (default: false)
- `BUILD_DIR` - Build directory path (default: ../dist)
- `OUTPUT_FORMAT` - Report format: text|json|html (default: text)

**Features:**
- ✅ JavaScript bundle size analysis
- ✅ CSS file size analysis
- ✅ Asset analysis (images, fonts, etc.)
- ✅ Size threshold checks with warnings/errors
- ✅ Optimization opportunity detection
- ✅ Build recommendations

**Size Thresholds:**
- JavaScript: Warning at 500KB, Error at 1MB per file
- CSS: Warning at 100KB, Error at 200KB per file
- Total: Warning at 2MB, Error at 5MB

### 3. inject-env.sh

Injects environment variables from infrastructure outputs into the frontend build process.

**Usage:**
```bash
# Inject variables for dev environment
ENVIRONMENT=dev ./inject-env.sh

# Inject variables for staging with custom CDK outputs file
ENVIRONMENT=staging CDK_OUTPUTS_FILE=/path/to/cdk-outputs.json ./inject-env.sh

# Inject variables for production
ENVIRONMENT=production ./inject-env.sh
```

**Environment Variables:**
- `ENVIRONMENT` - Target environment (dev|staging|production) [required]
- `CDK_OUTPUTS_FILE` - Path to CDK outputs JSON file (optional)
- `AWS_REGION` - AWS region (optional, will be read from outputs)

**Features:**
- ✅ Reads CDK stack outputs
- ✅ Extracts Cognito User Pool details
- ✅ Extracts API Gateway endpoint
- ✅ Generates environment-specific .env file
- ✅ Validates generated configuration
- ✅ Displays configuration summary

**Generated Variables:**
- `VITE_AWS_REGION` - AWS region from infrastructure
- `VITE_USER_POOL_ID` - Cognito User Pool ID
- `VITE_USER_POOL_CLIENT_ID` - Cognito Client ID
- `VITE_IDENTITY_POOL_ID` - Cognito Identity Pool ID
- `VITE_API_BASE_URL` - API Gateway endpoint
- Plus all other application configuration variables

## Deployment Workflow

### Local Development

1. **Build the application:**
   ```bash
   cd frontend
   npm run build
   ```

2. **Analyze the build:**
   ```bash
   ./scripts/build-report.sh
   ```

3. **Test deployment (dry run):**
   ```bash
   DRY_RUN=true ENVIRONMENT=dev TARGET=s3 S3_BUCKET=test-bucket ./scripts/deploy.sh
   ```

### CI/CD Pipeline

The GitHub Actions workflow automatically:

1. **Builds frontend for each environment** (dev, staging, production)
   - Creates environment-specific .env files
   - Runs optimized production build
   - Generates build metadata

2. **Analyzes build quality**
   - Runs build-report.sh
   - Checks bundle sizes against thresholds
   - Verifies required artifacts

3. **Deploys to target environment**
   - Injects infrastructure outputs
   - Deploys to S3 + CloudFront
   - Runs smoke tests
   - Generates deployment summary

### Manual Deployment

For manual deployments outside of CI/CD:

1. **Deploy infrastructure first:**
   ```bash
   cd infrastructure
   ENVIRONMENT=dev ./scripts/deploy.sh
   ```

2. **Inject environment variables:**
   ```bash
   cd frontend
   ENVIRONMENT=dev ./scripts/inject-env.sh
   ```

3. **Build the frontend:**
   ```bash
   npm run build
   ```

4. **Deploy the frontend:**
   ```bash
   ENVIRONMENT=dev \
   TARGET=s3 \
   S3_BUCKET=travel-ai-frontend-dev \
   CLOUDFRONT_DISTRIBUTION_ID=E123456789 \
   ./scripts/deploy.sh
   ```

## Environment Configuration

### Development (.env.development)
- Local development settings
- Debug logging enabled
- Mock API support
- React DevTools enabled

### Staging (.env.staging)
- Pre-production testing
- Real AWS services
- Analytics enabled
- Most features enabled

### Production (.env.production)
- Production settings
- All optimizations enabled
- Analytics and monitoring
- All features enabled
- HTTPS enforced

## Build Optimization

The build process includes several optimizations:

### Code Splitting
- Vendor chunks separated by category (React, AWS, UI, State)
- Route-based code splitting (configured in app)
- Dynamic imports for large components

### Asset Optimization
- Images organized in assets/images/
- Fonts organized in assets/fonts/
- Content hashing for cache busting
- Minification with Terser

### Performance
- Tree-shaking to remove unused code
- Dependency pre-bundling
- Compressed size reporting
- Source maps for debugging

## Troubleshooting

### Build Fails

**Issue:** Build fails with "out of memory" error

**Solution:**
```bash
# Increase Node.js memory limit
NODE_OPTIONS="--max-old-space-size=4096" npm run build
```

### Deployment Fails

**Issue:** S3 sync fails with permission error

**Solution:**
- Verify AWS credentials are configured
- Check IAM permissions for S3 and CloudFront
- Ensure bucket exists and is accessible

**Issue:** CloudFront invalidation fails

**Solution:**
- Verify CLOUDFRONT_DISTRIBUTION_ID is correct
- Check IAM permissions for CloudFront
- Ensure distribution is in "Deployed" state

### Environment Variables Not Working

**Issue:** Environment variables not being injected

**Solution:**
- Ensure CDK outputs file exists
- Check file path in CDK_OUTPUTS_FILE variable
- Verify infrastructure is deployed
- Run inject-env.sh manually to see errors

### Build Size Too Large

**Issue:** Build exceeds size thresholds

**Solution:**
1. Run detailed build report: `DETAILED=true ./scripts/build-report.sh`
2. Identify large bundles
3. Consider:
   - Lazy loading components
   - Removing unused dependencies
   - Optimizing images
   - Using dynamic imports

## Security Considerations

### Secrets Management
- Never commit .env files with real credentials
- Use CI/CD secrets for sensitive values
- Rotate credentials regularly

### Build Artifacts
- Source maps contain original code - consider excluding in production
- Build metadata may contain sensitive info - review before deployment

### Deployment
- Always use HTTPS in production
- Verify CloudFront SSL certificate
- Enable WAF rules for protection

## Monitoring

### Build Metrics
- Track build size over time
- Monitor build duration
- Alert on size threshold violations

### Deployment Metrics
- Track deployment success rate
- Monitor deployment duration
- Alert on deployment failures

### Runtime Metrics
- Monitor frontend errors (Sentry)
- Track page load times
- Monitor API response times

## Additional Resources

- [Vite Build Documentation](https://vitejs.dev/guide/build.html)
- [AWS S3 Static Website Hosting](https://docs.aws.amazon.com/AmazonS3/latest/userguide/WebsiteHosting.html)
- [CloudFront Documentation](https://docs.aws.amazon.com/cloudfront/)
- [AWS Amplify Hosting](https://docs.amplify.aws/)

## Support

For issues or questions:
1. Check this documentation
2. Review script output for error messages
3. Check AWS CloudWatch logs
4. Consult the main project README
5. Contact the development team
