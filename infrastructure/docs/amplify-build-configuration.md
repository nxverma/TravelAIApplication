# AWS Amplify Build Configuration Guide

## Overview

This guide covers the build configuration for the Travel AI Application frontend hosted on AWS Amplify. The build process uses Vite + React + TypeScript with optimizations for performance, caching, and reliability.

## Build Specification

### Current Build Spec

The build specification is defined in `infrastructure/lib/amplify-stack.ts` and follows the Amplify Build Specification format:

```yaml
version: 1
frontend:
  phases:
    preBuild:
      commands:
        - cd frontend
        - node --version
        - npm --version
        - npm ci
        - npm run lint  # Production only
    build:
      commands:
        - export NODE_ENV=production
        - npm run build
        - du -sh dist
    postBuild:
      commands:
        - test -f dist/index.html || exit 1
        - ls -lah dist/
  artifacts:
    baseDirectory: frontend/dist
    files:
      - '**/*'
  cache:
    paths:
      - frontend/node_modules/**/*
      - ~/.npm/**/*
      - frontend/node_modules/.vite/**/*
```

### Build Phases Explained

#### 1. preBuild Phase

**Purpose**: Install dependencies and prepare the build environment

**Commands**:
- `cd frontend` - Navigate to frontend directory (monorepo structure)
- `node --version` - Display Node.js version for debugging
- `npm --version` - Display npm version for debugging
- `npm ci` - Clean install dependencies (uses package-lock.json)
- `npm run lint` - Run ESLint (production builds only)

**Why npm ci instead of npm install?**
- Faster installation (10-50% faster)
- Uses exact versions from package-lock.json
- Ensures reproducible builds
- Removes existing node_modules first

#### 2. build Phase

**Purpose**: Compile TypeScript and build production assets

**Commands**:
- `export NODE_ENV=production` - Enable production optimizations
- `npm run build` - Run `tsc && vite build`
- `du -sh dist` - Display build output size

**Build Process**:
1. TypeScript compilation (`tsc`)
2. Vite build with optimizations:
   - Code minification (Terser)
   - Tree shaking
   - Code splitting
   - Asset optimization
   - Source map generation

#### 3. postBuild Phase

**Purpose**: Verify build output and run post-build tasks

**Commands**:
- `test -f dist/index.html || exit 1` - Verify index.html exists
- `ls -lah dist/` - List build artifacts

**Why verify index.html?**
- Ensures build completed successfully
- Prevents deploying broken builds
- Fails fast if critical files are missing

### Artifacts Configuration

```yaml
artifacts:
  baseDirectory: frontend/dist
  files:
    - '**/*'
```

**What gets deployed**:
- All files in `frontend/dist/` directory
- HTML, CSS, JavaScript files
- Images, fonts, and other assets
- Source maps (for debugging)

### Cache Configuration

```yaml
cache:
  paths:
    - frontend/node_modules/**/*
    - ~/.npm/**/*
    - frontend/node_modules/.vite/**/*
```

**Cached items**:
1. **node_modules**: Installed dependencies (speeds up npm ci)
2. **~/.npm**: npm cache (speeds up package downloads)
3. **.vite cache**: Vite's dependency pre-bundling cache

**Cache benefits**:
- Reduces build time by 50-70%
- Saves bandwidth
- Improves reliability (less network requests)

**Cache invalidation**:
- Automatic when package-lock.json changes
- Manual via Amplify Console or CLI

## Environment Variables

### App-Level Variables

Set for all branches:

| Variable | Value | Purpose |
|----------|-------|---------|
| `AMPLIFY_MONOREPO_APP_ROOT` | `frontend` | Monorepo root directory |
| `NODE_ENV` | `production` or `development` | Build mode |
| `_LIVE_UPDATES` | Node.js 18 config | Node.js version |
| `AMPLIFY_DIFF_DEPLOY` | `true` | Deploy only changed files |
| `AMPLIFY_DIFF_DEPLOY_ROOT` | `frontend` | Diff deploy root |
| `NODE_OPTIONS` | `--max-old-space-size=4096` | Memory limit |
| `AMPLIFY_CACHE_NODE_MODULES` | `true` | Enable caching |

### Branch-Level Variables

