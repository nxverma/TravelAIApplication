# SSL Certificate Quick Reference

## Overview

AWS Amplify automatically provisions and manages SSL certificates via AWS Certificate Manager (ACM) when custom domains are configured. This guide provides quick commands and procedures for SSL certificate management.

## Quick Facts

- **Cost**: FREE (no charge for SSL certificates)
- **Provisioning**: Automatic when custom domain is added
- **Renewal**: Automatic (60 days before expiration)
- **TLS Version**: TLS 1.2 and TLS 1.3 supported
- **Certificate Authority**: Amazon Trust Services (ATS)
- **Validity**: 13 months (395 days)

## Quick Start

### 1. Certificate Provisioning (Automatic)

When you configure a custom domain (Task 19.4), SSL certificate is automatically requested.

**Timeline**:
- DNS verification: 5-30 minutes
- Certificate issuance: 15-30 minutes
- Total: 20-60 minutes

### 2. DNS Verification

Add the CNAME record provided by Amplify:

```bash
# Get verification record
aws cloudformation describe-stacks \
  --stack-name TravelAIStack-AmplifyStack-dev \
  --query 'Stacks[0].Outputs[?OutputKey==`CertificateVerificationDNSRecord`].OutputValue' \
  --output text
```

**Add to DNS**:
- Type: CNAME
- Name: `_abc123...` (from output)
- Value: `_xyz789...acm-validations.aws.` (from output)
- TTL: 300

### 3. Verify SSL Configuration

```bash
# Quick check
curl -I https://dev.travelai.com

# Comprehensive verification
./infrastructure/scripts/verify-ssl-configuration.sh dev.travelai.com dev

# Certificate health check
./infrastructure/scripts/check-ssl-certificate.sh dev.travelai.com
```

## Common Commands

### Check Certificate Status

```bash
# Domain association status
aws amplify get-domain-association \
  --app-id <app-id> \
  --domain-name travelai.com \
  --query 'domainAssociation.domainStatus'

# Certificate details
openssl s_client -connect dev.travelai.com:443 -servername dev.travelai.com < /dev/null 2>/dev/null | \
  openssl x509 -noout -text
```

### Check Certificate Expiration

```bash
# Quick check
openssl s_client -connect dev.travelai.com:443 -servername dev.travelai.com < /dev/null 2>/dev/null | \
  openssl x509 -noout -dates

# With days remaining
./infrastructure/scripts/check-ssl-certificate.sh dev.travelai.com
```

### Test HTTPS Access

```bash
# Basic test
curl -I https://dev.travelai.com

# Verify redirect
curl -I http://dev.travelai.com

# Check security headers
curl -I https://dev.travelai.com | grep -E "Strict-Transport-Security|X-Frame-Options"
```

### Test TLS Version

```bash
# Test TLS 1.2
openssl s_client -connect dev.travelai.com:443 -tls1_2 -servername dev.travelai.com < /dev/null

# Test TLS 1.3
openssl s_client -connect dev.travelai.com:443 -tls1_3 -servername dev.travelai.com < /dev/null
```

## Domain Status Values

| Status | Meaning | Action Required |
|--------|---------|-----------------|
| `PENDING_VERIFICATION` | Waiting for DNS verification | Add DNS CNAME record |
| `PENDING_DEPLOYMENT` | Certificate issued, deploying | Wait (5-15 minutes) |
| `AVAILABLE` | Certificate active, domain live | None - ready to use |
| `FAILED` | Verification or deployment failed | Check DNS, retry |

## Troubleshooting Quick Fixes

### Certificate Verification Stuck

```bash
# Check DNS propagation
dig _abc123def456.travelai.com CNAME +short

# Verify record is correct
aws amplify get-domain-association \
  --app-id <app-id> \
  --domain-name travelai.com \
  --query 'domainAssociation.certificateVerificationDNSRecord'
```

**Fix**: Ensure CNAME record matches exactly, wait up to 48 hours for DNS propagation.

