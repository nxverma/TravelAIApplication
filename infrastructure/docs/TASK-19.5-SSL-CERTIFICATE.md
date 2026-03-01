# Task 19.5: SSL Certificate Configuration for AWS Amplify

## Overview

This document provides comprehensive guidance for SSL/TLS certificate management in AWS Amplify. AWS Amplify automatically provisions, manages, and renews SSL certificates through AWS Certificate Manager (ACM) when custom domains are configured.

## Key Points

- **Automatic Provisioning**: SSL certificates are automatically created when you add a custom domain
- **Free of Charge**: Certificates are provided at no additional cost
- **Auto-Renewal**: Certificates are automatically renewed before expiration
- **Managed Service**: No manual certificate management required
- **TLS 1.2+**: Modern encryption standards enforced by default

## How SSL Certificates Work in Amplify

### 1. Certificate Lifecycle

```
Custom Domain Added → Certificate Request → DNS Verification → 
Certificate Issued → Certificate Active → Auto-Renewal (before expiry)
```

### 2. Certificate Provisioning Process

When you configure a custom domain in Amplify (Task 19.4):

1. **Domain Association**: Amplify creates a domain association
2. **Certificate Request**: ACM automatically requests an SSL certificate
3. **DNS Verification**: ACM generates a CNAME record for domain ownership verification
4. **Verification Wait**: You add the CNAME record to your DNS provider
5. **Certificate Issuance**: ACM validates ownership and issues the certificate
6. **Certificate Deployment**: Certificate is deployed to CloudFront distribution
7. **HTTPS Enabled**: Your domain is now accessible via HTTPS

**Timeline**: 5-30 minutes after DNS verification (typically 15 minutes)

### 3. Certificate Specifications


**Certificate Authority**: Amazon Trust Services (ATS)
**Encryption**: RSA 2048-bit or higher
**Signature Algorithm**: SHA-256
**TLS Versions Supported**: TLS 1.2, TLS 1.3
**Validity Period**: 13 months (395 days)
**Renewal**: Automatic, 60 days before expiration
**Wildcard Support**: Yes (for subdomains)

## Certificate Verification

### DNS Verification Method

AWS Amplify uses DNS validation to verify domain ownership. This is the only verification method supported.

#### Step 1: Retrieve Verification Record

After deploying your Amplify stack with custom domain configuration:

```bash
# Get certificate verification DNS record
aws cloudformation describe-stacks \
  --stack-name TravelAIStack-AmplifyStack-dev \
  --query 'Stacks[0].Outputs[?OutputKey==`CertificateVerificationDNSRecord`].OutputValue' \
  --output text
```

**Example Output**:
```
_a1b2c3d4e5f6.travelai.com CNAME _x1y2z3a4b5c6.acm-validations.aws.
```

#### Step 2: Add DNS Record

Add the CNAME record to your DNS provider:

**Record Details**:
- **Type**: CNAME
- **Name**: `_a1b2c3d4e5f6` (from output)
- **Value**: `_x1y2z3a4b5c6.acm-validations.aws.` (from output)
- **TTL**: 300 seconds (5 minutes)

**Route 53 Example**:
```bash
HOSTED_ZONE_ID="Z1234567890ABC"

aws route53 change-resource-record-sets \
  --hosted-zone-id $HOSTED_ZONE_ID \
  --change-batch '{
    "Changes": [{
      "Action": "CREATE",
      "ResourceRecordSet": {
        "Name": "_a1b2c3d4e5f6.travelai.com",
        "Type": "CNAME",
        "TTL": 300,
        "ResourceRecords": [{"Value": "_x1y2z3a4b5c6.acm-validations.aws."}]
      }
    }]
  }'
```

#### Step 3: Verify DNS Propagation


```bash
# Check if DNS record is propagated
dig _a1b2c3d4e5f6.travelai.com CNAME +short

# Expected output: _x1y2z3a4b5c6.acm-validations.aws.
```

**Wait Time**: DNS propagation typically takes 5-30 minutes, but can take up to 48 hours.

#### Step 4: Monitor Certificate Status

```bash
# Check domain association status
aws amplify get-domain-association \
  --app-id <amplify-app-id> \
  --domain-name travelai.com \
  --query 'domainAssociation.{Status:domainStatus,Certificate:certificateVerificationDNSRecord}' \
  --output table
```

**Status Values**:
- `PENDING_VERIFICATION`: Waiting for DNS verification
- `PENDING_DEPLOYMENT`: Certificate issued, deploying to CloudFront
- `AVAILABLE`: Certificate active and domain accessible via HTTPS
- `FAILED`: Verification or deployment failed

## Certificate Monitoring

### Check Certificate Details

#### Via Browser