Set per branch (dev, staging, production):

| Variable | Example | Purpose |
|----------|---------|---------|
| `VITE_ENVIRONMENT` | `production` | Current environment |
| `VITE_API_URL` | `https://api.travelai.com` | API Gateway endpoint |
| `VITE_AWS_REGION` | `us-east-1` | AWS region |

### Adding Custom Variables

**Via CDK** (recommended):

```typescript
// In amplify-stack.ts
private getBranchEnvironmentVariables(config: EnvironmentConfig) {
  return [
    // ... existing variables
    {
      name: 'VITE_ANALYTICS_ID',
      value: config.analyticsId,
    },
  ];
}
```

**Via AWS Console**:
1. Go to Amplify Console
2. Select your app
3. Click on branch
4. Go to "Environment variables"
5. Add variable
6. Redeploy

**Via AWS CLI**:
```bash
aws amplify update-branch \
  --app-id $AMPLIFY_APP_ID \
  --branch-name $BRANCH_NAME \
  --environment-variables \
    VITE_ANALYTICS_ID=UA-123456789
```

## Build Optimizations

### 1. Differential Deployment

**What it is**: Only deploy files that changed since last deployment

**Configuration**:
```
AMPLIFY_DIFF_DEPLOY=true
AMPLIFY_DIFF_DEPLOY_ROOT=frontend
```

**Benefits**:
- Faster deployments (30-50% faster)
- Reduced CloudFront invalidations
- Lower costs

### 2. Build Caching

**What it is**: Cache dependencies and build artifacts between builds

**Configuration**:
```yaml
cache:
  paths:
    - frontend/node_modules/**/*
    - ~/.npm/**/*
    - frontend/node_modules/.vite/**/*
```

**Benefits**:
- 50-70% faster builds
- Reduced npm registry requests
- More reliable builds

### 3. Memory Optimization

**What it is**: Increase Node.js memory limit for large builds

**Configuration**:
```
NODE_OPTIONS=--max-old-space-size=4096
```

**Benefits**:
- Prevents out-of-memory errors
- Handles large dependency trees
- Supports complex builds

### 4. Code Splitting

**What it is**: Split code into smaller chunks for faster loading

**Configuration** (in `vite.config.ts`):
```typescript
rollupOptions: {
  output: {
    manualChunks: {
      'react-vendor': ['react', 'react-dom', 'react-router-dom'],
      'aws-vendor': ['aws-amplify', '@aws-amplify/ui-react'],
      'ui-vendor': ['lucide-react', 'date-fns'],
      'state-vendor': ['zustand', 'axios'],
    },
  },
}
```

**Benefits**:
- Faster initial page load
- Better caching (vendor chunks rarely change)
- Parallel downloads

### 5. Asset Optimization

**What it is**: Optimize images, fonts, and other assets

**Configuration** (in `vite.config.ts`):
```typescript
build: {
  minify: 'terser',
  terserOptions: {
    compress: {
      drop_console: process.env.NODE_ENV === 'production',
      drop_debugger: true,
    },
  },
}
```

**Benefits**:
- Smaller bundle size
- Faster downloads
- Better performance

## Environment-Specific Configurations

### Development Environment

**Branch**: `develop`

**Settings**:
- Auto-build: Enabled
- PR previews: Enabled
- Linting: Disabled (faster builds)
- Source maps: Enabled
- Console logs: Enabled

**Build time**: ~3-4 minutes

### Staging Environment

**Branch**: `staging`

**Settings**:
- Auto-build: Enabled
- PR previews: Disabled
- Linting: Enabled
- Source maps: Enabled
- Console logs: Enabled

**Build time**: ~4-5 minutes

### Production Environment

**Branch**: `main`

**Settings**:
- Auto-build: Disabled (manual deployments)
- PR previews: Disabled
- Linting: Enabled
- Source maps: Enabled (for debugging)
- Console logs: Removed (drop_console: true)

**Build time**: ~4-5 minutes

## Build Notifications

### Setting Up Email Notifications

**Via AWS Console**:
1. Go to Amplify Console
2. Select your app
3. Go to "Notifications"
4. Click "Add notification"
5. Select "Email"
6. Enter email address
7. Choose events:
   - Build started
   - Build succeeded
   - Build failed

