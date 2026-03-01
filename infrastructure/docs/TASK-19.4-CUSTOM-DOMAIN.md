# Task 19.4: Custom Domain Setup for AWS Amplify

## Overview

This document provides comprehensive guidance for setting up custom domains for the Travel AI application across all environments (dev, staging, production) using AWS Amplify.

## Domain Configuration

### Environment Domains

| Environment | Domain | Root Domain |
|------------|--------|-------------|
| Development | dev.travelai.com | travelai.com |
| Staging | staging.travelai.com | travelai.com |
| Production | travelai.com | travelai.com |

## Prerequisites

### 1. Domain Registration

Your domain must be registered with a domain registrar (e.g., Route 53, GoDaddy, Namecheap, etc.).

**For this project**: `travelai.com` must be registered and accessible.

### 2. DNS Access

You need access to configure DNS records for your domain. This can be done through:
- AWS Route 53 (recommended for AWS deployments)
- Your domain registrar's DNS management console
- Third-party DNS providers (Cloudflare, etc.)

### 3. AWS Amplify App Deployed

The Amplify app must be created and deployed before adding custom domains (Tasks 19.1-19.3 completed).

## Implementation Details

### CDK Configuration

The custom domain is configured in `infrastructure/lib/amplify-stack.ts`:

```typescript
// Configure custom domain
if (config.domainName) {
  this.domain = new amplify.CfnDomain(this, 'CustomDomain', {
    appId: this.amplifyApp.attrAppId,
    domainName: this.getRootDomain(config.domainName),
    enableAutoSubDomain: false,
    subDomainSettings: [
      {
        branchName: branch.branchName,
        prefix: this.getSubdomainPrefix(config.domainName),
      },
    ],
  });
}
```

### Domain Parsing Logic

The stack automatically handles both root domains and subdomains:

- **Root domain** (production): `travelai.com` → Root: `travelai.com`, Prefix: `''`
- **Subdomain** (dev): `dev.travelai.com` → Root: `travelai.com`, Prefix: `dev`
- **Subdomain** (staging): `staging.travelai.com` → Root: `travelai.com`, Prefix: `staging`

## DNS Configuration

### Step 1: Deploy the Stack

Deploy your environment stack to create the Amplify domain configuration:

```bash
cd infrastructure
npm run deploy -- --context environment=dev
```

### Step 2: Retrieve DNS Records

After deployment, retrieve the required DNS records from CloudFormation outputs:

```bash
# Get certificate verification record
aws cloudformation describe-stacks \
  --stack-name TravelAIStack-AmplifyStack-dev \
  --query 'Stacks[0].Outputs[?OutputKey==`CertificateVerificationDNSRecord`].OutputValue' \
  --output text

# Or check in AWS Console
# CloudFormation → Stacks → TravelAIStack-AmplifyStack-dev → Outputs
```

You'll receive output similar to:
```
_abc123def456.travelai.com CNAME _xyz789.acm-validations.aws.
```

### Step 3: Add DNS Records

#### Option A: Using AWS Route 53

If your domain is hosted in Route 53:

```bash
# Get hosted zone ID
HOSTED_ZONE_ID=$(aws route53 list-hosted-zones-by-name \
  --dns-name travelai.com \
  --query 'HostedZones[0].Id' \
  --output text)

# Add certificate verification CNAME record
aws route53 change-resource-record-sets \
  --hosted-zone-id $HOSTED_ZONE_ID \
  --change-batch '{
    "Changes": [{
      "Action": "CREATE",
      "ResourceRecordSet": {
        "Name": "_abc123def456.travelai.com",
        "Type": "CNAME",
        "TTL": 300,
        "ResourceRecords": [{"Value": "_xyz789.acm-validations.aws."}]
      }
    }]
  }'
```

#### Option B: Manual DNS Configuration

1. Log in to your DNS provider (Route 53, GoDaddy, Cloudflare, etc.)
2. Navigate to DNS management for `travelai.com`
3. Add the CNAME record provided by Amplify:
   - **Type**: CNAME
   - **Name**: `_abc123def456` (from the output)
   - **Value**: `_xyz789.acm-validations.aws.` (from the output)
   - **TTL**: 300 seconds (5 minutes)