1. Navigate to your domain: `https://dev.travelai.com`
2. Click the padlock icon in the address bar
3. Click "Certificate" or "Connection is secure"
4. View certificate details:
   - Issued to: `*.travelai.com` or `travelai.com`
   - Issued by: Amazon Trust Services
   - Valid from/to dates
   - Public key algorithm: RSA 2048-bit

#### Via OpenSSL

```bash
# Check certificate details
openssl s_client -connect dev.travelai.com:443 -servername dev.travelai.com < /dev/null 2>/dev/null | \
  openssl x509 -noout -text

# Check certificate expiration
openssl s_client -connect dev.travelai.com:443 -servername dev.travelai.com < /dev/null 2>/dev/null | \
  openssl x509 -noout -dates

# Check certificate chain
openssl s_client -connect dev.travelai.com:443 -servername dev.travelai.com -showcerts < /dev/null
```

#### Via AWS CLI

```bash
# List certificates in ACM
aws acm list-certificates \
  --certificate-statuses ISSUED \
  --query 'CertificateSummaryList[?DomainName==`travelai.com`]' \
  --output table

# Get certificate details
aws acm describe-certificate \
  --certificate-arn <certificate-arn> \
  --query 'Certificate.{Domain:DomainName,Status:Status,Issuer:Issuer,NotAfter:NotAfter,InUse:InUseBy}' \
  --output table
```

### Certificate Health Checks


Create a script to monitor certificate health:

```bash
#!/bin/bash
# File: infrastructure/scripts/check-ssl-certificate.sh

DOMAIN=$1

if [ -z "$DOMAIN" ]; then
  echo "Usage: $0 <domain>"
  exit 1
fi

echo "Checking SSL certificate for $DOMAIN..."
echo ""

# Check if domain is accessible
if ! curl -s -o /dev/null -w "%{http_code}" https://$DOMAIN | grep -q "200\|301\|302"; then
  echo "❌ Domain is not accessible"
  exit 1
fi

# Get certificate expiration
EXPIRY=$(openssl s_client -connect $DOMAIN:443 -servername $DOMAIN < /dev/null 2>/dev/null | \
  openssl x509 -noout -enddate | cut -d= -f2)

echo "✅ Certificate Status: Active"
echo "📅 Expires: $EXPIRY"

# Calculate days until expiration
EXPIRY_EPOCH=$(date -d "$EXPIRY" +%s 2>/dev/null || date -j -f "%b %d %T %Y %Z" "$EXPIRY" +%s)
NOW_EPOCH=$(date +%s)
DAYS_LEFT=$(( ($EXPIRY_EPOCH - $NOW_EPOCH) / 86400 ))

echo "⏰ Days until expiration: $DAYS_LEFT"

if [ $DAYS_LEFT -lt 30 ]; then
  echo "⚠️  WARNING: Certificate expires in less than 30 days"
elif [ $DAYS_LEFT -lt 60 ]; then
  echo "ℹ️  Certificate will be auto-renewed soon"
else
  echo "✅ Certificate is valid"
fi

# Check TLS version
echo ""
echo "🔒 TLS Version:"
openssl s_client -connect $DOMAIN:443 -servername $DOMAIN < /dev/null 2>/dev/null | \
  grep "Protocol" | head -1

# Check cipher suite
echo ""
echo "🔐 Cipher Suite:"
openssl s_client -connect $DOMAIN:443 -servername $DOMAIN < /dev/null 2>/dev/null | \
  grep "Cipher" | head -1
```

**Usage**:
```bash
chmod +x infrastructure/scripts/check-ssl-certificate.sh
./infrastructure/scripts/check-ssl-certificate.sh dev.travelai.com
```

## Automatic Certificate Renewal

### How Auto-Renewal Works

1. **Renewal Trigger**: ACM starts renewal process 60 days before expiration
2. **DNS Validation**: ACM checks the existing DNS validation record
3. **Certificate Issuance**: New certificate is issued automatically
4. **Deployment**: New certificate is deployed to CloudFront without downtime
5. **Completion**: Old certificate is retired after new one is active

**Important**: The DNS validation CNAME record must remain in place for auto-renewal to work.

### Renewal Timeline


| Days Before Expiry | Action |
|-------------------|--------|
| 60 days | ACM begins renewal process |
| 45 days | First renewal attempt |
| 30 days | Retry if previous attempts failed |
| 15 days | Final retry attempts |
| 0 days | Certificate expires (if renewal failed) |

### Monitoring Renewal Status

Set up CloudWatch alarms for certificate expiration:

```bash
# Create SNS topic for alerts
aws sns create-topic --name ssl-certificate-alerts

# Subscribe email to topic
aws sns subscribe \
  --topic-arn arn:aws:sns:us-east-1:123456789012:ssl-certificate-alerts \
  --protocol email \
  --notification-endpoint ops@travelai.com

# Create EventBridge rule for ACM events
aws events put-rule \
  --name acm-certificate-renewal \
  --event-pattern '{
    "source": ["aws.acm"],
    "detail-type": ["ACM Certificate Approaching Expiration"]
  }'

# Add SNS as target
aws events put-targets \
  --rule acm-certificate-renewal \
  --targets "Id"="1","Arn"="arn:aws:sns:us-east-1:123456789012:ssl-certificate-alerts"
```