**Via AWS CLI**:
```bash
# Create SNS topic
aws sns create-topic --name amplify-build-notifications

# Subscribe email
aws sns subscribe \
  --topic-arn arn:aws:sns:us-east-1:123456789012:amplify-build-notifications \
  --protocol email \
  --notification-endpoint your-email@example.com

# Configure Amplify to use SNS topic
aws amplify update-app \
  --app-id $AMPLIFY_APP_ID \
  --enable-notification \
  --notification-topic-arn arn:aws:sns:us-east-1:123456789012:amplify-build-notifications
```

### Notification Events

| Event | When Triggered | Recommended Action |
|-------|----------------|-------------------|
| Build Started | Build begins | Monitor progress |
| Build Succeeded | Build completes successfully | Verify deployment |
| Build Failed | Build fails | Check logs, fix issues |
| Deployment Started | Deployment begins | Monitor status |
| Deployment Succeeded | Deployment completes | Test application |

### Slack Integration

**Using AWS Chatbot**:
1. Create SNS topic for build notifications
2. Set up AWS Chatbot with Slack
3. Subscribe Chatbot to SNS topic
4. Configure Amplify to publish to SNS topic

**Example Slack message**:
```
🚀 Build Started
App: travel-ai-frontend-production
Branch: main
Commit: abc123 - "Add new feature"
Started by: john@example.com
```

## Troubleshooting

### Build Fails in preBuild Phase

**Symptom**: `npm ci` fails

**Common causes**:
1. **package-lock.json out of sync**
   - Solution: Run `npm install` locally and commit package-lock.json
   
2. **Node.js version mismatch**
   - Solution: Update `_LIVE_UPDATES` to match local version
   
3. **Private npm packages**
   - Solution: Add `.npmrc` with auth token

**Debug steps**:
```bash
# Check Node.js version
node --version

# Verify package-lock.json
npm ci  # Should work locally

# Check for private packages
grep "registry" package.json
```

### Build Fails in build Phase

**Symptom**: `npm run build` fails

**Common causes**:
1. **TypeScript errors**
   - Solution: Run `npm run build` locally, fix errors
   
2. **Out of memory**
   - Solution: Increase `NODE_OPTIONS` memory limit
   
3. **Missing environment variables**
   - Solution: Add required `VITE_*` variables

**Debug steps**:
```bash
# Test build locally
cd frontend
npm run build

# Check TypeScript
npm run tsc

# Check environment variables
env | grep VITE_
```

### Build Succeeds but App Doesn't Load

**Symptom**: Blank page or 404 errors

**Common causes**:
1. **Missing index.html**
   - Solution: Verify `baseDirectory` is correct
   
2. **Incorrect base path**
   - Solution: Check Vite `base` configuration
   
3. **API URL incorrect**
   - Solution: Verify `VITE_API_URL` is set

**Debug steps**:
```bash
# Check build artifacts
ls -la frontend/dist/

# Verify index.html exists
test -f frontend/dist/index.html && echo "OK" || echo "MISSING"

# Check environment variables in Amplify Console
aws amplify get-branch \
  --app-id $AMPLIFY_APP_ID \
  --branch-name $BRANCH_NAME \
  --query 'branch.environmentVariables'
```

### Slow Build Times

**Symptom**: Builds take >10 minutes

**Common causes**:
1. **Cache not working**
   - Solution: Verify cache paths are correct
   
2. **Large dependencies**
   - Solution: Audit and remove unused packages
   
3. **No code splitting**
   - Solution: Configure manual chunks in Vite

**Optimization steps**:
```bash
# Analyze bundle size
npm run build
npx vite-bundle-visualizer

# Check dependency sizes
npx depcheck
npx npm-check

# Remove unused dependencies
npm prune
```

### Cache Issues

**Symptom**: Changes not reflected in build

**Common causes**:
1. **Stale cache**
   - Solution: Clear cache in Amplify Console
   
2. **Cache key collision**
   - Solution: Update package-lock.json

**Clear cache**:
```bash
# Via AWS CLI
aws amplify start-job \
  --app-id $AMPLIFY_APP_ID \
  --branch-name $BRANCH_NAME \
  --job-type RELEASE \
  --job-reason "Clear cache"

# Then manually clear cache in Console:
# Amplify Console > App > Branch > Clear cache
```

