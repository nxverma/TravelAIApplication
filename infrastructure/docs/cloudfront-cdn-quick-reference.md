# CloudFront CDN Quick Reference

## Quick Facts

- **Automatic**: Enabled automatically with AWS Amplify
- **Global**: 400+ edge locations worldwide
- **Cost**: Pay-as-you-go (data transfer + requests)
- **SSL**: Free HTTPS with automatic certificate management
- **Performance**: Low latency, high throughput
- **Availability**: 99.99% SLA

## Quick Start

### 1. Verify CloudFront is Enabled

```bash
# Check CloudFront headers
curl -I https://dev.travelai.com | grep -i "x-amz-cf"

# Expected output:
# X-Cache: Hit from cloudfront
# X-Amz-Cf-Pop: LAX50-C1
# X-Amz-Cf-Id: <request-id>
```

### 2. Run Verification Script

```bash
./infrastructure/scripts/verify-cloudfront-cdn.sh dev.travelai.com dev
```

### 3. Invalidate Cache (After Deployment)

```bash
# Invalidate all files
./infrastructure/scripts/invalidate-cloudfront-cache.sh dev

# Invalidate specific files
./infrastructure/scripts/invalidate-cloudfront-cache.sh dev /index.html

# Invalidate assets directory
./infrastructure/scripts/invalidate-cloudfront-cache.sh dev '/assets/*'
```

## Common Commands

### Check CloudFront Distribution

```bash
# List all distributions
aws cloudfront list-distributions \
  --query "DistributionList.Items[].{Id:Id,Domain:DomainName,Status:Status}" \
  --output table

# Get distribution details
aws cloudfront get-distribution --id <distribution-id>

# Get distribution config
aws cloudfront get-distribution-config --id <distribution-id>
```

### Cache Invalidation

```bash
# Create invalidation (all files)
aws cloudfront create-invalidation \
  --distribution-id <distribution-id> \
  --paths "/*"

# Create invalidation (specific files)
aws cloudfront create-invalidation \
  --distribution-id <distribution-id> \
  --paths "/index.html" "/assets/main.js"

# List invalidations
aws cloudfront list-invalidations \
  --distribution-id <distribution-id>

# Get invalidation status
aws cloudfront get-invalidation \
  --distribution-id <distribution-id> \
  --id <invalidation-id>
```

### Monitoring

```bash
# Get cache hit rate
aws cloudwatch get-metric-statistics \
  --namespace AWS/CloudFront \
  --metric-name CacheHitRate \
  --dimensions Name=DistributionId,Value=<distribution-id> \
  --start-time $(date -u -d '1 hour ago' +%Y-%m-%dT%H:%M:%S) \
  --end-time $(date -u +%Y-%m-%dT%H:%M:%S) \
  --period 300 \
  --statistics Average

# Get request count
aws cloudwatch get-metric-statistics \
  --namespace AWS/CloudFront \
  --metric-name Requests \
  --dimensions Name=DistributionId,Value=<distribution-id> \
  --start-time $(date -u -d '1 hour ago' +%Y-%m-%dT%H:%M:%S) \
  --end-time $(date -u +%Y-%m-%dT%H:%M:%S) \
  --period 300 \
  --statistics Sum

# Get error rate
aws cloudwatch get-metric-statistics \
  --namespace AWS/CloudFront \
  --metric-name 4xxErrorRate \
  --dimensions Name=DistributionId,Value=<distribution-id> \
  --start-time $(date -u -d '1 hour ago' +%Y-%m-%dT%H:%M:%S) \
  --end-time $(date -u +%Y-%m-%dT%H:%M:%S) \
  --period 300 \
  --statistics Average
```

## Cache Behavior Reference