### Manual Renewal (If Needed)

Normally not required, but if auto-renewal fails:

1. **Check DNS Record**: Ensure validation CNAME is still present
2. **Verify Domain**: Confirm domain is still owned by you
3. **Contact Support**: If issues persist, contact AWS Support

**Note**: You cannot manually renew ACM certificates. They renew automatically or you must request a new certificate.

## Security Best Practices

### 1. TLS Configuration

Amplify enforces modern TLS standards by default:

- **Minimum TLS Version**: TLS 1.2
- **Recommended**: TLS 1.3 (supported)
- **Deprecated**: TLS 1.0, TLS 1.1 (disabled)

**Verify TLS Version**:
```bash
# Test TLS 1.2
openssl s_client -connect dev.travelai.com:443 -tls1_2 -servername dev.travelai.com < /dev/null

# Test TLS 1.3
openssl s_client -connect dev.travelai.com:443 -tls1_3 -servername dev.travelai.com < /dev/null
```

### 2. HTTPS Enforcement

Amplify automatically redirects HTTP to HTTPS. Verify this is enabled:

**Via Console**:
1. Go to AWS Amplify Console
2. Select your app
3. Go to "App settings" → "General"
4. Verify "Redirect HTTP to HTTPS" is enabled

**Test Redirect**:
```bash
# Should return 301 or 302 redirect
curl -I http://dev.travelai.com

# Expected response:
# HTTP/1.1 301 Moved Permanently
# Location: https://dev.travelai.com/
```

### 3. Security Headers


Configure security headers in your Amplify app to enhance SSL/TLS security:

**Add to `amplify.yml`** (or configure in Amplify Console):

```yaml
customHeaders:
  - pattern: '**/*'
    headers:
      # Enforce HTTPS for 1 year
      - key: 'Strict-Transport-Security'
        value: 'max-age=31536000; includeSubDomains; preload'
      
      # Prevent clickjacking
      - key: 'X-Frame-Options'
        value: 'DENY'
      
      # Prevent MIME type sniffing
      - key: 'X-Content-Type-Options'
        value: 'nosniff'
      
      # Enable XSS protection
      - key: 'X-XSS-Protection'
        value: '1; mode=block'
      
      # Content Security Policy
      - key: 'Content-Security-Policy'
        value: "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; font-src 'self' data:; connect-src 'self' https://api.travelai.com"
      
      # Referrer Policy
      - key: 'Referrer-Policy'
        value: 'strict-origin-when-cross-origin'
      
      # Permissions Policy
      - key: 'Permissions-Policy'
        value: 'geolocation=(), microphone=(), camera=()'
```

**Verify Headers**:
```bash
curl -I https://dev.travelai.com | grep -E "Strict-Transport-Security|X-Frame-Options|X-Content-Type-Options"
```

### 4. Certificate Pinning (Advanced)

For mobile apps or high-security requirements, consider certificate pinning:

**Not Recommended for Web Apps**: Certificate pinning can cause issues with auto-renewal.

**For Mobile Apps**:
- Pin to the Amazon Trust Services root CA
- Update pins before certificate renewal
- Implement backup pins

### 5. HSTS Preload

Submit your domain to the HSTS preload list for maximum security:

**Prerequisites**:
1. Serve a valid certificate
2. Redirect HTTP to HTTPS
3. Serve HSTS header on all subdomains
4. HSTS max-age of at least 1 year
5. Include `includeSubDomains` directive
6. Include `preload` directive

**Submit to Preload List**:
Visit https://hstspreload.org/ and submit `travelai.com`

**Warning**: HSTS preload is difficult to undo. Test thoroughly before submitting.

## Troubleshooting

### Issue 1: Certificate Verification Pending

**Symptom**: Domain status stuck at "PENDING_VERIFICATION" for more than 30 minutes.

**Diagnosis**:
```bash
# Check if DNS record exists
dig _a1b2c3d4e5f6.travelai.com CNAME +short

# Check domain association status
aws amplify get-domain-association \
  --app-id <app-id> \
  --domain-name travelai.com \
  --query 'domainAssociation.domainStatus'
```

**Solutions**:
1. Verify CNAME record is correctly added to DNS
2. Check for typos in record name or value
3. Ensure no conflicting DNS records
4. Wait for DNS propagation (up to 48 hours)
5. Delete and recreate domain association if stuck


### Issue 2: SSL Certificate Errors in Browser

**Symptom**: Browser shows "Your connection is not private" or "NET::ERR_CERT_AUTHORITY_INVALID"

