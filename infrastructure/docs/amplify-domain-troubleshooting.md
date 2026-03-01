# AWS Amplify Custom Domain Troubleshooting Guide

## Common Issues and Solutions

### Issue 1: Certificate Verification Stuck on "Pending"

**Symptoms:**
- Domain status shows "Pending verification" for more than 30 minutes
- Certificate not issued after adding DNS records

**Root Causes:**
1. CNAME record not added correctly
2. DNS propagation delay
3. Conflicting DNS records
4. Incorrect CNAME value

**Solutions:**

#### Step 1: Verify CNAME Record
```bash
# Check if CNAME exists
dig _abc123def456.travelai.com CNAME

# Expected output:
# _abc123def456.travelai.com. 300 IN CNAME _xyz789.acm-validations.aws.
```

#### Step 2: Check for Typos
- Verify CNAME name matches exactly (including underscores)
- Verify CNAME value ends with a period (.) if required by DNS provider
- Check for extra spaces or hidden characters

#### Step 3: Check DNS Provider Settings
```bash
# Query from different DNS servers
nslookup _abc123def456.travelai.com 8.8.8.8  # Google DNS
nslookup _abc123def456.travelai.com 1.1.1.1  # Cloudflare DNS
```

#### Step 4: Remove Conflicting Records
- Check for existing A or AAAA records with same name
- Remove any CAA records that might block ACM
- Ensure no DNSSEC issues

#### Step 5: Wait and Retry
```bash
# Check certificate status
aws acm list-certificates --region us-east-1 \
  --query 'CertificateSummaryList[?DomainName==`travelai.com`]'

# If still pending after 1 hour, delete and recreate domain association
aws amplify delete-domain-association \
  --app-id <app-id> \
  --domain-name travelai.com

# Redeploy stack to recreate
cd infrastructure
npm run deploy -- --context environment=dev
```

---

### Issue 2: Domain Not Resolving (DNS_PROBE_FINISHED_NXDOMAIN)

**Symptoms:**
- Browser shows "This site can't be reached"
- `dig` or `nslookup` returns NXDOMAIN
- Domain doesn't resolve to any IP

**Root Causes:**
1. Subdomain CNAME not added
2. DNS propagation incomplete
3. Incorrect CNAME target
4. DNS cache issues

**Solutions:**

#### Step 1: Verify Subdomain CNAME
```bash
# Check subdomain CNAME
dig dev.travelai.com CNAME

# Expected output:
# dev.travelai.com. 300 IN CNAME develop.d123456.amplifyapp.com.
```

#### Step 2: Get Correct Amplify Domain
```bash
# Get Amplify app default domain
aws amplify get-app --app-id <app-id> \
  --query 'app.defaultDomain' --output text

# Get branch-specific domain
aws amplify get-branch --app-id <app-id> --branch-name develop \
  --query 'branch.branchName' --output text

# Construct full domain: <branch>.<app-id>.amplifyapp.com
```

#### Step 3: Clear DNS Cache
```bash
# macOS
sudo dscacheutil -flushcache
sudo killall -HUP mDNSResponder

# Linux
sudo systemd-resolve --flush-caches
sudo resolvectl flush-caches

# Windows (Command Prompt as Admin)
ipconfig /flushdns
```

#### Step 4: Test from External DNS
```bash
# Test from Google DNS
nslookup dev.travelai.com 8.8.8.8

# Test from Cloudflare DNS
nslookup dev.travelai.com 1.1.1.1

# Check global propagation
# Visit: https://www.whatsmydns.net/#CNAME/dev.travelai.com
```

#### Step 5: Verify DNS Provider Configuration
- **Route 53**: Ensure record is in correct hosted zone
- **Cloudflare**: Disable proxy (gray cloud icon)
- **GoDaddy/Namecheap**: Use subdomain name only (e.g., "dev" not "dev.travelai.com")

---

### Issue 3: SSL Certificate Errors

**Symptoms:**
- Browser shows "Your connection is not private"
- SSL_ERROR_BAD_CERT_DOMAIN
- Certificate mismatch warnings

