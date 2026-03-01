# Travel AI Application - Troubleshooting Guide

## Table of Contents

1. [Overview](#overview)
2. [Frontend Issues](#frontend-issues)
3. [Backend Issues](#backend-issues)
4. [Authentication & Authorization Issues](#authentication--authorization-issues)
5. [Infrastructure & Deployment Issues](#infrastructure--deployment-issues)
6. [Performance Issues](#performance-issues)
7. [Integration Issues](#integration-issues)
8. [Monitoring & Debugging Tools](#monitoring--debugging-tools)
9. [Error Codes Reference](#error-codes-reference)
10. [Troubleshooting Procedures](#troubleshooting-procedures)
11. [Escalation Guidelines](#escalation-guidelines)

---

## Overview

This guide provides comprehensive troubleshooting procedures for the Travel AI Application. It consolidates troubleshooting information from across the project and provides step-by-step resolution procedures for common issues.

### Quick Diagnostic Commands

```bash
# Check overall system health
curl https://api.travelai.com/health

# Check CloudFormation stack status
aws cloudformation describe-stacks --stack-name TravelAIStack-production

# Check recent Lambda errors
aws logs tail /aws/lambda/TravelAI-production-* --since 30m --filter-pattern "ERROR"

# Check API Gateway metrics
aws cloudwatch get-metric-statistics \
  --namespace AWS/ApiGateway \
  --metric-name 5XXError \
  --start-time $(date -u -d '1 hour ago' +%s) \
  --end-time $(date -u +%s) \
  --period 300 \
  --statistics Sum

# Check DynamoDB throttling
aws cloudwatch get-metric-statistics \
  --namespace AWS/DynamoDB \
  --metric-name UserErrors \
  --dimensions Name=TableName,Value=TravelAI-production-Users \
  --start-time $(date -u -d '1 hour ago' +%s) \
  --end-time $(date -u +%s) \
  --period 300 \
  --statistics Sum
```

### Severity Levels

- **P0 (Critical)**: Complete outage, data loss, security breach - Immediate escalation
- **P1 (High)**: Major functionality broken, significant user impact - Escalate within 15 min
- **P2 (Medium)**: Minor functionality broken, limited user impact - Escalate within 1 hour
- **P3 (Low)**: Cosmetic issues, no user impact - Standard resolution

### Related Documentation

This guide references and consolidates information from:

- [Deployment Runbook](./DEPLOYMENT_RUNBOOK.md) - Deployment procedures and troubleshooting
- [Alarm Runbook](../infrastructure/docs/alarm-runbook.md) - CloudWatch alarm response procedures
- [API Documentation](./API_DOCUMENTATION.md) - API endpoints and error codes
- [Environment Variables](./ENVIRONMENT_VARIABLES.md) - Configuration reference
- [Amplify GitHub Troubleshooting](../infrastructure/docs/amplify-github-troubleshooting.md) - GitHub connection issues
- [Amplify Domain Troubleshooting](../infrastructure/docs/amplify-domain-troubleshooting.md) - Custom domain issues
- [Error Handling Documentation](../frontend/src/services/ERROR_HANDLING.md) - Frontend error handling
- [Auth Service README](../lambda/functions/auth/README.md) - Authentication troubleshooting

---

## Frontend Issues

### Issue 1: Application Won't Load (Blank Page)

**Symptoms:**
- Browser shows blank page
- No content rendered
- Loading spinner never completes

**Diagnosis:**
1. Open browser developer console (F12)
2. Check Console tab for JavaScript errors
3. Check Network tab for failed requests
4. Check Application tab for service worker issues

**Common Causes & Solutions:**

**A. JavaScript Build Errors**
```bash
# Check Amplify build logs
aws amplify list-jobs --app-id <app-id> --branch-name main --max-results 1

# Get detailed build logs
aws amplify get-job --app-id <app-id> --branch-name main --job-id <job-id>

# Test build locally
cd frontend
npm install
npm run build
```

**B. Missing Environment Variables**
```bash
# Verify environment variables
aws amplify get-branch --app-id <app-id> --branch-name main \
  --query 'branch.environmentVariables'

# Required variables:
# - VITE_API_URL
# - VITE_AWS_REGION
# - VITE_USER_POOL_ID
# - VITE_USER_POOL_CLIENT_ID

# Update if missing
aws amplify update-branch \
  --app-id <app-id> \
  --branch-name main \
  --environment-variables VITE_API_URL=https://api.travelai.com

# Trigger rebuild
aws amplify start-job --app-id <app-id> --branch-name main --job-type RELEASE
```

**C. CORS Issues**
Check browser console for:
```
Access to fetch at 'https://api.travelai.com' from origin 'https://travelai.com' 
has been blocked by CORS policy
```

Solution: Verify API Gateway CORS configuration in infrastructure/lib/api-stack.ts

**Reference:** See [Deployment Runbook - Frontend Deployment](./DEPLOYMENT_RUNBOOK.md#frontend-deployment)

---

### Issue 2: API Connectivity Errors

**Symptoms:**
- "Network error" messages
- Failed API requests in Network tab
- Timeout errors

**Diagnosis:**
```bash
# Test API endpoint directly
curl -I https://api.travelai.com/health

# Check API Gateway status
aws apigateway get-rest-apis --query 'items[?name==`TravelAI-API-production`]'

# Check CloudWatch logs
aws logs tail /aws/apigateway/TravelAI-production --since 30m
```

**Common Causes & Solutions:**

**A. API Gateway Down**
- Check AWS Service Health Dashboard
- Verify API Gateway deployment status
- Check CloudFormation stack status

**B. Incorrect API URL**
```bash
# Verify API URL in environment variables
# Should match API Gateway endpoint

# Get correct API URL
aws cloudformation describe-stacks \
  --stack-name TravelAIStack-production \
  --query 'Stacks[0].Outputs[?OutputKey==`ApiUrl`].OutputValue' \
  --output text
```

**C. Network/Firewall Issues**
- Check browser network settings
- Verify no corporate firewall blocking
- Test from different network

**Reference:** See [API Documentation](./API_DOCUMENTATION.md)

---

### Issue 3: Authentication Errors

**Symptoms:**
- "Authentication required" messages
- Automatic logout
- Token expired errors

**Diagnosis:**
```bash
# Check Cognito User Pool status
aws cognito-idp describe-user-pool --user-pool-id <pool-id>

# Check recent authentication errors
aws logs filter-log-events \
  --log-group-name /aws/lambda/TravelAI-production-AuthHandler \
  --filter-pattern "ERROR" \
  --since 1h
```

**Solutions:**
1. Clear browser cache and cookies
2. Log out and log in again
3. Check token expiration (default: 1 hour)
4. Verify Cognito configuration

**Reference:** See [Authentication & Authorization Issues](#authentication--authorization-issues)

---

### Issue 4: Slow Page Load Times

**Symptoms:**
- Pages take > 5 seconds to load
- Images load slowly
- Laggy interactions

**Diagnosis:**
```bash
# Check CloudFront cache hit rate
aws cloudwatch get-metric-statistics \
  --namespace AWS/CloudFront \
  --metric-name CacheHitRate \
  --dimensions Name=DistributionId,Value=<distribution-id> \
  --start-time $(date -u -d '1 hour ago' +%s) \
  --end-time $(date -u +%s) \
  --period 300 \
  --statistics Average

# Run Lighthouse audit
npx lighthouse https://travelai.com --view
```

**Solutions:**
1. Invalidate CloudFront cache: `./infrastructure/scripts/invalidate-cloudfront-cache.sh production`
2. Check image optimization
3. Review bundle size: `cd frontend && npm run build -- --report`
4. Enable compression in CloudFront

**Reference:** See [Performance Issues](#performance-issues)

---

## Backend Issues

### Issue 1: Lambda Function Errors

**Symptoms:**
- 502 Bad Gateway errors
- 500 Internal Server Error
- Timeout errors

**Diagnosis:**
```bash
# Check Lambda function status
aws lambda list-functions \
  --query 'Functions[?contains(FunctionName, `TravelAI-production`)]'

# Check recent errors
aws logs tail /aws/lambda/TravelAI-production-* --since 30m --filter-pattern "ERROR"

# Get specific function logs
aws logs tail /aws/lambda/TravelAI-production-AuthHandler --since 1h

# Check X-Ray traces
aws xray get-trace-summaries \
  --start-time $(date -u -d '1 hour ago' +%s) \
  --end-time $(date -u +%s) \
  --filter-expression 'error = true'
```

**Common Causes & Solutions:**

**A. Function Timeout**
```bash
# Check function timeout setting
aws lambda get-function-configuration \
  --function-name TravelAI-production-AuthHandler \
  --query 'Timeout'

# Increase timeout if needed (update in CDK and redeploy)
```

**B. Out of Memory**
```bash
# Check memory usage
aws logs filter-log-events \
  --log-group-name /aws/lambda/TravelAI-production-AuthHandler \
  --filter-pattern "Memory Size"

# Increase memory in CDK configuration
```

**C. Missing Environment Variables**
```bash
# Check function environment variables
aws lambda get-function-configuration \
  --function-name TravelAI-production-AuthHandler \
  --query 'Environment.Variables'
```

**D. Dependency Issues**
- Check Lambda layers are attached
- Verify node_modules are included
- Test function locally with SAM

**Reference:** See [Deployment Runbook - Lambda Issues](./DEPLOYMENT_RUNBOOK.md#troubleshooting)

---

### Issue 2: DynamoDB Throttling

**Symptoms:**
- `ProvisionedThroughputExceededException` errors
- Slow database operations
- Failed write operations

**Diagnosis:**
```bash
# Check throttling metrics
aws cloudwatch get-metric-statistics \
  --namespace AWS/DynamoDB \
  --metric-name UserErrors \
  --dimensions Name=TableName,Value=TravelAI-production-Users \
  --start-time $(date -u -d '1 hour ago' +%s) \
  --end-time $(date -u +%s) \
  --period 300 \
  --statistics Sum

# Check consumed capacity
aws dynamodb describe-table \
  --table-name TravelAI-production-Users \
  --query 'Table.BillingModeSummary'
```

**Solutions:**

**A. Switch to On-Demand Mode**
```bash
aws dynamodb update-table \
  --table-name TravelAI-production-Users \
  --billing-mode PAY_PER_REQUEST
```

**B. Increase Provisioned Capacity**
```bash
aws dynamodb update-table \
  --table-name TravelAI-production-Users \
  --provisioned-throughput ReadCapacityUnits=100,WriteCapacityUnits=100
```

**C. Optimize Queries**
- Use indexes for frequent queries
- Implement caching layer
- Batch operations where possible

**Reference:** See [Alarm Runbook - DynamoDB Alarms](../infrastructure/docs/alarm-runbook.md#dynamodb-alarms)

---

### Issue 3: API Gateway 5XX Errors

**Symptoms:**
- 502 Bad Gateway
- 503 Service Unavailable
- 504 Gateway Timeout

**Diagnosis:**
```bash
# Check API Gateway metrics
aws cloudwatch get-metric-statistics \
  --namespace AWS/ApiGateway \
  --metric-name 5XXError \
  --dimensions Name=ApiName,Value=TravelAI-API-production \
  --start-time $(date -u -d '1 hour ago' +%s) \
  --end-time $(date -u +%s) \
  --period 300 \
  --statistics Sum

# Check API Gateway logs
aws logs tail /aws/apigateway/TravelAI-production --since 30m
```

**Common Causes:**
- Lambda function errors (see Issue 1)
- Lambda timeout (default: 30s)
- Integration timeout
- Malformed Lambda response

**Solutions:**
1. Check Lambda function logs
2. Verify Lambda integration configuration
3. Test Lambda function directly
4. Check API Gateway integration timeout settings

---

### Issue 4: Bedrock AI Service Errors

**Symptoms:**
- AI recommendations not working
- Search results incomplete
- "AI service unavailable" errors

**Diagnosis:**
```bash
# Check Bedrock service status
aws bedrock list-foundation-models --region us-east-1

# Check Lambda logs for Bedrock errors
aws logs filter-log-events \
  --log-group-name /aws/lambda/TravelAI-production-RecommendationEngine \
  --filter-pattern "bedrock" \
  --since 1h
```

**Solutions:**
1. Verify Bedrock service is available in region
2. Check IAM permissions for Bedrock access
3. Verify model ID is correct
4. Check rate limits and quotas
5. Implement fallback mechanism

**Reference:** See [Bedrock Setup Documentation](../infrastructure/docs/bedrock-setup.md)

---

## Authentication & Authorization Issues

### Issue 1: Login Failures

**Symptoms:**
- "Invalid credentials" error
- "Email not verified" error
- Login button not responding

**Diagnosis:**
```bash
# Check Cognito User Pool
aws cognito-idp describe-user-pool --user-pool-id <pool-id>

# Check user status
aws cognito-idp admin-get-user \
  --user-pool-id <pool-id> \
  --username user@example.com

# Check auth Lambda logs
aws logs tail /aws/lambda/TravelAI-production-AuthHandler --since 30m
```

**Common Error Codes:**

| Error Code | Meaning | Solution |
|------------|---------|----------|
| `INVALID_CREDENTIALS` | Wrong email/password | User should reset password |
| `EMAIL_NOT_VERIFIED` | Email not confirmed | Resend verification email |
| `PASSWORD_RESET_REQUIRED` | Password must be reset | Initiate password reset flow |
| `TOO_MANY_REQUESTS` | Rate limit exceeded | Wait and retry |
| `USER_NOT_FOUND` | User doesn't exist | Check email or register |

**Solutions:**
1. Verify Cognito User Pool configuration
2. Check user account status
3. Resend verification email if needed
4. Reset password if forgotten
5. Check for account lockout

**Reference:** See [Auth Service README](../lambda/functions/auth/README.md)

---

### Issue 2: Token Expiration/Refresh Issues

**Symptoms:**
- Frequent logouts
- "Token expired" errors
- Refresh token invalid

**Diagnosis:**
```bash
# Check token expiration settings
aws cognito-idp describe-user-pool-client \
  --user-pool-id <pool-id> \
  --client-id <client-id> \
  --query 'UserPoolClient.TokenValidityUnits'
```

**Solutions:**
1. Implement automatic token refresh
2. Check refresh token validity (default: 30 days)
3. Clear browser storage and re-login
4. Verify token refresh endpoint is working

---

### Issue 3: JWT Validation Errors

**Symptoms:**
- 401 Unauthorized errors
- "Invalid token" messages
- Token signature verification failed

**Diagnosis:**
```bash
# Check JWT middleware logs
aws logs filter-log-events \
  --log-group-name /aws/lambda/TravelAI-production-* \
  --filter-pattern "INVALID_TOKEN" \
  --since 1h
```

**Common Causes:**
- Expired token
- Invalid signature
- Wrong User Pool ID
- Token from different environment

**Solutions:**
1. Verify User Pool ID matches
2. Check token hasn't expired
3. Ensure token is from correct Cognito pool
4. Clear tokens and re-authenticate

**Reference:** See [JWT Middleware Documentation](../lambda/functions/auth/README.md#jwt-token-validation-middleware)

---

## Infrastructure & Deployment Issues

### Issue 1: CDK Deployment Failures

**Symptoms:**
- `cdk deploy` fails
- CloudFormation stack in ROLLBACK state
- Resource creation errors

**Diagnosis:**
```bash
# Check stack status
aws cloudformation describe-stacks --stack-name TravelAIStack-production

# Check stack events
aws cloudformation describe-stack-events \
  --stack-name TravelAIStack-production \
  --max-items 20

# Check for failed resources
aws cloudformation list-stack-resources \
  --stack-name TravelAIStack-production \
  --query 'StackResourceSummaries[?ResourceStatus==`CREATE_FAILED`]'
```

**Common Issues:**
- Insufficient IAM permissions
- Resource limits exceeded
- Resource name conflicts
- Breaking changes

**Solutions:** See [Deployment Runbook - Troubleshooting](./DEPLOYMENT_RUNBOOK.md#troubleshooting)

---

### Issue 2: Amplify Build Failures

**Symptoms:**
- Build fails in Amplify Console
- "npm install" errors
- Build timeout

**Diagnosis:**
```bash
# Check build status
aws amplify list-jobs --app-id <app-id> --branch-name main --max-results 5

# Get build logs
aws amplify get-job --app-id <app-id> --branch-name main --job-id <job-id>
```

**Solutions:**
1. Check build specification (amplify.yml)
2. Verify Node.js version compatibility
3. Check for dependency conflicts
4. Increase build timeout if needed
5. Test build locally

**Reference:** See [Amplify Build Configuration](../infrastructure/docs/amplify-build-configuration.md)

---

### Issue 3: GitHub Connection Issues

**Symptoms:**
- Webhook not triggering builds
- "Failed to authorize GitHub" error
- Repository not found

**Solutions:** See [Amplify GitHub Troubleshooting](../infrastructure/docs/amplify-github-troubleshooting.md) for comprehensive guide

---

### Issue 4: Custom Domain Issues

**Symptoms:**
- Domain not resolving
- SSL certificate errors
- DNS_PROBE_FINISHED_NXDOMAIN

**Solutions:** See [Amplify Domain Troubleshooting](../infrastructure/docs/amplify-domain-troubleshooting.md) for comprehensive guide

---

## Performance Issues

### Issue 1: Slow API Response Times

**Symptoms:**
- API requests take > 2 seconds
- Timeout errors
- Poor user experience

**Diagnosis:**
```bash
# Check API Gateway latency
aws cloudwatch get-metric-statistics \
  --namespace AWS/ApiGateway \
  --metric-name Latency \
  --dimensions Name=ApiName,Value=TravelAI-API-production \
  --start-time $(date -u -d '1 hour ago' +%s) \
  --end-time $(date -u +%s) \
  --period 300 \
  --statistics Average,p95,p99

# Check Lambda duration
aws cloudwatch get-metric-statistics \
  --namespace AWS/Lambda \
  --metric-name Duration \
  --dimensions Name=FunctionName,Value=TravelAI-production-SearchHandler \
  --start-time $(date -u -d '1 hour ago' +%s) \
  --end-time $(date -u +%s) \
  --period 300 \
  --statistics Average,p95,p99

# Use X-Ray for detailed trace
aws xray get-trace-summaries \
  --start-time $(date -u -d '1 hour ago' +%s) \
  --end-time $(date -u +%s) \
  --filter-expression 'duration > 2'
```

**Solutions:**
1. Implement caching (API Gateway, Lambda, DynamoDB DAX)
2. Optimize database queries
3. Use indexes for frequent queries
4. Enable Lambda provisioned concurrency
5. Optimize Lambda function code
6. Reduce payload sizes

---

### Issue 2: High Lambda Cold Start Times

**Symptoms:**
- First request slow (> 3 seconds)
- Intermittent slow responses
- P95 latency high

**Solutions:**
```bash
# Enable provisioned concurrency
aws lambda put-provisioned-concurrency-config \
  --function-name TravelAI-production-AuthHandler \
  --provisioned-concurrent-executions 5

# Increase memory (more memory = faster cold starts)
aws lambda update-function-configuration \
  --function-name TravelAI-production-AuthHandler \
  --memory-size 1024
```

---

### Issue 3: Database Performance Issues

**Symptoms:**
- Slow queries
- High read/write latency
- Throttling errors

**Solutions:**
1. Add Global Secondary Indexes (GSI) for frequent queries
2. Implement caching with DynamoDB DAX
3. Use batch operations
4. Optimize partition key design
5. Enable DynamoDB auto-scaling

---

## Integration Issues

### Issue 1: Third-Party API Failures

**Symptoms:**
- Booking failures
- "External service unavailable" errors
- Timeout connecting to provider

**Diagnosis:**
```bash
# Check integration Lambda logs
aws logs filter-log-events \
  --log-group-name /aws/lambda/TravelAI-production-BookingHandler \
  --filter-pattern "external" \
  --since 1h

# Check provider status pages
# - Rail API status
# - Bus API status
# - Hotel API status
```

**Solutions:**
1. Check third-party service status
2. Verify API keys are valid
3. Check rate limits
4. Implement retry logic with exponential backoff
5. Implement circuit breaker pattern
6. Use fallback providers

---

### Issue 2: Payment Processing Errors

**Symptoms:**
- Payment failures
- "Payment declined" errors
- Stripe webhook failures

**Diagnosis:**
```bash
# Check payment Lambda logs
aws logs tail /aws/lambda/TravelAI-production-PaymentProcessor --since 30m

# Check Stripe dashboard for errors
# Check webhook delivery status
```

**Solutions:**
1. Verify Stripe API keys
2. Check webhook endpoint is accessible
3. Verify webhook signature validation
4. Check for insufficient funds
5. Implement proper error handling

---

### Issue 3: Email/SMS Delivery Failures

**Symptoms:**
- Users not receiving emails
- SMS not delivered
- SES bounce notifications

**Diagnosis:**
```bash
# Check SES sending statistics
aws ses get-send-statistics

# Check SNS delivery status
aws sns list-subscriptions

# Check notification Lambda logs
aws logs tail /aws/lambda/TravelAI-production-NotificationManager --since 1h
```

**Solutions:**
1. Verify SES is out of sandbox mode
2. Check email addresses are verified
3. Check bounce/complaint rates
4. Verify SNS topic subscriptions
5. Check SMS opt-out list

---

## Monitoring & Debugging Tools

### CloudWatch Logs Insights

**Useful Queries:**

**Find errors in last hour:**
```sql
fields @timestamp, @message, @logStream
| filter @message like /ERROR/
| sort @timestamp desc
| limit 100
```

**Find slow requests:**
```sql
fields @timestamp, @duration, @requestId
| filter @duration > 1000
| sort @duration desc
| limit 50
```

**Find specific user requests:**
```sql
fields @timestamp, @message
| filter userId = "user-123"
| sort @timestamp desc
```

**API Gateway errors by endpoint:**
```sql
fields @timestamp, status, path, ip
| filter status >= 400
| stats count() by status, path
| sort count desc
```

**Reference:** See [Log Analysis Procedures](../infrastructure/docs/log-analysis-procedures.md)

---

### X-Ray Tracing

**View service map:**
```bash
# Get trace summaries
aws xray get-trace-summaries \
  --start-time $(date -u -d '1 hour ago' +%s) \
  --end-time $(date -u +%s)

# Get specific trace
aws xray batch-get-traces --trace-ids <trace-id>

# Find errors
aws xray get-trace-summaries \
  --start-time $(date -u -d '1 hour ago' +%s) \
  --end-time $(date -u +%s) \
  --filter-expression 'error = true'

# Find slow traces
aws xray get-trace-summaries \
  --start-time $(date -u -d '1 hour ago' +%s) \
  --end-time $(date -u +%s) \
  --filter-expression 'duration > 2'
```

**Reference:** See [X-Ray Configuration](../infrastructure/docs/xray-configuration.md)

---

### CloudWatch Dashboards

Access pre-configured dashboards:

1. **System Health Dashboard** - Overall system metrics
2. **API Performance Dashboard** - API Gateway and Lambda metrics
3. **Database Dashboard** - DynamoDB metrics
4. **Cost Dashboard** - Cost and usage metrics

**Reference:** See [Dashboard Usage Guide](../infrastructure/docs/dashboard-usage-guide.md)

---

### CloudWatch Alarms

Monitor active alarms:

```bash
# List all alarms
aws cloudwatch describe-alarms --state-value ALARM

# Get alarm history
aws cloudwatch describe-alarm-history \
  --alarm-name travel-ai-api-5xx-errors-prod \
  --max-records 10
```

**Reference:** See [Alarm Runbook](../infrastructure/docs/alarm-runbook.md) for detailed alarm response procedures

---

### Local Testing Tools

**Test Lambda functions locally:**
```bash
# Using SAM
sam local invoke TravelAIAuthHandler -e events/login-event.json

# Using AWS CLI
aws lambda invoke \
  --function-name TravelAI-production-AuthHandler \
  --payload '{"body": "{\"email\":\"test@example.com\"}"}' \
  response.json
```

**Test API endpoints:**
```bash
# Using curl
curl -X POST https://api.travelai.com/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","password":"Test123!"}'

# Using httpie
http POST https://api.travelai.com/auth/login \
  email=test@example.com password=Test123!
```

---

## Error Codes Reference

### HTTP Status Codes

| Code | Meaning | Common Causes |
|------|---------|---------------|
| 400 | Bad Request | Invalid input, missing required fields |
| 401 | Unauthorized | Missing or invalid authentication token |
| 403 | Forbidden | Insufficient permissions |
| 404 | Not Found | Resource doesn't exist |
| 409 | Conflict | Resource already exists, concurrent update |
| 429 | Too Many Requests | Rate limit exceeded |
| 500 | Internal Server Error | Lambda function error, unhandled exception |
| 502 | Bad Gateway | Lambda timeout, malformed response |
| 503 | Service Unavailable | Service temporarily unavailable |
| 504 | Gateway Timeout | Request timeout (> 30 seconds) |

### Application Error Codes

**Authentication Errors:**
- `INVALID_EMAIL` - Email format invalid
- `INVALID_PASSWORD` - Password doesn't meet requirements
- `INVALID_CREDENTIALS` - Wrong email/password
- `EMAIL_NOT_VERIFIED` - Email not confirmed
- `PASSWORD_RESET_REQUIRED` - Must reset password
- `USER_EXISTS` - User already registered
- `USER_NOT_FOUND` - User doesn't exist
- `TOKEN_EXPIRED` - JWT token expired
- `INVALID_TOKEN` - JWT token invalid
- `INVALID_REFRESH_TOKEN` - Refresh token invalid

**Booking Errors:**
- `INVALID_BOOKING_TYPE` - Invalid booking type
- `INVALID_DATES` - Invalid travel dates
- `BOOKING_NOT_FOUND` - Booking doesn't exist
- `BOOKING_ALREADY_CANCELLED` - Already cancelled
- `PAYMENT_FAILED` - Payment processing failed
- `PROVIDER_ERROR` - External provider error

**Search Errors:**
- `INVALID_SEARCH_QUERY` - Invalid search parameters
- `SEARCH_FAILED` - Search service error
- `NO_RESULTS` - No results found

**Reference:** See [API Documentation](./API_DOCUMENTATION.md) for complete error code reference

---

## Troubleshooting Procedures

### Step-by-Step Diagnostic Procedure

**1. Identify the Issue (0-5 minutes)**
- What is the user-reported problem?
- What is the error message?
- When did it start?
- Is it affecting all users or specific users?
- What environment (dev/staging/production)?

**2. Check System Health (5-10 minutes)**
```bash
# Quick health check script
./infrastructure/scripts/health-check.sh production

# Or manual checks:
# - CloudFormation stack status
# - API Gateway health endpoint
# - Lambda function status
# - DynamoDB table status
# - CloudWatch alarms
```

**3. Review Recent Changes (5-10 minutes)**
- Check recent deployments
- Review Git commits
- Check configuration changes
- Review CloudFormation change sets

**4. Check Logs (10-15 minutes)**
```bash
# Check relevant logs
aws logs tail /aws/lambda/TravelAI-production-* --since 30m --filter-pattern "ERROR"

# Use CloudWatch Logs Insights for detailed analysis
```

**5. Analyze Metrics (10-15 minutes)**
- Check CloudWatch dashboards
- Review error rates
- Check latency metrics
- Review X-Ray traces

**6. Reproduce Issue (15-30 minutes)**
- Try to reproduce in dev/staging
- Test specific user flow
- Check with different accounts
- Test from different locations

**7. Implement Fix (varies)**
- Apply hotfix if critical
- Deploy fix to dev/staging first
- Test thoroughly
- Deploy to production

**8. Verify Resolution (15-30 minutes)**
- Test affected functionality
- Monitor metrics
- Check error rates
- Verify with users

**9. Document (30+ minutes)**
- Create incident report
- Update runbooks
- Add to known issues
- Share learnings with team

---

### Common Troubleshooting Workflows

**Workflow 1: User Can't Login**
1. Check Cognito User Pool status
2. Verify user exists: `aws cognito-idp admin-get-user`
3. Check user status (CONFIRMED, UNCONFIRMED, etc.)
4. Check auth Lambda logs
5. Test login with test account
6. Check frontend console for errors

**Workflow 2: API Returns 500 Error**
1. Check API Gateway logs
2. Check Lambda function logs
3. Check X-Ray traces
4. Identify failing Lambda function
5. Check function configuration
6. Test function directly
7. Check dependencies and environment variables

**Workflow 3: Slow Performance**
1. Check CloudWatch metrics (latency, duration)
2. Review X-Ray traces for bottlenecks
3. Check database query performance
4. Check for cold starts
5. Review caching effectiveness
6. Check external API response times

**Workflow 4: Deployment Failed**
1. Check CloudFormation stack events
2. Identify failed resource
3. Check IAM permissions
4. Review resource limits
5. Check for breaking changes
6. Rollback if necessary

---

## Escalation Guidelines

### When to Escalate

**Immediate Escalation (P0):**
- Complete system outage
- Data loss or corruption
- Security breach
- Payment processing completely down
- Affecting > 50% of users

**Escalate within 15 minutes (P1):**
- Major feature broken
- Authentication completely down
- Search not working
- Booking failures > 50%
- Affecting 10-50% of users

**Escalate within 1 hour (P2):**
- Minor feature broken
- Performance degradation
- Intermittent errors
- Affecting < 10% of users

**Standard resolution (P3):**
- Cosmetic issues
- Minor bugs
- Feature requests
- No user impact

### Escalation Path

**Level 1 (0-15 minutes):**
- On-Call Engineer
- Platform Team members
- Check #production-alerts Slack channel

**Level 2 (15-30 minutes):**
- Platform Team Lead
- DevOps Team Lead
- Senior Engineers

**Level 3 (30-60 minutes):**
- VP Engineering
- CTO (for P0/P1 only)
- AWS TAM (if AWS service issue)

**Level 4 (60+ minutes):**
- Executive team
- AWS Premium Support
- Third-party vendor support

### Escalation Contacts

**Internal:**
- On-Call Engineer: See [Deployment Runbook - Contact Information](./DEPLOYMENT_RUNBOOK.md#contact-information)
- Platform Team: #platform-team (Slack)
- DevOps Team: #devops (Slack)
- Security Team: #security (Slack)

**External:**
- AWS Support: 1-800-xxx-xxxx
- AWS TAM: [Contact Info]
- Stripe Support: https://support.stripe.com
- Third-party API Support: [Contact Info]

### Escalation Communication Template

```
Subject: [P0/P1/P2] Production Issue - [Brief Description]

Severity: P0/P1/P2
Environment: Production
Started: [Timestamp]
Impact: [Description of user impact]
Affected Users: [Percentage or number]

Current Status:
[What we know]

Actions Taken:
[What we've done]

Next Steps:
[What we're doing next]

ETA: [Estimate or "Unknown"]
```

---

## Additional Resources

### Documentation
- [Deployment Runbook](./DEPLOYMENT_RUNBOOK.md)
- [Alarm Runbook](../infrastructure/docs/alarm-runbook.md)
- [API Documentation](./API_DOCUMENTATION.md)
- [Environment Variables](./ENVIRONMENT_VARIABLES.md)

### AWS Documentation
- [Lambda Troubleshooting](https://docs.aws.amazon.com/lambda/latest/dg/lambda-troubleshooting.html)
- [API Gateway Troubleshooting](https://docs.aws.amazon.com/apigateway/latest/developerguide/api-gateway-troubleshooting.html)
- [DynamoDB Troubleshooting](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/Programming.Errors.html)
- [Cognito Troubleshooting](https://docs.aws.amazon.com/cognito/latest/developerguide/cognito-user-pools-using-import-tool-troubleshooting.html)

### Support Channels
- Internal: #production-alerts, #platform-team (Slack)
- AWS Support: https://console.aws.amazon.com/support/
- Community: Stack Overflow (tag: aws-lambda, aws-cdk)

---

## Appendix

### Quick Reference Commands

```bash
# System Health
curl https://api.travelai.com/health
aws cloudformation describe-stacks --stack-name TravelAIStack-production

# Logs
aws logs tail /aws/lambda/TravelAI-production-* --since 30m
aws logs filter-log-events --log-group-name /aws/lambda/TravelAI-production-AuthHandler --filter-pattern "ERROR"

# Metrics
aws cloudwatch get-metric-statistics --namespace AWS/ApiGateway --metric-name 5XXError
aws cloudwatch get-metric-statistics --namespace AWS/Lambda --metric-name Errors

# Deployment
cd infrastructure && ./scripts/deploy.sh
cd infrastructure && ./scripts/rollback.sh
cd infrastructure && ./scripts/validate-deployment.sh

# Cache
./infrastructure/scripts/invalidate-cloudfront-cache.sh production
```

### Useful Links
- CloudWatch Console: https://console.aws.amazon.com/cloudwatch/
- Lambda Console: https://console.aws.amazon.com/lambda/
- API Gateway Console: https://console.aws.amazon.com/apigateway/
- DynamoDB Console: https://console.aws.amazon.com/dynamodb/
- Cognito Console: https://console.aws.amazon.com/cognito/
- X-Ray Console: https://console.aws.amazon.com/xray/
- Status Page: https://status.travelai.com

---

**Last Updated:** $(date +%Y-%m-%d)

**Maintained By:** Platform Team

**Questions?** Contact #platform-team on Slack or platform-team@example.com