**Diagnosis**:
```bash
# Check certificate details
openssl s_client -connect dev.travelai.com:443 -servername dev.travelai.com < /dev/null 2>/dev/null | \
  openssl x509 -noout -subject -issuer -dates

# Test SSL configuration
curl -vI https://dev.travelai.com 2>&1 | grep -E "SSL|TLS|certificate"
```

**Solutions**:
1. **Wait for Provisioning**: Certificate deployment takes 15-30 minutes after verification
2. **Clear Browser Cache**: Hard refresh (Ctrl+Shift+R or Cmd+Shift+R)
3. **Check Certificate Status**: Verify status is "AVAILABLE" in Amplify Console
4. **Verify Domain Match**: Ensure certificate covers your domain (wildcard or exact match)
5. **Check System Time**: Incorrect system time can cause certificate validation errors

### Issue 3: Certificate Expired

**Symptom**: Browser shows certificate expired error, or curl returns certificate verification failed.

**Diagnosis**:
```bash
# Check certificate expiration
openssl s_client -connect dev.travelai.com:443 -servername dev.travelai.com < /dev/null 2>/dev/null | \
  openssl x509 -noout -dates

# Check ACM certificate status
aws acm list-certificates --certificate-statuses EXPIRED
```

**Solutions**:
1. **Check DNS Record**: Ensure validation CNAME is still present
2. **Verify Auto-Renewal**: Check ACM console for renewal status
3. **Check ACM Events**: Review CloudWatch Logs for ACM renewal failures
4. **Contact Support**: If auto-renewal failed, contact AWS Support
5. **Recreate Domain**: As last resort, remove and re-add custom domain

**Prevention**:
- Keep DNS validation record in place permanently
- Set up CloudWatch alarms for certificate expiration
- Monitor ACM renewal events

### Issue 4: Mixed Content Warnings

**Symptom**: Page loads over HTTPS but browser shows "Not Secure" or mixed content warnings.

**Diagnosis**:
```bash
# Check for mixed content in browser console
# Look for: "Mixed Content: The page at 'https://...' was loaded over HTTPS, but requested an insecure resource"
```

**Solutions**:
1. **Update Resource URLs**: Change all `http://` URLs to `https://` or use protocol-relative URLs (`//`)
2. **Check API Endpoints**: Ensure `VITE_API_URL` uses HTTPS
3. **Update External Resources**: Use HTTPS for CDNs, fonts, images
4. **Content Security Policy**: Add CSP header to block mixed content

**Example Fix**:
```javascript
// Bad
const apiUrl = 'http://api.travelai.com';

// Good
const apiUrl = 'https://api.travelai.com';

// Better (use environment variable)
const apiUrl = import.meta.env.VITE_API_URL; // https://api.travelai.com
```

### Issue 5: Certificate Not Trusted on Mobile

**Symptom**: Certificate works on desktop browsers but not on mobile devices.

**Diagnosis**:
- Test on multiple devices and browsers
- Check certificate chain completeness

**Solutions**:
1. **Update Mobile OS**: Ensure device has latest OS updates
2. **Check Certificate Chain**: Verify intermediate certificates are included
3. **Amazon Trust Services**: Ensure device trusts Amazon Trust Services CA
4. **Clear Mobile Cache**: Clear browser cache and data on mobile device

### Issue 6: Renewal Failed

**Symptom**: Received notification that certificate renewal failed.

**Diagnosis**:
```bash
# Check ACM certificate status
aws acm describe-certificate \
  --certificate-arn <certificate-arn> \
  --query 'Certificate.{Status:Status,FailureReason:FailureReason,RenewalSummary:RenewalSummary}'
```

**Common Causes**:
- DNS validation record removed or modified
- Domain ownership changed
- DNS provider issues
- CAA records blocking Amazon

**Solutions**:
1. **Verify DNS Record**: Ensure validation CNAME is present and correct
2. **Check CAA Records**: If using CAA, ensure Amazon is authorized:
   ```
   travelai.com. CAA 0 issue "amazon.com"
   travelai.com. CAA 0 issuewild "amazon.com"
   ```
3. **Wait and Retry**: ACM retries renewal automatically
4. **Contact Support**: If renewal continues to fail


## Verification Steps

### Complete SSL Configuration Checklist

Use this checklist to verify SSL certificate is properly configured:

#### 1. Certificate Provisioning
- [ ] Custom domain configured in Amplify (Task 19.4 completed)
- [ ] DNS verification CNAME record added to DNS provider
- [ ] DNS record propagated (verify with `dig` command)
- [ ] Certificate status shows "AVAILABLE" in Amplify Console
- [ ] Domain status shows "AVAILABLE" in Amplify Console