**Root Causes:**
1. Certificate not yet provisioned
2. Wrong certificate applied
3. SNI issues
4. Cached old certificate

**Solutions:**

#### Step 1: Check Certificate Status
```bash
# Check domain association status
aws amplify get-domain-association \
  --app-id <app-id> \
  --domain-name travelai.com \
  --query 'domainAssociation.{Status:domainStatus,Cert:certificateVerificationDNSRecord}'
```

#### Step 2: Wait for Certificate Provisioning
- Certificate provisioning takes 15-30 minutes after DNS verification
- Check Amplify Console for status updates
- Don't access domain until status is "AVAILABLE"

#### Step 3: Verify Certificate in Browser
```bash
# Check certificate details
openssl s_client -connect dev.travelai.com:443 -servername dev.travelai.com < /dev/null 2>/dev/null | openssl x509 -noout -text

# Check certificate subject
openssl s_client -connect dev.travelai.com:443 -servername dev.travelai.com < /dev/null 2>/dev/null | openssl x509 -noout -subject
```

#### Step 4: Clear Browser Cache
- Chrome: Settings → Privacy → Clear browsing data → Cached images and files
- Firefox: Settings → Privacy → Clear Data → Cached Web Content
- Safari: Develop → Empty Caches

#### Step 5: Check ACM Certificate
```bash
# List certificates in ACM
aws acm list-certificates --region us-east-1

# Get certificate details
aws acm describe-certificate \
  --certificate-arn <cert-arn> \
  --region us-east-1
```

---

### Issue 4: Wrong Environment Content Displayed

**Symptoms:**
- Accessing dev.travelai.com shows production content
- Environment variables incorrect
- Old build displayed

**Root Causes:**
1. CNAME points to wrong branch
2. Branch not deployed
3. CloudFront cache not cleared
4. Environment variables misconfigured

**Solutions:**

#### Step 1: Verify CNAME Target
```bash
# Check what the CNAME points to
dig dev.travelai.com CNAME

# Should point to: develop.<app-id>.amplifyapp.com
# NOT: main.<app-id>.amplifyapp.com
```

#### Step 2: Check Branch Deployment
```bash
# List branches
aws amplify list-branches --app-id <app-id>

# Get branch details
aws amplify get-branch --app-id <app-id> --branch-name develop

# Trigger new build
aws amplify start-job \
  --app-id <app-id> \
  --branch-name develop \
  --job-type RELEASE
```

#### Step 3: Clear CloudFront Cache
```bash
# Via Amplify Console:
# App → Branch → Actions → Clear cache

# Or wait for cache TTL (typically 5 minutes)
```

#### Step 4: Verify Environment Variables
```bash
# Check branch environment variables
aws amplify get-branch --app-id <app-id> --branch-name develop \
  --query 'branch.environmentVariables'

# Should show:
# VITE_ENVIRONMENT: dev
# VITE_API_URL: https://api-dev.travelai.com
```

---

### Issue 5: 403 Forbidden Error

**Symptoms:**
- Domain resolves but returns 403 error
- "Access Denied" message
- CloudFront error page

**Root Causes:**
1. Build failed or incomplete
2. Missing index.html
3. Incorrect custom rules
4. S3 bucket permissions

**Solutions:**

#### Step 1: Check Build Status
```bash
# Get latest build
aws amplify list-jobs --app-id <app-id> --branch-name develop --max-results 1

# Get build details
aws amplify get-job --app-id <app-id> --branch-name develop --job-id <job-id>
```

#### Step 2: Verify Build Artifacts
```bash
# Check if index.html exists in build
# Via Amplify Console: App → Branch → Build → Artifacts

# Trigger new build
aws amplify start-job \
  --app-id <app-id> \
  --branch-name develop \
  --job-type RELEASE
```