| Content Type | Cache Duration | Cache-Control Header |
|-------------|----------------|---------------------|
| HTML files | No cache | `no-cache, no-store, must-revalidate` |
| JavaScript | 1 year | `public, max-age=31536000, immutable` |
| CSS | 1 year | `public, max-age=31536000, immutable` |
| Images | 1 year | `public, max-age=31536000` |
| Fonts | 1 year | `public, max-age=31536000` |
| JSON/API | No cache | `no-cache` |

## CloudFront Headers

### Request Headers

| Header | Description | Example |
|--------|-------------|---------|
| `X-Forwarded-For` | Client IP address | `203.0.113.1` |
| `CloudFront-Viewer-Country` | Viewer country code | `US` |
| `CloudFront-Is-Mobile-Viewer` | Mobile device detection | `true` |
| `CloudFront-Is-Desktop-Viewer` | Desktop device detection | `true` |

### Response Headers

| Header | Description | Example |
|--------|-------------|---------|
| `X-Cache` | Cache status | `Hit from cloudfront` or `Miss from cloudfront` |
| `X-Amz-Cf-Pop` | Edge location | `LAX50-C1` |
| `X-Amz-Cf-Id` | Request ID | `abc123...` |
| `Age` | Cache age in seconds | `3600` |

## Edge Location Codes

| Code | Location | Region |
|------|----------|--------|
| `IAD` | Ashburn, VA | US East |
| `LAX` | Los Angeles, CA | US West |
| `DFW` | Dallas, TX | US Central |
| `LHR` | London | Europe |
| `FRA` | Frankfurt | Europe |
| `NRT` | Tokyo | Asia |
| `SIN` | Singapore | Asia |
| `SYD` | Sydney | Australia |
| `GRU` | São Paulo | South America |

## Troubleshooting Quick Fixes

### Issue: Content Not Updating

```bash
# 1. Invalidate cache
aws cloudfront create-invalidation \
  --distribution-id <distribution-id> \
  --paths "/*"

# 2. Clear browser cache
# Chrome: Ctrl+Shift+Delete
# Firefox: Ctrl+Shift+Delete

# 3. Hard refresh
# Chrome/Firefox: Ctrl+Shift+R
# Safari: Cmd+Shift+R

# 4. Test with curl (bypasses browser cache)
curl -I https://dev.travelai.com
```

### Issue: Slow Performance

```bash
# 1. Check cache hit rate
curl -I https://dev.travelai.com | grep "X-Cache"

# 2. Check edge location
curl -I https://dev.travelai.com | grep "X-Amz-Cf-Pop"

# 3. Test compression
curl -H "Accept-Encoding: gzip,deflate,br" -I https://dev.travelai.com/assets/main.js | grep "Content-Encoding"

# 4. Check response time
curl -w "@curl-format.txt" -o /dev/null -s https://dev.travelai.com
```

### Issue: High Error Rate

```bash
# 1. Check CloudWatch metrics
aws cloudwatch get-metric-statistics \
  --namespace AWS/CloudFront \
  --metric-name 4xxErrorRate \
  --dimensions Name=DistributionId,Value=<distribution-id> \
  --start-time $(date -u -d '1 hour ago' +%Y-%m-%dT%H:%M:%S) \
  --end-time $(date -u +%Y-%m-%dT%H:%M:%S) \
  --period 300 \
  --statistics Average

# 2. Check access logs
aws s3 ls s3://amplify-logs-bucket/cloudfront-logs/

# 3. Verify origin health
aws cloudfront get-distribution --id <distribution-id> | jq '.Distribution.Origins'
```

## Performance Optimization Checklist

- [ ] Enable compression (automatic)
- [ ] Use versioned filenames (Vite does this)
- [ ] Set long cache durations for static assets
- [ ] Implement code splitting
- [ ] Optimize images (WebP, compression)
- [ ] Preload critical resources
- [ ] Monitor cache hit rate (target > 80%)
- [ ] Use HTTP/2 and HTTP/3 (automatic)
- [ ] Configure security headers
- [ ] Set up performance monitoring

## Cost Optimization Tips

