# Environment Configuration Guide

This guide explains how to set up and manage environment variables for the Travel AI Application frontend.

## Table of Contents

1. [Overview](#overview)
2. [Environment Files](#environment-files)
3. [Required Variables](#required-variables)
4. [Optional Variables](#optional-variables)
5. [Setup Instructions](#setup-instructions)
6. [Deployment](#deployment)
7. [Validation](#validation)
8. [Troubleshooting](#troubleshooting)

## Overview

The Travel AI Application uses environment variables to configure different aspects of the application across various deployment environments (development, staging, production, test).

### Key Features

- **Type-safe configuration**: All environment variables are validated at startup
- **Environment-specific settings**: Different configurations for dev, staging, production, and test
- **Feature flags**: Enable/disable features without code changes
- **Centralized management**: Single source of truth for all configuration

## Environment Files

The application uses the following environment files:

| File | Purpose | Committed to Git |
|------|---------|------------------|
| `.env.example` | Template with all available variables | ✅ Yes |
| `.env.development` | Local development configuration | ❌ No |
| `.env.production` | Production configuration template | ❌ No |
| `.env.test` | Test environment configuration | ❌ No |
| `.env.local` | Local overrides (highest priority) | ❌ No |

### File Priority

Vite loads environment files in the following order (later files override earlier ones):

1. `.env` - Loaded in all cases
2. `.env.local` - Loaded in all cases, ignored by git
3. `.env.[mode]` - Only loaded in specified mode (e.g., `.env.production`)
4. `.env.[mode].local` - Only loaded in specified mode, ignored by git

## Required Variables

These variables **must** be set for the application to run:

### AWS Cognito Configuration

```bash
# AWS region where your Cognito User Pool is deployed
VITE_AWS_REGION=us-east-1

# Cognito User Pool ID
# Format: us-east-1_XXXXXXXXX
# Find in: AWS Console > Cognito > User Pools > Your Pool
VITE_USER_POOL_ID=us-east-1_XXXXXXXXX

# Cognito User Pool Client ID
# Format: 26-character alphanumeric string
# Find in: AWS Console > Cognito > User Pools > Your Pool > App Clients
VITE_USER_POOL_CLIENT_ID=xxxxxxxxxxxxxxxxxxxxxxxxxx
```

### API Configuration

```bash
# Base URL for backend API (no trailing slash)
# Development: http://localhost:3000/api
# Production: https://api.yourdomain.com
VITE_API_BASE_URL=https://api.example.com
```

## Optional Variables

### AWS Identity Pool (Optional)

```bash
# Only required if using AWS service access (S3, DynamoDB, etc.)
VITE_IDENTITY_POOL_ID=us-east-1:xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx
```

### API Configuration

```bash
# API request timeout in milliseconds (default: 30000)
VITE_API_TIMEOUT=30000

# Maximum number of retry attempts (default: 3)
VITE_API_MAX_RETRIES=3

# Delay between retries in milliseconds (default: 1000)
VITE_API_RETRY_DELAY=1000
```

### Application Settings

```bash
# Application name displayed in UI (default: "Travel AI")
VITE_APP_NAME=Travel AI

# Application version (default: "1.0.0")
VITE_APP_VERSION=1.0.0

# Environment name (default: "development")
VITE_APP_ENV=development
```

### Feature Flags

Enable or disable features without code changes:

```bash
# AI-powered chat interface (default: true)
VITE_FEATURE_AI_CHAT=true

# Voice search capability (default: false)
VITE_FEATURE_VOICE_SEARCH=false

# Social media sharing (default: false)
VITE_FEATURE_SOCIAL_SHARING=false

# Offline mode support (default: false)
VITE_FEATURE_OFFLINE_MODE=false

# Push notifications (default: false)
VITE_FEATURE_PUSH_NOTIFICATIONS=false
```

### Analytics & Monitoring

```bash
# Google Analytics Measurement ID
VITE_GA_MEASUREMENT_ID=G-XXXXXXXXXX

# AWS Pinpoint Application ID
VITE_PINPOINT_APP_ID=xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx

# Sentry DSN for error tracking
VITE_SENTRY_DSN=https://xxxxx@xxxxx.ingest.sentry.io/xxxxx

# Enable debug logging (default: false)
VITE_ENABLE_DEBUG_LOGS=false
```

### External Services

```bash
# Mapbox API key for maps
VITE_MAPBOX_API_KEY=pk.xxxxxxxxxxxxxxxxxxxxxxxxxxxxx

# Stripe publishable key for payments
VITE_STRIPE_PUBLISHABLE_KEY=pk_live_xxxxxxxxxxxxxxxxxxxxxxxxxxxxx
```

### Performance & Optimization

```bash
# Enable service worker for offline support (default: false)
VITE_ENABLE_SERVICE_WORKER=false

# Cache duration for API responses in seconds (default: 300)
VITE_CACHE_DURATION=300

# Maximum search results per page (default: 20)
VITE_MAX_SEARCH_RESULTS=20
```

### Security

```bash
# Content Security Policy nonce
VITE_CSP_NONCE=

# Force HTTPS redirects (default: false)
VITE_FORCE_HTTPS=false
```

### Development Tools

```bash
# Enable React DevTools (default: true in dev)
VITE_ENABLE_REACT_DEVTOOLS=true

# Enable Redux DevTools (default: true in dev)
VITE_ENABLE_REDUX_DEVTOOLS=true

# Use mock API responses (default: false)
VITE_MOCK_API=false
```

## Setup Instructions

### Local Development Setup

1. **Copy the example file:**
   ```bash
   cd frontend
   cp .env.example .env.development
   ```

2. **Get AWS Cognito credentials:**
   - Log in to AWS Console
   - Navigate to Cognito > User Pools
   - Select your User Pool
   - Copy the User Pool ID
   - Go to "App clients" tab
   - Copy the Client ID

3. **Update `.env.development`:**
   ```bash
   VITE_AWS_REGION=us-east-1
   VITE_USER_POOL_ID=us-east-1_YOUR_POOL_ID
   VITE_USER_POOL_CLIENT_ID=your_client_id_here
   VITE_API_BASE_URL=http://localhost:3000/api
   ```

4. **Start the development server:**
   ```bash
   npm run dev
   ```

### Test Environment Setup

1. **Copy the test template:**
   ```bash
   cp .env.example .env.test
   ```

2. **Use mock values for testing:**
   ```bash
   VITE_AWS_REGION=us-east-1
   VITE_USER_POOL_ID=us-east-1_TESTPOOL
   VITE_USER_POOL_CLIENT_ID=test-client-id-123456789
   VITE_API_BASE_URL=http://localhost:4000/api
   VITE_MOCK_API=true
   ```

3. **Run tests:**
   ```bash
   npm test
   ```

## Deployment

### AWS Amplify Hosting

1. **Navigate to your Amplify app:**
   - AWS Console > Amplify > Your App

2. **Add environment variables:**
   - Go to "App settings" > "Environment variables"
   - Click "Manage variables"
   - Add each `VITE_*` variable with production values

3. **Redeploy:**
   - Amplify will automatically use the new variables on next deployment

### Vercel Deployment

1. **Add environment variables:**
   ```bash
   vercel env add VITE_AWS_REGION
   vercel env add VITE_USER_POOL_ID
   vercel env add VITE_USER_POOL_CLIENT_ID
   vercel env add VITE_API_BASE_URL
   ```

2. **Or use the Vercel dashboard:**
   - Project Settings > Environment Variables
   - Add each variable for Production, Preview, and Development

### Netlify Deployment

1. **Add environment variables:**
   - Site settings > Build & deploy > Environment
   - Add each `VITE_*` variable

2. **Or use netlify.toml:**
   ```toml
   [build.environment]
     VITE_AWS_REGION = "us-east-1"
     VITE_USER_POOL_ID = "us-east-1_XXXXXXXXX"
     VITE_USER_POOL_CLIENT_ID = "xxxxxxxxxxxxxxxxxxxxxxxxxx"
     VITE_API_BASE_URL = "https://api.yourdomain.com"
   ```

### Docker Deployment

1. **Pass environment variables:**
   ```bash
   docker run -e VITE_AWS_REGION=us-east-1 \
              -e VITE_USER_POOL_ID=us-east-1_XXX \
              -e VITE_USER_POOL_CLIENT_ID=xxx \
              -e VITE_API_BASE_URL=https://api.example.com \
              travel-ai-frontend
   ```

2. **Or use docker-compose.yml:**
   ```yaml
   services:
     frontend:
       image: travel-ai-frontend
       environment:
         - VITE_AWS_REGION=us-east-1
         - VITE_USER_POOL_ID=us-east-1_XXX
         - VITE_USER_POOL_CLIENT_ID=xxx
         - VITE_API_BASE_URL=https://api.example.com
   ```

## Validation

The application automatically validates environment variables at startup. If validation fails, you'll see detailed error messages in the console.

### Common Validation Errors

**Missing required variable:**
```
EnvValidationError: Missing required environment variable: VITE_USER_POOL_ID
```
**Solution:** Add the missing variable to your `.env` file.

**Invalid AWS region:**
```
EnvValidationError: AWS_REGION must be a valid AWS region (e.g., us-east-1)
```
**Solution:** Use a valid AWS region format (e.g., `us-east-1`, `eu-west-1`).

**Invalid User Pool ID:**
```
EnvValidationError: USER_POOL_ID must be a valid Cognito User Pool ID
```
**Solution:** Ensure the format is `us-east-1_XXXXXXXXX`.

**HTTP in production:**
```
EnvValidationError: API_BASE_URL must use HTTPS in production
```
**Solution:** Use HTTPS URLs in production environment.

### Manual Validation

You can manually validate your configuration:

```typescript
import { getEnvConfig } from './config/env';

try {
  const config = getEnvConfig();
  console.log('Configuration is valid:', config);
} catch (error) {
  console.error('Configuration error:', error);
}
```

## Troubleshooting

### Issue: Environment variables not loading

**Symptoms:** Application shows "Missing required environment variable" errors.

**Solutions:**
1. Ensure file is named correctly (`.env.development`, not `.env.dev`)
2. Restart the development server after changing `.env` files
3. Check that variables start with `VITE_` prefix
4. Verify file is in the `frontend/` directory

### Issue: Changes to .env not reflected

**Symptoms:** Updated values don't appear in the application.

**Solutions:**
1. Stop the dev server (`Ctrl+C`)
2. Clear Vite cache: `rm -rf node_modules/.vite`
3. Restart: `npm run dev`

### Issue: Production build fails

**Symptoms:** Build succeeds but app doesn't work in production.

**Solutions:**
1. Ensure all required variables are set in hosting platform
2. Check that production API URL uses HTTPS
3. Verify Cognito credentials are for production User Pool
4. Check browser console for specific errors

### Issue: CORS errors in production

**Symptoms:** API requests fail with CORS errors.

**Solutions:**
1. Verify API_BASE_URL is correct
2. Check API Gateway CORS configuration
3. Ensure Cognito callback URLs include your domain
4. Verify requests use HTTPS

### Issue: Authentication fails

**Symptoms:** Login/signup doesn't work.

**Solutions:**
1. Verify User Pool ID and Client ID are correct
2. Check that User Pool Client has correct settings:
   - Auth flows enabled: USER_PASSWORD_AUTH
   - Refresh token expiration configured
   - Callback URLs configured (for hosted UI)
3. Check CloudWatch logs for Cognito errors

## Best Practices

### Security

1. **Never commit `.env` files with real credentials**
   - Use `.env.example` as a template
   - Add `.env*` to `.gitignore` (except `.env.example`)

2. **Use different credentials for each environment**
   - Separate User Pools for dev/staging/production
   - Different API keys for each environment

3. **Rotate credentials regularly**
   - Update API keys periodically
   - Rotate Cognito client secrets if used

4. **Use secrets management in production**
   - AWS Secrets Manager
   - HashiCorp Vault
   - Cloud provider's secret management

### Development

1. **Document all variables**
   - Add comments in `.env.example`
   - Update this guide when adding new variables

2. **Use feature flags**
   - Test new features in development first
   - Gradually roll out to production

3. **Validate early**
   - Configuration validation runs at startup
   - Catch errors before deployment

4. **Keep `.env.example` updated**
   - Add new variables immediately
   - Include helpful comments

## Additional Resources

- [Vite Environment Variables Documentation](https://vitejs.dev/guide/env-and-mode.html)
- [AWS Amplify Configuration](./AMPLIFY_CONFIGURATION.md)
- [API Client Setup](./AXIOS_SETUP.md)
- [AWS Cognito Documentation](https://docs.aws.amazon.com/cognito/)

## Support

For issues or questions:
1. Check this documentation
2. Review error messages in browser console
3. Check application logs
4. Consult AWS Cognito documentation
5. Contact the development team