## Performance Recommendations

### 1. Optimize Dependencies

**Audit regularly**:
```bash
# Check bundle size
npm run build
du -sh frontend/dist/

# Analyze dependencies
npx depcheck
npx npm-check

# Find large packages
npx cost-of-modules
```

**Best practices**:
- Remove unused dependencies
- Use tree-shakeable libraries
- Prefer smaller alternatives
- Lazy load heavy components

### 2. Enable Compression

**Vite configuration**:
```typescript
// vite.config.ts
import viteCompression from 'vite-plugin-compression';

export default defineConfig({
  plugins: [
    react(),
    viteCompression({
      algorithm: 'gzip',
      ext: '.gz',
    }),
    viteCompression({
      algorithm: 'brotliCompress',
      ext: '.br',
    }),
  ],
});
```

**Benefits**:
- 60-80% size reduction
- Faster downloads
- Lower bandwidth costs

### 3. Optimize Images

**Recommendations**:
- Use WebP format
- Compress images (TinyPNG, ImageOptim)
- Use responsive images
- Lazy load images

**Vite plugin**:
```bash
npm install vite-plugin-imagemin --save-dev
```

### 4. Code Splitting

**Current configuration** (already implemented):
- Vendor chunks (React, AWS, UI, State)
- Route-based splitting (React Router)
- Component lazy loading

**Verify**:
```bash
# Check chunk sizes
npm run build
ls -lh frontend/dist/assets/js/
```

### 5. Monitor Build Performance

**Metrics to track**:
- Build duration
- Bundle size
- Cache hit rate
- Deployment time

**CloudWatch metrics**:
```bash
# View build duration
aws cloudwatch get-metric-statistics \
  --namespace AWS/Amplify \
  --metric-name BuildDuration \
  --dimensions Name=App,Value=$AMPLIFY_APP_ID \
  --start-time $(date -u -d '7 days ago' +%Y-%m-%dT%H:%M:%S) \
  --end-time $(date -u +%Y-%m-%dT%H:%M:%S) \
  --period 86400 \
  --statistics Average,Maximum
```

## Build Settings Checklist

### Initial Setup
- [x] Build spec configured in CDK
- [x] Environment variables set
- [x] Cache paths configured
- [x] Node.js version specified
- [x] Monorepo root configured

### Optimization
- [x] Differential deployment enabled
- [x] Build caching enabled
- [x] Memory limit increased
- [x] Code splitting configured
- [x] Asset optimization enabled

### Environment-Specific
- [x] Development: Auto-build enabled
- [x] Staging: Auto-build enabled
- [x] Production: Manual deployment
- [x] PR previews configured (dev only)

### Monitoring
- [ ] Build notifications configured
- [ ] CloudWatch alarms set up
- [ ] Build metrics tracked
- [ ] Performance monitoring enabled

### Documentation
- [x] Build spec documented
- [x] Environment variables documented
- [x] Troubleshooting guide created
- [x] Performance recommendations provided

## Next Steps

1. **Deploy updated configuration**:
   ```bash
   cd infrastructure
   npm run build
   cdk deploy TravelAIStack-dev --context stage=dev
   ```

2. **Verify build settings**:
   - Check Amplify Console for updated build spec
   - Verify environment variables
   - Test a build

3. **Set up notifications** (optional):
   - Configure email notifications
   - Set up Slack integration
   - Create CloudWatch alarms

4. **Monitor performance**:
   - Track build duration
   - Monitor bundle size
   - Optimize as needed

## References

- [Amplify Build Specification](https://docs.aws.amazon.com/amplify/latest/userguide/build-settings.html)
- [Vite Build Optimizations](https://vitejs.dev/guide/build.html)
- [Amplify Environment Variables](https://docs.aws.amazon.com/amplify/latest/userguide/environment-variables.html)
- [Amplify Caching](https://docs.aws.amazon.com/amplify/latest/userguide/build-settings.html#caching)
- [Amplify Monorepo](https://docs.aws.amazon.com/amplify/latest/userguide/monorepo-configuration.html)