#### 2. HTTPS Access
- [ ] Domain accessible via HTTPS: `https://dev.travelai.com`
- [ ] HTTP redirects to HTTPS automatically
- [ ] No certificate warnings in browser
- [ ] Certificate shows "Amazon Trust Services" as issuer
- [ ] Certificate expiration date is valid (not expired)

#### 3. Security Configuration
- [ ] TLS 1.2 or higher enabled
- [ ] HSTS header present (`Strict-Transport-Security`)
- [ ] Security headers configured (X-Frame-Options, etc.)
- [ ] No mixed content warnings
- [ ] SSL Labs test shows A or A+ rating

#### 4. Monitoring Setup
- [ ] Certificate expiration monitoring configured
- [ ] CloudWatch alarms for ACM events
- [ ] SNS notifications for certificate issues
- [ ] Regular certificate health checks scheduled

#### 5. Documentation
- [ ] DNS validation record documented
- [ ] Certificate ARN documented
- [ ] Renewal process documented
- [ ] Troubleshooting procedures documented

### Automated Verification Script

Create a comprehensive verification script:

```bash
#!/bin/bash
# File: infrastructure/scripts/verify-ssl-configuration.sh

set -e

DOMAIN=$1
ENVIRONMENT=${2:-dev}

if [ -z "$DOMAIN" ]; then
  echo "Usage: $0 <domain> [environment]"
  echo "Example: $0 dev.travelai.com dev"
  exit 1
fi

echo "🔍 Verifying SSL configuration for $DOMAIN ($ENVIRONMENT environment)"
echo ""

# Test 1: DNS Resolution
echo "1️⃣  Testing DNS resolution..."
if dig +short $DOMAIN | grep -q "."; then
  echo "   ✅ DNS resolves correctly"
else
  echo "   ❌ DNS resolution failed"
  exit 1
fi

# Test 2: HTTPS Access
echo ""
echo "2️⃣  Testing HTTPS access..."
HTTP_CODE=$(curl -s -o /dev/null -w "%{http_code}" https://$DOMAIN)
if [ "$HTTP_CODE" = "200" ] || [ "$HTTP_CODE" = "301" ] || [ "$HTTP_CODE" = "302" ]; then
  echo "   ✅ HTTPS accessible (HTTP $HTTP_CODE)"
else
  echo "   ❌ HTTPS access failed (HTTP $HTTP_CODE)"
  exit 1
fi

# Test 3: HTTP to HTTPS Redirect
echo ""
echo "3️⃣  Testing HTTP to HTTPS redirect..."
REDIRECT=$(curl -s -o /dev/null -w "%{redirect_url}" http://$DOMAIN)
if echo "$REDIRECT" | grep -q "https://"; then
  echo "   ✅ HTTP redirects to HTTPS"
else
  echo "   ⚠️  HTTP redirect not configured"
fi

# Test 4: Certificate Validity
echo ""
echo "4️⃣  Testing certificate validity..."
CERT_INFO=$(openssl s_client -connect $DOMAIN:443 -servername $DOMAIN < /dev/null 2>/dev/null | openssl x509 -noout -dates -issuer)
if echo "$CERT_INFO" | grep -q "Amazon"; then
  echo "   ✅ Certificate issued by Amazon Trust Services"
  echo "$CERT_INFO" | grep "notAfter" | sed 's/^/   /'
else
  echo "   ❌ Certificate not from Amazon Trust Services"
  exit 1
fi

# Test 5: TLS Version
echo ""
echo "5️⃣  Testing TLS version..."
if openssl s_client -connect $DOMAIN:443 -servername $DOMAIN -tls1_2 < /dev/null 2>/dev/null | grep -q "Protocol.*TLSv1.2\|TLSv1.3"; then
  echo "   ✅ TLS 1.2+ supported"
else
  echo "   ❌ TLS 1.2+ not supported"
  exit 1
fi

# Test 6: Security Headers
echo ""
echo "6️⃣  Testing security headers..."
HEADERS=$(curl -s -I https://$DOMAIN)

if echo "$HEADERS" | grep -qi "Strict-Transport-Security"; then
  echo "   ✅ HSTS header present"
else
  echo "   ⚠️  HSTS header missing"
fi

if echo "$HEADERS" | grep -qi "X-Frame-Options"; then
  echo "   ✅ X-Frame-Options header present"
else
  echo "   ⚠️  X-Frame-Options header missing"
fi

# Test 7: Certificate Expiration
echo ""
echo "7️⃣  Checking certificate expiration..."
EXPIRY=$(openssl s_client -connect $DOMAIN:443 -servername $DOMAIN < /dev/null 2>/dev/null | \
  openssl x509 -noout -enddate | cut -d= -f2)
EXPIRY_EPOCH=$(date -d "$EXPIRY" +%s 2>/dev/null || date -j -f "%b %d %T %Y %Z" "$EXPIRY" +%s)
NOW_EPOCH=$(date +%s)
DAYS_LEFT=$(( ($EXPIRY_EPOCH - $NOW_EPOCH) / 86400 ))

if [ $DAYS_LEFT -gt 30 ]; then
  echo "   ✅ Certificate valid for $DAYS_LEFT days"
elif [ $DAYS_LEFT -gt 0 ]; then
  echo "   ⚠️  Certificate expires in $DAYS_LEFT days"
else
  echo "   ❌ Certificate expired"
  exit 1
fi

echo ""
echo "✅ All SSL configuration checks passed!"
echo ""
echo "📊 Summary:"
echo "   Domain: $DOMAIN"
echo "   Environment: $ENVIRONMENT"
echo "   HTTPS: Enabled"
echo "   Certificate: Valid"
echo "   TLS: 1.2+"
echo "   Expires: $EXPIRY"
```