### SSL Certificate Error in Browser

```bash
# Check certificate details
openssl s_client -connect dev.travelai.com:443 -servername dev.travelai.com < /dev/null 2>/dev/null | \
  openssl x509 -noout -subject -issuer -dates
```

**Fix**: Wait 15-30 minutes for certificate deployment, clear browser cache.

### Mixed Content Warnings

```bash
# Check for HTTP resources
# Open browser console and look for mixed content warnings
```

**Fix**: Update all resource URLs to use HTTPS or protocol-relative URLs (`//`).

### Certificate Expired

```bash
# Check if validation record exists
dig _abc123def456.travelai.com CNAME +short
```

**Fix**: Ensure DNS validation CNAME record is present (required for auto-renewal).

## Security Headers

Add to `amplify.yml` or Amplify Console:

```yaml
customHeaders:
  - pattern: '**/*'
    headers:
      - key: 'Strict-Transport-Security'
        value: 'max-age=31536000; includeSubDomains; preload'
      - key: 'X-Frame-Options'
        value: 'DENY'
      - key: 'X-Content-Type-Options'
        value: 'nosniff'
      - key: 'X-XSS-Protection'
        value: '1; mode=block'
```

## Monitoring

### Set Up Alerts

```bash
# Create SNS topic
aws sns create-topic --name ssl-certificate-alerts

# Subscribe email
aws sns subscribe \
  --topic-arn arn:aws:sns:us-east-1:123456789012:ssl-certificate-alerts \
  --protocol email \
  --notification-endpoint ops@travelai.com
```

### Daily Health Check

Add to cron or CI/CD:

```bash
# Check all environments
./infrastructure/scripts/check-ssl-certificate.sh dev.travelai.com
./infrastructure/scripts/check-ssl-certificate.sh staging.travelai.com
./infrastructure/scripts/check-ssl-certificate.sh travelai.com
```

## Testing Tools

### SSL Labs

```bash
# Open in browser
open https://www.ssllabs.com/ssltest/analyze.html?d=dev.travelai.com

# Target grade: A or A+
```

### Local Testing

```bash
# Run verification script
./infrastructure/scripts/verify-ssl-configuration.sh dev.travelai.com dev

# Expected: All checks pass ✅
```

## Environment Configuration

| Environment | Domain | Certificate | Status |
|------------|--------|-------------|--------|
| Development | dev.travelai.com | *.travelai.com | Auto-managed |
| Staging | staging.travelai.com | *.travelai.com | Auto-managed |
| Production | travelai.com | travelai.com + *.travelai.com | Auto-managed |

**Note**: Single wildcard certificate covers all subdomains.

## Important Reminders

✅ **Do**:
- Keep DNS validation CNAME record in place permanently
- Monitor certificate expiration (set up alerts)
- Use HTTPS for all resources
- Enable security headers
- Test SSL configuration after deployment

❌ **Don't**:
- Remove DNS validation record (breaks auto-renewal)
- Use self-signed certificates
- Ignore certificate expiration warnings
- Mix HTTP and HTTPS content
- Pin certificates (breaks auto-renewal)

## Support Resources

- **Main Documentation**: `infrastructure/docs/TASK-19.5-SSL-CERTIFICATE.md`
- **Domain Setup**: `infrastructure/docs/TASK-19.4-CUSTOM-DOMAIN.md`
- **Verification Script**: `infrastructure/scripts/verify-ssl-configuration.sh`
- **Health Check Script**: `infrastructure/scripts/check-ssl-certificate.sh`

## Quick Links

- [AWS Amplify Console](https://console.aws.amazon.com/amplify/)
- [AWS ACM Console](https://console.aws.amazon.com/acm/)
- [SSL Labs Test](https://www.ssllabs.com/ssltest/)
- [DNS Checker](https://www.whatsmydns.net/)

---

**For detailed information, see**: `infrastructure/docs/TASK-19.5-SSL-CERTIFICATE.md`