#### Step 3: Check Custom Rules
```bash
# Verify SPA routing rule exists
aws amplify get-app --app-id <app-id> \
  --query 'app.customRules'

# Should include:
# {
#   "source": "</^[^.]+$|\\.(?!(css|gif|ico|jpg|js|png|txt|svg|woff|woff2|ttf|map|json)$)([^.]+$)/>",
#   "target": "/index.html",
#   "status": "200"
# }
```

#### Step 4: Review Build Logs
```bash
# Download build logs
aws amplify get-job --app-id <app-id> --branch-name develop --job-id <job-id> \
  --query 'job.steps[*].logUrl'

# Check for build errors in logs
```

---

### Issue 6: Root Domain Not Working

**Symptoms:**
- `travelai.com` doesn't work
- `www.travelai.com` works fine
- Only subdomains accessible

**Root Causes:**
1. DNS provider doesn't support ALIAS for root
2. A record not configured
3. CNAME flattening not enabled

**Solutions:**

#### Step 1: Check DNS Provider Capabilities
- **Route 53**: Supports ALIAS records ✅
- **Cloudflare**: Supports CNAME flattening ✅
- **GoDaddy**: Limited support ⚠️
- **Namecheap**: Use @ with CNAME ⚠️

#### Step 2: Route 53 Solution (Recommended)
```bash
# Create ALIAS record for root domain
aws route53 change-resource-record-sets \
  --hosted-zone-id <zone-id> \
  --change-batch '{
    "Changes": [{
      "Action": "CREATE",
      "ResourceRecordSet": {
        "Name": "travelai.com",
        "Type": "A",
        "AliasTarget": {
          "HostedZoneId": "Z2FDTNDATAQYW2",
          "DNSName": "main.<app-id>.amplifyapp.com",
          "EvaluateTargetHealth": false
        }
      }
    }]
  }'
```

#### Step 3: Cloudflare Solution
1. Add CNAME record for @ (root)
2. Target: `main.<app-id>.amplifyapp.com`
3. Enable CNAME flattening (automatic)
4. Disable proxy initially (gray cloud)

#### Step 4: Alternative - Use WWW as Primary
```bash
# Add CNAME for www
www.travelai.com → main.<app-id>.amplifyapp.com

# Add redirect from root to www (via DNS provider or Amplify)
# In Amplify custom rules:
{
  "source": "https://travelai.com",
  "target": "https://www.travelai.com",
  "status": "301"
}
```

---

### Issue 7: Slow DNS Propagation

**Symptoms:**
- DNS changes not visible after hours
- Works in some locations but not others
- Inconsistent resolution

**Root Causes:**
1. High TTL values
2. ISP DNS caching
3. Geographic propagation delays

**Solutions:**

#### Step 1: Check Current TTL
```bash
# Check TTL value
dig dev.travelai.com | grep "^dev.travelai.com"

# Lower TTL before making changes (do this 24-48 hours before)
# Set TTL to 300 (5 minutes)
```

#### Step 2: Check Global Propagation
```bash
# Use online tools
# https://www.whatsmydns.net/#CNAME/dev.travelai.com

# Or check multiple DNS servers
for dns in 8.8.8.8 1.1.1.1 208.67.222.222; do
  echo "Checking $dns:"
  nslookup dev.travelai.com $dns
done
```

#### Step 3: Force DNS Update
```bash
# Update DNS record with same value to trigger refresh
# Or change TTL to force update

# Wait for old TTL to expire before expecting changes
```

#### Step 4: Use Direct IP (Temporary)
```bash
# Get Amplify IP (not recommended for production)
nslookup develop.<app-id>.amplifyapp.com

# Add to /etc/hosts for testing
# <ip-address> dev.travelai.com
```

---

## Diagnostic Commands

### Complete Health Check Script