### Step 4: Add Subdomain CNAME Records

After certificate verification completes, add CNAME records for your subdomains:

#### For Development (dev.travelai.com):

```
Type: CNAME
Name: dev
Value: <branch-name>.<amplify-app-id>.amplifyapp.com
TTL: 300
```

#### For Staging (staging.travelai.com):

```
Type: CNAME
Name: staging
Value: <branch-name>.<amplify-app-id>.amplifyapp.com
TTL: 300
```

#### For Production (travelai.com):

For root domain, you need either:

**Option 1: ALIAS record (Route 53 only)**
```
Type: A (ALIAS)
Name: @ (or leave blank)
Value: <amplify-default-domain>
TTL: 300
```

**Option 2: ANAME/ALIAS (other providers)**
Check if your DNS provider supports ANAME or ALIAS records for root domains.

**Option 3: Subdomain redirect**
Use `www.travelai.com` as primary and redirect root to www.

### Step 5: Verify Configuration

Check domain status in AWS Console:
1. Go to AWS Amplify Console
2. Select your app
3. Click "Domain management" in the left sidebar
4. Verify status shows "Available" (may take 15-30 minutes)

Or use CLI:

```bash
aws amplify get-domain-association \
  --app-id <amplify-app-id> \
  --domain-name travelai.com
```

## Verification Steps

### 1. DNS Propagation Check

```bash
# Check CNAME records
dig dev.travelai.com CNAME
dig staging.travelai.com CNAME

# Check certificate verification record
dig _abc123def456.travelai.com CNAME
```

### 2. SSL Certificate Status

```bash
# Check certificate status in Amplify
aws amplify get-domain-association \
  --app-id <amplify-app-id> \
  --domain-name travelai.com \
  --query 'domainAssociation.certificateVerificationDNSRecord'
```

### 3. Access Test

Once DNS propagates (can take 5 minutes to 48 hours):

```bash
# Test dev environment
curl -I https://dev.travelai.com

# Test staging environment
curl -I https://staging.travelai.com

# Test production environment
curl -I https://travelai.com
```

Expected response: `HTTP/2 200` or `HTTP/2 301` (redirect)

## Troubleshooting

### Issue 1: Certificate Verification Pending

**Symptom**: Domain status shows "Pending verification" for more than 30 minutes.

**Solutions**:
1. Verify CNAME record is correctly added to DNS
2. Check for typos in the CNAME name and value
3. Ensure no conflicting DNS records exist
4. Wait for DNS propagation (up to 48 hours, typically 5-30 minutes)
5. Check DNS with: `dig _abc123def456.travelai.com CNAME`

### Issue 2: Domain Not Resolving

**Symptom**: `curl` or browser shows "DNS_PROBE_FINISHED_NXDOMAIN"

**Solutions**:
1. Verify subdomain CNAME records are added
2. Check DNS propagation: `dig dev.travelai.com`
3. Clear local DNS cache:
   ```bash
   # macOS
   sudo dscacheutil -flushcache; sudo killall -HUP mDNSResponder
   
   # Linux
   sudo systemd-resolve --flush-caches
   
   # Windows
   ipconfig /flushdns
   ```
4. Try accessing from different network/device

### Issue 3: SSL Certificate Errors

**Symptom**: Browser shows "Your connection is not private" or SSL errors

**Solutions**:
1. Wait for certificate provisioning (can take 15-30 minutes after DNS verification)
2. Verify certificate status in Amplify Console
3. Check that HTTPS is enabled in Amplify settings
4. Ensure no conflicting certificates in ACM

### Issue 4: Root Domain Not Working

**Symptom**: `travelai.com` doesn't resolve, but `www.travelai.com` works

**Solutions**:
1. Verify your DNS provider supports ALIAS/ANAME records for root domains
2. If using Route 53, use A record with ALIAS to Amplify domain
3. Consider using `www.travelai.com` as primary with redirect from root
4. Check Amplify subdomain settings include empty prefix for root

### Issue 5: Wrong Environment Showing