**Usage**:
```bash
chmod +x infrastructure/scripts/verify-ssl-configuration.sh
./infrastructure/scripts/verify-ssl-configuration.sh dev.travelai.com dev
```


### SSL Labs Testing

Test your SSL configuration with SSL Labs:

```bash
# Visit SSL Labs (manual test)
open https://www.ssllabs.com/ssltest/analyze.html?d=dev.travelai.com

# Or use API (automated test)
curl -s "https://api.ssllabs.com/api/v3/analyze?host=dev.travelai.com" | jq '.endpoints[0].grade'
```

**Target Grade**: A or A+

**Common Issues Affecting Grade**:
- Weak cipher suites (Amplify handles this)
- Missing HSTS header (add custom headers)
- Certificate chain issues (Amplify handles this)
- TLS 1.0/1.1 support (Amplify disables these)

## Cost Implications

### SSL Certificate Costs

**AWS Certificate Manager (ACM)**:
- **Public Certificates**: FREE
- **Private Certificates**: $400/month per CA (not applicable for Amplify)
- **Certificate Renewals**: FREE
- **DNS Validation**: FREE

**Additional Costs**:
- **Route 53 Queries**: $0.40 per million queries (for DNS validation)
- **CloudFront Data Transfer**: Included in Amplify hosting costs
- **CloudWatch Logs**: $0.50 per GB ingested (for monitoring)

**Total Additional Cost for SSL**: $0 (certificates are free)

### Cost Optimization

1. **Use ACM Certificates**: Always use ACM instead of third-party certificates
2. **Minimize DNS Queries**: Use longer TTL for DNS records (but not for validation record)
3. **Efficient Monitoring**: Use CloudWatch alarms instead of constant polling
4. **Shared Certificates**: Use wildcard certificates for multiple subdomains

## Multi-Environment Configuration

### Certificate Strategy

**Option 1: Wildcard Certificate (Recommended)**
- Single certificate: `*.travelai.com`
- Covers all subdomains: dev, staging, www, api, etc.
- Easier management
- Automatic for all subdomains

**Option 2: Individual Certificates**
- Separate certificates for each subdomain
- More granular control
- Slightly more complex management

**Amplify Default**: Wildcard certificate for all subdomains under the root domain

### Environment-Specific Configuration

| Environment | Domain | Certificate | Verification Record |
|------------|--------|-------------|-------------------|
| Development | dev.travelai.com | *.travelai.com | Shared validation CNAME |
| Staging | staging.travelai.com | *.travelai.com | Shared validation CNAME |
| Production | travelai.com | travelai.com + *.travelai.com | Shared validation CNAME |

**Important**: Only one DNS validation record is needed for the wildcard certificate.

## Compliance and Auditing

### PCI DSS Compliance

For payment processing, ensure:
- ✅ TLS 1.2 or higher (Amplify enforces this)
- ✅ Strong cipher suites (Amplify configures this)
- ✅ Valid certificates (ACM provides this)
- ✅ Regular security scans (use SSL Labs)

### GDPR Compliance

For data protection:
- ✅ Encryption in transit (HTTPS)
- ✅ Secure data transmission (TLS 1.2+)
- ✅ Certificate validation (ACM)

### SOC 2 Compliance

For security audits:
- ✅ Certificate monitoring
- ✅ Automated renewal
- ✅ Access logging
- ✅ Incident response procedures

### Audit Logging

Enable CloudTrail logging for ACM events:

```bash
# Create CloudTrail trail for ACM
aws cloudtrail create-trail \
  --name acm-audit-trail \
  --s3-bucket-name acm-audit-logs-bucket

# Enable logging
aws cloudtrail start-logging --name acm-audit-trail

# Log ACM API calls
aws cloudtrail put-event-selectors \
  --trail-name acm-audit-trail \
  --event-selectors '[{
    "ReadWriteType": "All",
    "IncludeManagementEvents": true,
    "DataResources": [{
      "Type": "AWS::ACM::Certificate",
      "Values": ["arn:aws:acm:*:*:certificate/*"]
    }]
  }]'
```