```bash
#!/bin/bash

DOMAIN="dev.travelai.com"
APP_ID="<your-app-id>"
BRANCH="develop"

echo "=== Amplify Domain Health Check ==="
echo ""

echo "1. DNS Resolution:"
dig $DOMAIN CNAME +short
echo ""

echo "2. HTTP Response:"
curl -I https://$DOMAIN 2>&1 | head -n 1
echo ""

echo "3. SSL Certificate:"
echo | openssl s_client -connect $DOMAIN:443 -servername $DOMAIN 2>/dev/null | openssl x509 -noout -subject -dates
echo ""

echo "4. Amplify Domain Status:"
aws amplify get-domain-association --app-id $APP_ID --domain-name travelai.com --query 'domainAssociation.domainStatus' --output text
echo ""

echo "5. Latest Build Status:"
aws amplify list-jobs --app-id $APP_ID --branch-name $BRANCH --max-results 1 --query 'jobSummaries[0].status' --output text
echo ""

echo "6. Global DNS Propagation:"
for dns in 8.8.8.8 1.1.1.1 208.67.222.222; do
  echo "  DNS $dns: $(nslookup $DOMAIN $dns 2>/dev/null | grep -A1 'Name:' | tail -n1)"
done
```

### Save as `check-domain-health.sh` and run:
```bash
chmod +x check-domain-health.sh
./check-domain-health.sh
```

---

## Getting Help

### AWS Support Channels

1. **AWS Support Console**: Create a support case
2. **AWS Forums**: https://forums.aws.amazon.com/forum.jspa?forumID=314
3. **Stack Overflow**: Tag with `aws-amplify` and `custom-domain`

### Information to Provide

When seeking help, include:
- Amplify App ID
- Domain name
- Environment (dev/staging/production)
- DNS provider
- Output of diagnostic commands
- Screenshots of Amplify Console domain status
- Timeline of when issue started

### Escalation Path

1. Check this troubleshooting guide
2. Review AWS Amplify documentation
3. Check AWS Service Health Dashboard
4. Contact AWS Support (if you have a support plan)
5. Post on AWS forums with detailed information

---

## Prevention Best Practices

### Before Making Changes

1. **Lower TTL**: Set DNS TTL to 300 seconds 24-48 hours before changes
2. **Document Current State**: Record current DNS settings
3. **Test in Dev First**: Always test domain changes in dev environment
4. **Schedule Maintenance**: Plan changes during low-traffic periods

### During Setup

1. **Follow Order**: Certificate verification → Wait → Subdomain CNAMEs
2. **One Change at a Time**: Don't modify multiple DNS records simultaneously
3. **Verify Each Step**: Check DNS propagation before proceeding
4. **Monitor Logs**: Watch Amplify Console for status updates

### After Changes

1. **Test Thoroughly**: Check all environments and endpoints
2. **Monitor Metrics**: Watch for traffic drops or error spikes
3. **Keep Documentation Updated**: Record final DNS configuration
4. **Raise TTL**: Increase TTL back to 3600 (1 hour) after changes stabilize

---

## Emergency Rollback

If domain changes cause issues:

### Quick Rollback Steps

```bash
# 1. Revert DNS records to previous values
# (Keep backup of old DNS settings)

# 2. Clear CloudFront cache
aws amplify start-job \
  --app-id <app-id> \
  --branch-name <branch> \
  --job-type RELEASE

# 3. Delete domain association if needed
aws amplify delete-domain-association \
  --app-id <app-id> \
  --domain-name travelai.com

# 4. Use default Amplify domain temporarily
# <branch>.<app-id>.amplifyapp.com
```

### Communication Template

```
Subject: Domain Configuration Issue - Using Temporary URL

The custom domain (dev.travelai.com) is experiencing issues.

Temporary Access: https://develop.<app-id>.amplifyapp.com

Status: Investigating
ETA: [time estimate]

We will update when the custom domain is restored.
```

---

## Additional Resources

- [AWS Amplify Troubleshooting](https://docs.aws.amazon.com/amplify/latest/userguide/troubleshooting.html)
- [ACM Certificate Validation](https://docs.aws.amazon.com/acm/latest/userguide/dns-validation.html)
- [Route 53 Troubleshooting](https://docs.aws.amazon.com/Route53/latest/DeveloperGuide/troubleshooting.html)
- [DNS Propagation Checker](https://www.whatsmydns.net/)
- [SSL Server Test](https://www.ssllabs.com/ssltest/)