**Symptom**: Accessing domain shows wrong environment or old content

**Solutions**:
1. Verify CNAME points to correct Amplify branch
2. Check branch name matches in Amplify Console
3. Clear CloudFront cache in Amplify Console
4. Verify environment variables are correct for the branch

### Issue 6: 403 Forbidden Error

**Symptom**: Domain resolves but shows 403 error

**Solutions**:
1. Check Amplify app build completed successfully
2. Verify `dist/` folder contains `index.html`
3. Check custom rules in Amplify app settings
4. Review CloudFront distribution settings

## DNS Configuration Examples

### Route 53 Complete Setup

```bash
# Hosted Zone ID
HOSTED_ZONE_ID="Z1234567890ABC"
AMPLIFY_APP_ID="d1234567890abc"

# Certificate verification CNAME
aws route53 change-resource-record-sets \
  --hosted-zone-id $HOSTED_ZONE_ID \
  --change-batch file://cert-verification.json

# Dev subdomain CNAME
aws route53 change-resource-record-sets \
  --hosted-zone-id $HOSTED_ZONE_ID \
  --change-batch '{
    "Changes": [{
      "Action": "CREATE",
      "ResourceRecordSet": {
        "Name": "dev.travelai.com",
        "Type": "CNAME",
        "TTL": 300,
        "ResourceRecords": [{"Value": "develop.'$AMPLIFY_APP_ID'.amplifyapp.com"}]
      }
    }]
  }'

# Staging subdomain CNAME
aws route53 change-resource-record-sets \
  --hosted-zone-id $HOSTED_ZONE_ID \
  --change-batch '{
    "Changes": [{
      "Action": "CREATE",
      "ResourceRecordSet": {
        "Name": "staging.travelai.com",
        "Type": "CNAME",
        "TTL": 300,
        "ResourceRecords": [{"Value": "staging.'$AMPLIFY_APP_ID'.amplifyapp.com"}]
      }
    }]
  }'

# Production root domain ALIAS
aws route53 change-resource-record-sets \
  --hosted-zone-id $HOSTED_ZONE_ID \
  --change-batch '{
    "Changes": [{
      "Action": "CREATE",
      "ResourceRecordSet": {
        "Name": "travelai.com",
        "Type": "A",
        "AliasTarget": {
          "HostedZoneId": "Z2FDTNDATAQYW2",
          "DNSName": "main.'$AMPLIFY_APP_ID'.amplifyapp.com",
          "EvaluateTargetHealth": false
        }
      }
    }]
  }'
```

### Cloudflare Setup

1. Log in to Cloudflare dashboard
2. Select `travelai.com` domain
3. Go to DNS settings
4. Add records:

```
# Certificate verification
Type: CNAME
Name: _abc123def456
Target: _xyz789.acm-validations.aws.
Proxy status: DNS only (gray cloud)
TTL: Auto

# Dev subdomain
Type: CNAME
Name: dev
Target: develop.d1234567890abc.amplifyapp.com
Proxy status: DNS only (gray cloud)
TTL: Auto

# Staging subdomain
Type: CNAME
Name: staging
Target: staging.d1234567890abc.amplifyapp.com
Proxy status: DNS only (gray cloud)
TTL: Auto

# Production (if CNAME flattening supported)
Type: CNAME
Name: @
Target: main.d1234567890abc.amplifyapp.com
Proxy status: DNS only (gray cloud)
TTL: Auto
```

**Important**: Disable Cloudflare proxy (orange cloud) during initial setup to avoid SSL conflicts.

## Security Considerations

### 1. HTTPS Only

Amplify automatically redirects HTTP to HTTPS. Verify in Amplify Console:
- App Settings → General → Force HTTPS: Enabled

### 2. HSTS Headers

