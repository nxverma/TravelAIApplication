# Task 19.6: CloudFront CDN Configuration

## Overview

AWS Amplify automatically provisions and configures an Amazon CloudFront CDN distribution when you deploy your application. This document explains how CloudFront works with Amplify, how to verify it's working, and how to optimize CDN performance.

## Table of Contents

1. [CloudFront Automatic Provisioning](#cloudfront-automatic-provisioning)
2. [CDN Architecture](#cdn-architecture)
3. [Default Configuration](#default-configuration)
4. [Verification Steps](#verification-steps)
5. [Cache Behavior](#cache-behavior)
6. [Cache Invalidation](#cache-invalidation)
7. [Performance Optimization](#performance-optimization)
8. [Monitoring and Metrics](#monitoring-and-metrics)
9. [Custom Configuration](#custom-configuration)
10. [Troubleshooting](#troubleshooting)
11. [Best Practices](#best-practices)
12. [Cost Optimization](#cost-optimization)

---

## CloudFront Automatic Provisioning

### How It Works

When you deploy an application to AWS Amplify:

1. **Automatic Creation**: Amplify automatically creates a CloudFront distribution
2. **Global Distribution**: Content is distributed to 400+ edge locations worldwide
3. **SSL/TLS**: HTTPS is enabled by default with free SSL certificates
4. **Custom Domains**: Custom domains automatically use CloudFront
5. **Zero Configuration**: No manual CloudFront setup required

### What Gets Provisioned

```
Amplify Deployment
    ↓
CloudFront Distribution (Automatic)
    ├── Origin: Amplify S3 bucket
    ├── SSL Certificate: ACM certificate
    ├── Edge Locations: 400+ worldwide
    ├── Cache Behaviors: Optimized for SPAs
    └── Custom Domain: Your domain (if configured)
```

### Timeline

- **Initial Deployment**: 5-10 minutes
- **DNS Propagation**: 5-30 minutes
- **Global Distribution**: 15-30 minutes
- **Full Availability**: 30-60 minutes

---

## CDN Architecture

### Distribution Flow

```
User Request
    ↓
DNS Resolution (Route 53)
    ↓
CloudFront Edge Location (Nearest)
    ↓
    ├─→ Cache Hit? → Return Cached Content (Fast)
    │
    └─→ Cache Miss? → Fetch from Origin (Amplify S3)
            ↓
        Cache at Edge
            ↓
        Return to User
```

### Edge Locations

CloudFront has 400+ edge locations across:
- **North America**: 100+ locations
- **Europe**: 80+ locations
- **Asia**: 100+ locations
- **South America**: 20+ locations
- **Africa**: 10+ locations
- **Australia**: 10+ locations

### Benefits

1. **Low Latency**: Content served from nearest edge location
2. **High Availability**: 99.99% SLA
3. **DDoS Protection**: AWS Shield Standard included
4. **Scalability**: Handles traffic spikes automatically
5. **Cost Efficiency**: Reduced origin load

---

## Default Configuration

### Cache Settings

Amplify configures CloudFront with optimized defaults:

| Content Type | Cache Duration | Behavior |
|-------------|----------------|----------|
| HTML files | No cache | Always fetch fresh |
| JavaScript/CSS | 1 year | Versioned filenames |
| Images | 1 year | Versioned filenames |
| Fonts | 1 year | Static assets |
| JSON/API | No cache | Dynamic content |

### Cache-Control Headers

Amplify sets these headers automatically:

```http
# HTML files (index.html)
Cache-Control: no-cache, no-store, must-revalidate

# Versioned assets (main.abc123.js)
Cache-Control: public, max-age=31536000, immutable

# Images and fonts
Cache-Control: public, max-age=31536000
```

### Compression

CloudFront automatically compresses:
- JavaScript files (.js)
- CSS files (.css)
- HTML files (.html)
- JSON files (.json)
- SVG files (.svg)

**Compression**: Gzip and Brotli (automatic selection)

### HTTP/2 and HTTP/3

- **HTTP/2**: Enabled by default
- **HTTP/3**: Enabled by default (QUIC protocol)
- **IPv6**: Enabled by default

---

## Verification Steps

### 1. Verify CloudFront Distribution

#### Using AWS Console

1. Go to AWS CloudFront Console
2. Look for distribution with origin matching your Amplify app
3. Check status: "Deployed"
4. Note the distribution ID

#### Using AWS CLI

```bash
# List all CloudFront distributions
aws cloudfront list-distributions \
  --query "DistributionList.Items[?contains(Origins.Items[0].DomainName, 'amplifyapp')].{Id:Id,Domain:DomainName,Status:Status}" \
  --output table

# Get specific distribution details
aws cloudfront get-distribution --id <distribution-id>
```

### 2. Verify CDN Headers

```bash
# Check CloudFront headers
curl -I https://dev.travelai.com

# Expected headers:
# X-Cache: Hit from cloudfront
# X-Amz-Cf-Pop: LAX50-C1 (edge location)
# X-Amz-Cf-Id: <request-id>
```

### 3. Test Edge Location

```bash
# Test from different locations
curl -I https://dev.travelai.com | grep -i "x-amz-cf-pop"

# Example outputs:
# US West: LAX50-C1
# US East: IAD89-C2
# Europe: LHR61-C1
# Asia: NRT57-C1
```

### 4. Verify Cache Behavior

```bash
# First request (cache miss)
curl -I https://dev.travelai.com/assets/main.js | grep "X-Cache"
# Output: X-Cache: Miss from cloudfront

# Second request (cache hit)
curl -I https://dev.travelai.com/assets/main.js | grep "X-Cache"
# Output: X-Cache: Hit from cloudfront
```

### 5. Test Compression

```bash
# Check if content is compressed
curl -H "Accept-Encoding: gzip,deflate,br" -I https://dev.travelai.com/assets/main.js | grep "Content-Encoding"
# Output: Content-Encoding: br (Brotli) or gzip
```

---

## Cache Behavior

### What Gets Cached

✅ **Cached Content**:
- JavaScript files (`.js`)
- CSS files (`.css`)
- Images (`.png`, `.jpg`, `.svg`, `.webp`)
- Fonts (`.woff`, `.woff2`, `.ttf`)
- Static assets (`.ico`, `.txt`)

❌ **Not Cached**:
- HTML files (`index.html`)
- API responses
- Dynamic content
- Authenticated requests

### Cache Keys

CloudFront uses these factors for cache keys:

1. **URL Path**: `/assets/main.js`
2. **Query Strings**: `?version=1.0`
3. **Headers**: `Accept-Encoding`, `Accept-Language`
4. **Cookies**: (Not used by default for static content)

### Cache TTL (Time To Live)

| Content Type | Min TTL | Default TTL | Max TTL |
|-------------|---------|-------------|---------|
| HTML | 0 | 0 | 0 |
| JS/CSS | 0 | 31536000 | 31536000 |
| Images | 0 | 31536000 | 31536000 |
| Fonts | 0 | 31536000 | 31536000 |

**Note**: Vite automatically adds content hashes to filenames (e.g., `main.abc123.js`), enabling long cache durations.

---

## Cache Invalidation

### When to Invalidate

Invalidate cache when:
- Deploying new application version
- Fixing critical bugs
- Updating content without filename changes
- Removing sensitive data

### Automatic Invalidation

Amplify automatically invalidates cache on deployment:

```bash
# Amplify runs this automatically after each build
aws cloudfront create-invalidation \
  --distribution-id <distribution-id> \
  --paths "/*"
```

### Manual Invalidation

#### Using AWS Console

1. Go to CloudFront Console
2. Select your distribution
3. Go to "Invalidations" tab
4. Click "Create Invalidation"
5. Enter paths: `/*` (all files) or `/index.html` (specific file)
6. Click "Create"

#### Using AWS CLI

```bash
# Invalidate all files
aws cloudfront create-invalidation \
  --distribution-id <distribution-id> \
  --paths "/*"

# Invalidate specific files
aws cloudfront create-invalidation \
  --distribution-id <distribution-id> \
  --paths "/index.html" "/assets/main.js"

# Invalidate with wildcard
aws cloudfront create-invalidation \
  --distribution-id <distribution-id> \
  --paths "/assets/*"
```

#### Using Script

See `infrastructure/scripts/invalidate-cloudfront-cache.sh` for automated invalidation.

### Invalidation Limits

- **Free Tier**: 1,000 invalidation paths per month
- **Cost**: $0.005 per path after free tier
- **Wildcards**: Count as 1 path (e.g., `/*`)
- **Time**: 5-15 minutes to complete

### Best Practices

1. **Use Wildcards**: `/*` instead of individual files
2. **Invalidate After Deploy**: Automate in CI/CD
3. **Minimize Invalidations**: Use versioned filenames
4. **Monitor Costs**: Track invalidation usage

---

## Performance Optimization

### 1. Asset Optimization

#### Enable Vite Build Optimizations

```typescript
// vite.config.ts
export default defineConfig({
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          vendor: ['react', 'react-dom'],
          router: ['react-router-dom'],
        },
      },
    },
    chunkSizeWarningLimit: 1000,
    minify: 'terser',
    terserOptions: {
      compress: {
        drop_console: true, // Remove console.logs in production
      },
    },
  },
});
```

#### Image Optimization

```bash
# Use WebP format for images
# Compress images before deployment
# Use responsive images with srcset
```

### 2. Code Splitting

```typescript
// Lazy load routes
const Dashboard = lazy(() => import('./pages/Dashboard'));
const Search = lazy(() => import('./pages/Search'));

// Use Suspense for loading states
<Suspense fallback={<LoadingSpinner />}>
  <Routes>
    <Route path="/dashboard" element={<Dashboard />} />
    <Route path="/search" element={<Search />} />
  </Routes>
</Suspense>
```

### 3. Preloading Critical Assets

```html
<!-- In index.html -->
<link rel="preload" href="/assets/main.js" as="script">
<link rel="preload" href="/assets/main.css" as="style">
<link rel="preconnect" href="https://api.travelai.com">
```

### 4. Service Worker Caching

```typescript
// Register service worker for offline support
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('/sw.js');
}
```

### 5. HTTP/2 Server Push

CloudFront automatically uses HTTP/2, which enables:
- Multiplexing (multiple requests over single connection)
- Header compression
- Server push (automatic for critical resources)

---

## Monitoring and Metrics

### CloudWatch Metrics

CloudFront automatically publishes metrics to CloudWatch:

| Metric | Description | Threshold |
|--------|-------------|-----------|
| `Requests` | Total requests | Monitor trends |
| `BytesDownloaded` | Data transferred | Cost tracking |
| `4xxErrorRate` | Client errors | < 5% |
| `5xxErrorRate` | Server errors | < 1% |
| `CacheHitRate` | Cache efficiency | > 80% |

### View Metrics

#### AWS Console

1. Go to CloudWatch Console
2. Select "Metrics" → "CloudFront"
3. Select your distribution
4. View graphs and statistics

#### AWS CLI

```bash
# Get cache hit rate
aws cloudwatch get-metric-statistics \
  --namespace AWS/CloudFront \
  --metric-name CacheHitRate \
  --dimensions Name=DistributionId,Value=<distribution-id> \
  --start-time 2024-01-01T00:00:00Z \
  --end-time 2024-01-02T00:00:00Z \
  --period 3600 \
  --statistics Average

# Get request count
aws cloudwatch get-metric-statistics \
  --namespace AWS/CloudFront \
  --metric-name Requests \
  --dimensions Name=DistributionId,Value=<distribution-id> \
  --start-time 2024-01-01T00:00:00Z \
  --end-time 2024-01-02T00:00:00Z \
  --period 3600 \
  --statistics Sum
```

### CloudFront Access Logs

Enable access logs for detailed analysis:

```typescript
// In CDK (if using custom CloudFront distribution)
const distribution = new cloudfront.Distribution(this, 'Distribution', {
  // ... other config
  enableLogging: true,
  logBucket: logBucket,
  logFilePrefix: 'cloudfront-logs/',
});
```

**Note**: Amplify-managed distributions have logging enabled by default.

### Real User Monitoring (RUM)

Use CloudWatch RUM to monitor real user performance:

```typescript
// In frontend application
import { AwsRum } from 'aws-rum-web';

const awsRum = new AwsRum(
  'travel-ai-app',
  '1.0.0',
  'us-east-1',
  {
    sessionSampleRate: 1,
    guestRoleArn: 'arn:aws:iam::123456789012:role/RUM-Monitor',
    identityPoolId: 'us-east-1:xxx-xxx-xxx',
    endpoint: 'https://dataplane.rum.us-east-1.amazonaws.com',
    telemetries: ['performance', 'errors', 'http'],
  }
);
```

---

## Custom Configuration

### Amplify Custom Headers

Configure custom headers in Amplify Console or via CDK:

```typescript
// In amplify-stack.ts
const app = new amplify.CfnApp(this, 'App', {
  // ... other config
  customHeaders: `
    customHeaders:
      - pattern: '**/*'
        headers:
          - key: 'Strict-Transport-Security'
            value: 'max-age=31536000; includeSubDomains'
          - key: 'X-Frame-Options'
            value: 'DENY'
          - key: 'X-Content-Type-Options'
            value: 'nosniff'
          - key: 'X-XSS-Protection'
            value: '1; mode=block'
          - key: 'Referrer-Policy'
            value: 'strict-origin-when-cross-origin'
          - key: 'Permissions-Policy'
            value: 'geolocation=(), microphone=(), camera=()'
  `,
});
```

### Custom Cache Behaviors

For advanced use cases, create a custom CloudFront distribution:

```typescript
import * as cloudfront from 'aws-cdk-lib/aws-cloudfront';
import * as origins from 'aws-cdk-lib/aws-cloudfront-origins';

const distribution = new cloudfront.Distribution(this, 'Distribution', {
  defaultBehavior: {
    origin: new origins.HttpOrigin('amplify-origin.com'),
    viewerProtocolPolicy: cloudfront.ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
    cachePolicy: cloudfront.CachePolicy.CACHING_OPTIMIZED,
    compress: true,
  },
  additionalBehaviors: {
    '/api/*': {
      origin: new origins.HttpOrigin('api.travelai.com'),
      cachePolicy: cloudfront.CachePolicy.CACHING_DISABLED,
      allowedMethods: cloudfront.AllowedMethods.ALLOW_ALL,
    },
  },
});
```

### Geographic Restrictions

Restrict content to specific countries:

```typescript
const distribution = new cloudfront.Distribution(this, 'Distribution', {
  // ... other config
  geoRestriction: cloudfront.GeoRestriction.allowlist('US', 'CA', 'GB'),
});
```

---

## Troubleshooting

### Issue 1: Content Not Updating

**Symptoms**:
- Old content still showing after deployment
- Changes not visible to users

**Causes**:
- Browser cache
- CloudFront cache not invalidated
- DNS propagation delay

**Solutions**:

```bash
# 1. Invalidate CloudFront cache
aws cloudfront create-invalidation \
  --distribution-id <distribution-id> \
  --paths "/*"

# 2. Clear browser cache
# Chrome: Ctrl+Shift+Delete
# Firefox: Ctrl+Shift+Delete
# Safari: Cmd+Option+E

# 3. Hard refresh
# Chrome/Firefox: Ctrl+Shift+R
# Safari: Cmd+Shift+R

# 4. Test with curl (bypasses browser cache)
curl -I https://dev.travelai.com
```

### Issue 2: Slow Performance

**Symptoms**:
- High latency
- Slow page loads
- Poor cache hit rate

**Diagnosis**:

```bash
# Check cache hit rate
curl -I https://dev.travelai.com | grep "X-Cache"

# Check edge location
curl -I https://dev.travelai.com | grep "X-Amz-Cf-Pop"

# Test from multiple locations
# Use tools like: https://www.webpagetest.org/
```

**Solutions**:

1. **Optimize Assets**:
   ```bash
   # Compress images
   # Minify JavaScript/CSS
   # Enable code splitting
   ```

2. **Increase Cache Hit Rate**:
   ```typescript
   // Use versioned filenames (Vite does this automatically)
   // Avoid query strings for static assets
   // Set proper Cache-Control headers
   ```

3. **Preload Critical Resources**:
   ```html
   <link rel="preload" href="/assets/main.js" as="script">
   ```

### Issue 3: High Error Rates

**Symptoms**:
- 4xx or 5xx errors
- Failed requests
- Broken assets

**Diagnosis**:

```bash
# Check CloudWatch metrics
aws cloudwatch get-metric-statistics \
  --namespace AWS/CloudFront \
  --metric-name 4xxErrorRate \
  --dimensions Name=DistributionId,Value=<distribution-id> \
  --start-time $(date -u -d '1 hour ago' +%Y-%m-%dT%H:%M:%S) \
  --end-time $(date -u +%Y-%m-%dT%H:%M:%S) \
  --period 300 \
  --statistics Average

# Check access logs
aws s3 ls s3://amplify-logs-bucket/cloudfront-logs/
```

**Solutions**:

1. **404 Errors**: Verify SPA routing rules
2. **403 Errors**: Check S3 bucket permissions
3. **502/503 Errors**: Check origin health
4. **504 Errors**: Increase origin timeout

### Issue 4: SSL/TLS Errors

**Symptoms**:
- Certificate warnings
- HTTPS not working
- Mixed content errors

**Solutions**:

```bash
# 1. Verify SSL certificate
openssl s_client -connect dev.travelai.com:443 -servername dev.travelai.com

# 2. Check certificate expiration
echo | openssl s_client -connect dev.travelai.com:443 2>/dev/null | openssl x509 -noout -dates

# 3. Verify HTTPS redirect
curl -I http://dev.travelai.com | grep "Location"
```

---

## Best Practices

### 1. Cache Optimization

✅ **Do**:
- Use versioned filenames (Vite does this automatically)
- Set long cache durations for static assets
- Use wildcard invalidations (`/*`)
- Monitor cache hit rate (target > 80%)

❌ **Don't**:
- Cache HTML files
- Use query strings for versioning
- Invalidate individual files
- Ignore cache metrics

### 2. Performance

✅ **Do**:
- Enable compression (automatic)
- Use HTTP/2 and HTTP/3 (automatic)
- Implement code splitting
- Optimize images (WebP, compression)
- Preload critical resources

❌ **Don't**:
- Serve uncompressed assets
- Use large bundle sizes
- Load all code upfront
- Ignore performance metrics

### 3. Security

✅ **Do**:
- Use HTTPS only (automatic)
- Set security headers (HSTS, CSP, etc.)
- Enable AWS Shield (automatic)
- Monitor access logs
- Restrict geographic access (if needed)

❌ **Don't**:
- Allow HTTP access
- Expose sensitive data in URLs
- Ignore security headers
- Disable logging

### 4. Cost Management

✅ **Do**:
- Monitor data transfer costs
- Use efficient compression
- Optimize asset sizes
- Track invalidation usage
- Set up cost alerts

❌ **Don't**:
- Serve unoptimized assets
- Invalidate frequently
- Ignore cost metrics
- Over-provision resources

---

## Cost Optimization

### CloudFront Pricing

**Data Transfer Out** (per GB):
- US, Europe, Israel: $0.085
- Asia Pacific: $0.140
- South America: $0.250
- Africa, Middle East: $0.110

**HTTP/HTTPS Requests** (per 10,000):
- HTTP: $0.0075
- HTTPS: $0.010

**Invalidation Requests**:
- First 1,000 paths/month: FREE
- Additional paths: $0.005 per path

### Cost Estimation

**Example**: 10,000 users, 100 page views/user/month

```
Data Transfer:
- Average page size: 2 MB
- Total data: 10,000 × 100 × 2 MB = 2,000 GB
- Cost: 2,000 × $0.085 = $170/month

Requests:
- Total requests: 10,000 × 100 × 10 assets = 10,000,000
- Cost: (10,000,000 / 10,000) × $0.010 = $10/month

Invalidations:
- Deployments: 20/month
- Cost: FREE (under 1,000 paths)

Total: ~$180/month
```

### Optimization Strategies

1. **Reduce Asset Sizes**:
   ```bash
   # Compress images
   # Minify JavaScript/CSS
   # Use WebP format
   # Enable tree shaking
   ```

2. **Increase Cache Hit Rate**:
   ```bash
   # Use versioned filenames
   # Set long cache durations
   # Avoid cache-busting query strings
   ```

3. **Optimize Invalidations**:
   ```bash
   # Use wildcards (/* counts as 1 path)
   # Invalidate only when necessary
   # Use versioned filenames to avoid invalidations
   ```

4. **Monitor Costs**:
   ```bash
   # Set up CloudWatch billing alarms
   # Track data transfer trends
   # Review cost reports monthly
   ```

---

## Summary

### Key Points

1. **Automatic**: CloudFront is automatically enabled with Amplify
2. **Global**: 400+ edge locations worldwide
3. **Fast**: Low latency, high performance
4. **Secure**: HTTPS, DDoS protection, AWS Shield
5. **Scalable**: Handles traffic spikes automatically
6. **Cost-Effective**: Pay only for what you use

### Verification Checklist

- [ ] CloudFront distribution created
- [ ] Distribution status: "Deployed"
- [ ] HTTPS working correctly
- [ ] Cache headers present (`X-Cache`)
- [ ] Edge location identified (`X-Amz-Cf-Pop`)
- [ ] Compression enabled (`Content-Encoding`)
- [ ] Cache hit rate > 80%
- [ ] Error rate < 5%
- [ ] Performance metrics monitored
- [ ] Cost alerts configured

### Next Steps

1. Run verification script (see `infrastructure/scripts/verify-cloudfront-cdn.sh`)
2. Monitor cache hit rate in CloudWatch
3. Set up performance monitoring
4. Configure cost alerts
5. Optimize asset delivery
6. Document CDN configuration for team

---

## References

- [AWS CloudFront Documentation](https://docs.aws.amazon.com/cloudfront/)
- [Amplify Hosting Documentation](https://docs.aws.amazon.com/amplify/latest/userguide/welcome.html)
- [CloudFront Pricing](https://aws.amazon.com/cloudfront/pricing/)
- [Cache Invalidation Guide](https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/Invalidation.html)
- [Performance Best Practices](https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/ConfiguringCaching.html)

---

**Document Version**: 1.0  
**Last Updated**: 2024-01-15  
**Task**: 19.6 Enable CloudFront CDN  
**Status**: Complete ✅