## Integration with CI/CD

### Pre-Deployment Checks

Add SSL verification to your deployment pipeline:

```yaml
# .github/workflows/deploy.yml
- name: Verify SSL Certificate
  run: |
    DOMAIN="${{ secrets.DOMAIN_NAME }}"
    
    # Check certificate expiration
    DAYS_LEFT=$(./infrastructure/scripts/check-ssl-certificate.sh $DOMAIN | grep "Days until expiration" | awk '{print $4}')
    
    if [ "$DAYS_LEFT" -lt 30 ]; then
      echo "⚠️  Certificate expires in $DAYS_LEFT days"
      # Send notification but don't fail build
    fi
    
    # Verify HTTPS access
    if ! curl -sf https://$DOMAIN > /dev/null; then
      echo "❌ HTTPS access failed"
      exit 1
    fi
    
    echo "✅ SSL certificate is valid"
```

### Post-Deployment Verification

```yaml
- name: Post-Deployment SSL Check
  run: |
    # Wait for deployment to complete
    sleep 30
    
    # Run full SSL verification
    ./infrastructure/scripts/verify-ssl-configuration.sh ${{ secrets.DOMAIN_NAME }} ${{ github.ref_name }}
```

### Automated Monitoring

Set up automated SSL monitoring in your CI/CD:

```yaml
# .github/workflows/ssl-monitoring.yml
name: SSL Certificate Monitoring

on:
  schedule:
    # Run daily at 9 AM UTC
    - cron: '0 9 * * *'
  workflow_dispatch:

jobs:
  monitor-ssl:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      
      - name: Check SSL Certificates
        run: |
          DOMAINS=("dev.travelai.com" "staging.travelai.com" "travelai.com")
          
          for DOMAIN in "${DOMAINS[@]}"; do
            echo "Checking $DOMAIN..."
            ./infrastructure/scripts/check-ssl-certificate.sh $DOMAIN
          done
      
      - name: Notify on Failure
        if: failure()
        uses: actions/github-script@v6
        with:
          script: |
            github.rest.issues.create({
              owner: context.repo.owner,
              repo: context.repo.repo,
              title: 'SSL Certificate Issue Detected',
              body: 'Automated SSL monitoring detected an issue. Please investigate.',
              labels: ['security', 'ssl', 'urgent']
            })
```

## Emergency Procedures

### Certificate Revocation

If a certificate is compromised:

1. **Immediate Action**:
   ```bash
   # Remove custom domain (stops using compromised certificate)
   aws amplify delete-domain-association \
     --app-id <app-id> \
     --domain-name travelai.com
   ```

2. **Request New Certificate**:
   ```bash
   # Re-add custom domain (triggers new certificate)
   aws amplify create-domain-association \
     --app-id <app-id> \
     --domain-name travelai.com \
     --sub-domain-settings prefix=,branchName=main
   ```

3. **Update DNS**: Add new validation CNAME record

4. **Notify Users**: Inform users of the security incident

### Rollback Procedure

If SSL configuration causes issues:

1. **Disable Custom Domain**:
   ```bash
   # Temporarily remove custom domain
   aws amplify delete-domain-association \
     --app-id <app-id> \
     --domain-name travelai.com
   ```

2. **Use Default Domain**: Access app via `*.amplifyapp.com` domain

3. **Investigate Issue**: Review logs and certificate status

4. **Re-enable**: Once resolved, re-add custom domain

### Incident Response Checklist

- [ ] Identify the issue (certificate expired, compromised, etc.)
- [ ] Assess impact (which environments/domains affected)
- [ ] Implement immediate mitigation (remove domain, use default)
- [ ] Notify stakeholders (team, users if necessary)
- [ ] Investigate root cause
- [ ] Implement fix (new certificate, DNS update, etc.)
- [ ] Verify resolution
- [ ] Document incident and lessons learned
- [ ] Update procedures to prevent recurrence

## Best Practices Summary

### Do's ✅

1. **Keep DNS Validation Record**: Never remove the validation CNAME record
2. **Monitor Expiration**: Set up alerts for certificate expiration
3. **Use HTTPS Everywhere**: Ensure all resources load over HTTPS
4. **Enable HSTS**: Add Strict-Transport-Security header
5. **Test Regularly**: Run SSL Labs tests monthly
6. **Document Everything**: Keep records of certificate ARNs and DNS records
7. **Automate Monitoring**: Use CloudWatch and EventBridge for alerts
8. **Use Wildcard Certificates**: Simplifies multi-subdomain management
9. **Enable Security Headers**: Configure CSP, X-Frame-Options, etc.
10. **Test on Multiple Devices**: Verify SSL works on desktop and mobile

### Don'ts ❌