Add security headers in `amplify.yml` or custom headers:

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
```

### 3. Certificate Management

- Amplify automatically provisions and renews SSL certificates via AWS Certificate Manager (ACM)
- Certificates are free and auto-renewed before expiration
- No manual intervention required after initial setup

### 4. Domain Verification

- Only verified domain owners can add domains to Amplify
- DNS verification prevents unauthorized domain hijacking
- Keep DNS credentials secure

## Cost Implications

### Domain Costs

- **Route 53 Hosted Zone**: $0.50/month per hosted zone
- **Route 53 Queries**: $0.40 per million queries (first 1 billion)
- **SSL Certificates**: Free (managed by ACM via Amplify)
- **Domain Registration**: Varies by registrar and TLD

### Amplify Hosting Costs

Custom domains don't add extra costs beyond standard Amplify hosting:
- **Build minutes**: $0.01 per build minute
- **Data transfer**: $0.15 per GB served
- **Storage**: $0.023 per GB-month

## Monitoring

### CloudWatch Metrics

Monitor domain health:

```bash
# Get Amplify app metrics
aws cloudwatch get-metric-statistics \
  --namespace AWS/AmplifyHosting \
  --metric-name Requests \
  --dimensions Name=App,Value=<app-id> \
  --start-time 2024-01-01T00:00:00Z \
  --end-time 2024-01-02T00:00:00Z \
  --period 3600 \
  --statistics Sum
```

### Domain Health Checks

Set up Route 53 health checks (optional):

```bash
aws route53 create-health-check \
  --health-check-config \
    IPAddress=<amplify-ip>,Port=443,Type=HTTPS,\
    ResourcePath=/,FullyQualifiedDomainName=dev.travelai.com
```

### Uptime Monitoring

Consider external monitoring services:
- AWS CloudWatch Synthetics
- Pingdom
- UptimeRobot
- StatusCake

## Automation

### Automated DNS Configuration

For fully automated setup, use Route 53 with CDK:

```typescript
// Add to amplify-stack.ts
import * as route53 from 'aws-cdk-lib/aws-route53';
import * as targets from 'aws-cdk-lib/aws-route53-targets';

// Lookup hosted zone
const hostedZone = route53.HostedZone.fromLookup(this, 'HostedZone', {
  domainName: 'travelai.com',
});

// Add CNAME record for subdomain
new route53.CnameRecord(this, 'DevSubdomain', {
  zone: hostedZone,
  recordName: 'dev',
  domainName: `${branch.branchName}.${this.amplifyApp.attrAppId}.amplifyapp.com`,
  ttl: cdk.Duration.minutes(5),
});
```

### CI/CD Integration

Add domain verification to deployment pipeline:

```yaml
# .github/workflows/deploy.yml
- name: Verify Domain Configuration
  run: |
    DOMAIN_STATUS=$(aws amplify get-domain-association \
      --app-id ${{ secrets.AMPLIFY_APP_ID }} \
      --domain-name travelai.com \
      --query 'domainAssociation.domainStatus' \
      --output text)
    
    if [ "$DOMAIN_STATUS" != "AVAILABLE" ]; then
      echo "Domain not ready: $DOMAIN_STATUS"
      exit 1
    fi
```

## Next Steps

After completing custom domain setup:

1. **Task 19.5**: Configure SSL certificate (auto-provisioned by Amplify)
2. **Task 19.6**: Enable CloudFront CDN (automatically enabled with custom domains)
3. **Verify CORS**: Update CORS settings to include custom domains
4. **Update Environment Variables**: Ensure frontend uses custom domain URLs
5. **Test All Environments**: Verify each environment is accessible via custom domain

## References

- [AWS Amplify Custom Domains Documentation](https://docs.aws.amazon.com/amplify/latest/userguide/custom-domains.html)
- [AWS Certificate Manager Documentation](https://docs.aws.amazon.com/acm/)
- [Route 53 Developer Guide](https://docs.aws.amazon.com/route53/)
- [DNS Propagation Checker](https://www.whatsmydns.net/)

## Summary

Custom domain setup for AWS Amplify involves:
1. ✅ CDK configuration added to `amplify-stack.ts`
2. ⏳ Deploy stack to create domain association
3. ⏳ Add DNS records for certificate verification
4. ⏳ Add subdomain CNAME records
5. ⏳ Wait for DNS propagation and certificate provisioning
6. ⏳ Verify domains are accessible

**Note**: Steps 2-6 require manual DNS configuration and cannot be fully automated unless using Route 53 with CDK.
