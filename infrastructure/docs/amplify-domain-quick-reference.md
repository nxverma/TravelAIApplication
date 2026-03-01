# AWS Amplify Custom Domain - Quick Reference

## Quick Setup Steps

### 1. Deploy Stack
```bash
cd infrastructure
npm run deploy -- --context environment=dev
```

### 2. Get DNS Records
```bash
# Get certificate verification record
aws cloudformation describe-stacks \
  --stack-name TravelAIStack-AmplifyStack-dev \
  --query 'Stacks[0].Outputs[?OutputKey==`CertificateVerificationDNSRecord`].OutputValue' \
  --output text
```

### 3. Add DNS Records

#### Certificate Verification (Required First)
```
Type: CNAME
Name: _abc123def456.travelai.com
Value: _xyz789.acm-validations.aws.
TTL: 300
```

#### Development Subdomain
```
Type: CNAME
Name: dev
Value: develop.<amplify-app-id>.amplifyapp.com
TTL: 300
```

#### Staging Subdomain
```
Type: CNAME
Name: staging
Value: staging.<amplify-app-id>.amplifyapp.com
TTL: 300
```

#### Production Root Domain (Route 53)
```
Type: A (ALIAS)
Name: @ or blank
Value: main.<amplify-app-id>.amplifyapp.com
TTL: 300
```

### 4. Verify
```bash
# Check DNS propagation
dig dev.travelai.com CNAME

# Test access
curl -I https://dev.travelai.com
```

## Domain Mapping

| Environment | Domain | Branch | Amplify URL |
|------------|--------|--------|-------------|
| Dev | dev.travelai.com | develop | develop.{app-id}.amplifyapp.com |
| Staging | staging.travelai.com | staging | staging.{app-id}.amplifyapp.com |
| Production | travelai.com | main | main.{app-id}.amplifyapp.com |

## Common Commands

### Get Amplify App ID
```bash
aws amplify list-apps --query 'apps[?name==`travelai-dev-frontend-dev`].appId' --output text
```

### Check Domain Status
```bash
aws amplify get-domain-association \
  --app-id <app-id> \
  --domain-name travelai.com \
  --query 'domainAssociation.domainStatus'
```

### List All Domains
```bash
aws amplify list-domain-associations --app-id <app-id>
```

## Troubleshooting Quick Fixes

### Certificate Pending
```bash
# Verify CNAME record exists
dig _abc123def456.travelai.com CNAME

# Wait 5-30 minutes for verification
```

### Domain Not Resolving
```bash
# Flush DNS cache
sudo dscacheutil -flushcache; sudo killall -HUP mDNSResponder  # macOS
sudo systemd-resolve --flush-caches  # Linux
ipconfig /flushdns  # Windows

# Check from external DNS
nslookup dev.travelai.com 8.8.8.8
```

### SSL Errors
- Wait 15-30 minutes after DNS verification
- Check certificate status in Amplify Console
- Verify HTTPS redirect is enabled

## DNS Provider Specific

### Route 53
```bash
# Get hosted zone ID
aws route53 list-hosted-zones-by-name --dns-name travelai.com

# Add CNAME record
aws route53 change-resource-record-sets \
  --hosted-zone-id Z123456 \
  --change-batch file://dns-change.json
```

### Cloudflare
- Disable proxy (gray cloud) during setup
- Use DNS only mode for Amplify domains
- Enable proxy after verification complete

### GoDaddy / Namecheap
- Use @ for root domain
- Use subdomain name without domain (e.g., "dev" not "dev.travelai.com")
- TTL: 600 seconds (10 minutes) or Auto

## Verification Checklist

- [ ] Stack deployed successfully
- [ ] Certificate verification CNAME added
- [ ] Certificate status: "Issued" (wait 15-30 min)
- [ ] Subdomain CNAME records added
- [ ] DNS propagation complete (check with dig)
- [ ] HTTPS access works
- [ ] HTTP redirects to HTTPS
- [ ] Correct environment content displays

## Timeline

| Step | Expected Time |
|------|---------------|
| Stack deployment | 5-10 minutes |
| DNS propagation | 5 minutes - 48 hours (typically 5-30 min) |
| Certificate verification | 5-30 minutes after DNS |
| Certificate provisioning | 15-30 minutes after verification |
| Total (typical) | 30-60 minutes |
| Total (worst case) | Up to 48 hours |

## Support Resources

- **AWS Amplify Console**: Check domain status and certificate
- **Route 53 Console**: Verify DNS records
- **DNS Checker**: https://www.whatsmydns.net/
- **SSL Checker**: https://www.ssllabs.com/ssltest/

## Next Steps After Setup

1. Update CORS configuration to include custom domains
2. Update frontend environment variables with custom domain URLs
3. Test all environments thoroughly
4. Set up monitoring and alerts
5. Document domain configuration for team

## Important Notes

- **Certificate Auto-Renewal**: Amplify automatically renews SSL certificates
- **No Extra Cost**: Custom domains don't add costs beyond standard Amplify pricing
- **HTTPS Only**: Amplify enforces HTTPS; HTTP automatically redirects
- **Wildcard Not Supported**: Each subdomain must be explicitly configured
- **DNS Changes**: Can take up to 48 hours to propagate globally