1. **Don't Remove Validation Record**: Required for auto-renewal
2. **Don't Use Self-Signed Certificates**: Always use ACM certificates
3. **Don't Ignore Expiration Warnings**: Act on renewal failure alerts
4. **Don't Pin Certificates**: Breaks auto-renewal (except for mobile apps)
5. **Don't Use TLS 1.0/1.1**: Deprecated and insecure
6. **Don't Mix HTTP and HTTPS**: Causes mixed content warnings
7. **Don't Ignore Browser Warnings**: Investigate certificate errors immediately
8. **Don't Manually Renew**: Let ACM handle renewal automatically
9. **Don't Use Third-Party Certificates**: ACM is free and integrated
10. **Don't Skip Testing**: Always verify SSL after deployment


## Quick Reference

### Common Commands

```bash
# Check certificate expiration
openssl s_client -connect dev.travelai.com:443 -servername dev.travelai.com < /dev/null 2>/dev/null | \
  openssl x509 -noout -dates

# Test HTTPS access
curl -I https://dev.travelai.com

# Verify TLS version
openssl s_client -connect dev.travelai.com:443 -tls1_2 -servername dev.travelai.com < /dev/null

# Check security headers
curl -I https://dev.travelai.com | grep -E "Strict-Transport-Security|X-Frame-Options"

# Get domain status
aws amplify get-domain-association --app-id <app-id> --domain-name travelai.com

# List ACM certificates
aws acm list-certificates --certificate-statuses ISSUED

# Run verification script
./infrastructure/scripts/verify-ssl-configuration.sh dev.travelai.com dev
```

### Key Files

- **Main Documentation**: `infrastructure/docs/TASK-19.5-SSL-CERTIFICATE.md`
- **Domain Setup**: `infrastructure/docs/TASK-19.4-CUSTOM-DOMAIN.md`
- **Verification Script**: `infrastructure/scripts/verify-ssl-configuration.sh`
- **Health Check Script**: `infrastructure/scripts/check-ssl-certificate.sh`
- **Amplify Stack**: `infrastructure/lib/amplify-stack.ts`

### Important URLs

- **SSL Labs Test**: https://www.ssllabs.com/ssltest/
- **HSTS Preload**: https://hstspreload.org/
- **DNS Checker**: https://www.whatsmydns.net/
- **AWS Amplify Console**: https://console.aws.amazon.com/amplify/
- **AWS ACM Console**: https://console.aws.amazon.com/acm/

### Support Contacts

- **AWS Support**: https://console.aws.amazon.com/support/
- **ACM Documentation**: https://docs.aws.amazon.com/acm/
- **Amplify Documentation**: https://docs.aws.amazon.com/amplify/

## Next Steps

After completing SSL certificate configuration:

1. **Task 19.6**: Enable CloudFront CDN (automatically enabled with custom domains)
2. **Update CORS**: Ensure API Gateway CORS includes custom domains
3. **Update Environment Variables**: Configure frontend to use HTTPS URLs
4. **Security Audit**: Run SSL Labs test and address any issues
5. **Documentation**: Update team documentation with SSL procedures
6. **Monitoring**: Set up CloudWatch alarms for certificate expiration
7. **Testing**: Verify SSL on all environments (dev, staging, production)

## Summary

SSL certificate configuration in AWS Amplify is **automatic and managed**:

✅ **Automatic Provisioning**: Certificates created when custom domain is added
✅ **Free of Charge**: No cost for SSL certificates
✅ **Auto-Renewal**: Certificates renewed automatically before expiration
✅ **Modern Security**: TLS 1.2+ enforced by default
✅ **HTTPS Enforcement**: HTTP automatically redirects to HTTPS
✅ **Wildcard Support**: Single certificate covers all subdomains
✅ **Zero Maintenance**: No manual certificate management required

**Key Requirement**: Keep DNS validation CNAME record in place permanently for auto-renewal.

**Verification**: Use provided scripts to verify SSL configuration and monitor certificate health.

**Timeline**: 
- Certificate verification: 5-30 minutes after DNS record added
- Certificate deployment: 15-30 minutes after verification
- Total: 20-60 minutes for full SSL setup

## References

- [AWS Certificate Manager Documentation](https://docs.aws.amazon.com/acm/)
- [AWS Amplify Custom Domains](https://docs.aws.amazon.com/amplify/latest/userguide/custom-domains.html)
- [TLS Best Practices](https://docs.aws.amazon.com/acm/latest/userguide/acm-bestpractices.html)
- [SSL Labs Best Practices](https://github.com/ssllabs/research/wiki/SSL-and-TLS-Deployment-Best-Practices)
- [OWASP TLS Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Transport_Layer_Protection_Cheat_Sheet.html)

---

**Document Version**: 1.0
**Last Updated**: 2024
**Task**: 19.5 Configure SSL certificate
**Status**: Complete ✅