1. **Reduce Asset Sizes**
   - Compress images
   - Minify JavaScript/CSS
   - Use WebP format
   - Enable tree shaking

2. **Increase Cache Hit Rate**
   - Use versioned filenames
   - Set long cache durations
   - Avoid cache-busting query strings

3. **Optimize Invalidations**
   - Use wildcards (`/*` counts as 1 path)
   - Invalidate only when necessary
   - Use versioned filenames to avoid invalidations

4. **Monitor Costs**
   - Set up CloudWatch billing alarms
   - Track data transfer trends
   - Review cost reports monthly

## Monitoring Metrics

### Key Metrics to Track

| Metric | Target | Alert Threshold |
|--------|--------|----------------|
| Cache Hit Rate | > 80% | < 70% |
| 4xx Error Rate | < 5% | > 10% |
| 5xx Error Rate | < 1% | > 5% |
| Response Time | < 500ms | > 2000ms |
| Data Transfer | Monitor | Budget limit |

### CloudWatch Alarms

```bash
# Create alarm for high error rate
aws cloudwatch put-metric-alarm \
  --alarm-name "CloudFront-High-Error-Rate" \
  --alarm-description "Alert when error rate exceeds 5%" \
  --metric-name 4xxErrorRate \
  --namespace AWS/CloudFront \
  --statistic Average \
  --period 300 \
  --evaluation-periods 2 \
  --threshold 5 \
  --comparison-operator GreaterThanThreshold \
  --dimensions Name=DistributionId,Value=<distribution-id>

# Create alarm for low cache hit rate
aws cloudwatch put-metric-alarm \
  --alarm-name "CloudFront-Low-Cache-Hit-Rate" \
  --alarm-description "Alert when cache hit rate below 70%" \
  --metric-name CacheHitRate \
  --namespace AWS/CloudFront \
  --statistic Average \
  --period 300 \
  --evaluation-periods 2 \
  --threshold 70 \
  --comparison-operator LessThanThreshold \
  --dimensions Name=DistributionId,Value=<distribution-id>
```

## Security Best Practices

### Security Headers

Configure in Amplify Console or via CDK:

```yaml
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
      - key: 'Content-Security-Policy'
        value: "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'"
```

### HTTPS Enforcement

- Automatic HTTP to HTTPS redirect (enabled by default)
- TLS 1.2 and TLS 1.3 support
- Free SSL certificates via ACM
- Automatic certificate renewal

## Environment Configuration

| Environment | Domain | Distribution | Cache Behavior |
|------------|--------|--------------|----------------|
| Development | dev.travelai.com | Auto-created | Standard |
| Staging | staging.travelai.com | Auto-created | Standard |
| Production | travelai.com | Auto-created | Optimized |

## Important Notes

- CloudFront is **automatically enabled** with Amplify
- No manual CloudFront configuration required
- Cache invalidation is **automatic** on deployment
- First 1,000 invalidation paths per month are **FREE**
- Wildcard invalidations (`/*`) count as 1 path
- Cache hit rate target: **> 80%**
- Response time target: **< 500ms**
- Error rate target: **< 5%**

## Quick Links

- [CloudFront Documentation](https://docs.aws.amazon.com/cloudfront/)
- [Amplify Hosting Documentation](https://docs.aws.amazon.com/amplify/latest/userguide/welcome.html)
- [CloudFront Pricing](https://aws.amazon.com/cloudfront/pricing/)
- [Cache Invalidation Guide](https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/Invalidation.html)
- [Performance Best Practices](https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/ConfiguringCaching.html)

## Support

For issues or questions:
1. Check CloudFront distribution status in AWS Console
2. Review CloudWatch metrics and logs
3. Run verification script: `./infrastructure/scripts/verify-cloudfront-cdn.sh`
4. Check Amplify build logs
5. Contact AWS Support if needed

---

**Last Updated**: 2024-01-15  
**Version**: 1.0  
**Task**: 19.6 Enable CloudFront CDN
