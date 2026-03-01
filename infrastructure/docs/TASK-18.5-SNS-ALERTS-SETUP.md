# Task 18.5: SNS Alerts Configuration - Setup Guide

## Summary

Configured severity-based SNS alert routing with three topics (Critical, Warning, Info) and integrated with Slack (AWS Chatbot) and PagerDuty for comprehensive incident management.

## What Was Implemented

### 1. Multiple SNS Topics

Created three SNS topics for severity-based alert routing:

- **Critical Alerts** (`travel-ai-critical-alerts-{stage}`)
  - Routes to: PagerDuty + Slack + Email
  - For: System failures, severe errors, data loss
  
- **Warning Alerts** (`travel-ai-warning-alerts-{stage}`)
  - Routes to: Slack + Email
  - For: Performance degradation, throttling, elevated errors
  
- **Info Alerts** (`travel-ai-info-alerts-{stage}`)
  - Routes to: Email only
  - For: Operational metrics, capacity planning

### 2. Email Subscriptions

Automatically configured for all three topics when `alertEmail` is set in environment config:

```json
{
  "alertEmail": "ops-team@example.com"
}
```

### 3. Slack Integration (AWS Chatbot)

Configured AWS Chatbot to send Critical and Warning alerts to Slack channel:

- Requires `slackWorkspaceId` and `slackChannelId` parameters
- IAM role with CloudWatch read permissions
- Logging enabled for troubleshooting

### 4. PagerDuty Integration

Configured HTTPS subscription to forward Critical alerts to PagerDuty:

- Requires `pagerDutyIntegrationUrl` parameter
- Only Critical alerts trigger PagerDuty incidents
- Auto-resolution when alarm returns to OK

### 5. Updated Alarm Routing

All CloudWatch alarms updated to use appropriate severity topics:

**Critical Alarms**:
- API 5XX errors
- Lambda errors
- DynamoDB system errors
- X-Ray high error rate
- Critical system health composite alarm

**Warning Alarms**:
- API 4XX errors
- API high latency
- Lambda throttles
- Lambda high duration
- Lambda concurrent execution
- DynamoDB throttles
- DynamoDB high latency
- Search failures
- X-Ray high latency
- Performance degradation composite alarm

**Info Alarms**:
- Low booking rate (production only)

## Quick Start

### Basic Deployment (Email Only)

1. Set alert email in environment config:
   ```json
   {
     "alertEmail": "your-team@example.com"
   }
   ```

2. Deploy:
   ```bash
   cd infrastructure
   npm run build
   cdk deploy TravelAIStack/MonitoringStack
   ```

3. Confirm email subscriptions (check inbox for 3 confirmation emails)

### With Slack Integration

1. Get Slack workspace and channel IDs (see detailed guide below)

2. Deploy with Slack parameters:
   ```bash
   cdk deploy TravelAIStack/MonitoringStack \
     --context slackWorkspaceId=T0XXXXXXXXX \
     --context slackChannelId=C0XXXXXXXXX
   ```

3. Verify AWS Chatbot configuration in AWS Console

4. Test by triggering a test alarm

### With PagerDuty Integration

1. Get PagerDuty integration URL (see detailed guide below)

2. Deploy with PagerDuty parameter:
   ```bash
   cdk deploy TravelAIStack/MonitoringStack \
     --context pagerDutyIntegrationUrl=https://events.pagerduty.com/integration/YOUR_KEY
   ```

3. Verify subscription in SNS console

4. Test by triggering a critical alarm

### Full Integration (All Channels)

```bash
cdk deploy TravelAIStack/MonitoringStack \
  --context slackWorkspaceId=T0XXXXXXXXX \
  --context slackChannelId=C0XXXXXXXXX \
  --context pagerDutyIntegrationUrl=https://events.pagerduty.com/integration/YOUR_KEY
```

## Slack Setup (Detailed)

### Step 1: Configure AWS Chatbot with Slack

1. Go to AWS Chatbot console: https://console.aws.amazon.com/chatbot/
2. Click "Configure new client"
3. Select "Slack"
4. Click "Configure"
5. You'll be redirected to Slack
6. Select your workspace
7. Click "Allow" to authorize AWS Chatbot
8. You'll be redirected back to AWS Console

### Step 2: Get Slack Workspace ID

1. In AWS Chatbot console, you'll see your workspace listed
2. The Workspace ID is shown (format: `T0XXXXXXXXX`)
3. Copy this ID

### Step 3: Get Slack Channel ID

**Method 1: From Slack App**
1. In Slack, right-click the channel name
2. Select "View channel details"
3. Scroll to bottom
4. Copy the Channel ID (format: `C0XXXXXXXXX`)

**Method 2: From Channel URL**
1. Open the channel in Slack
2. Look at the URL: `https://app.slack.com/client/T0XXX/C0XXX`
3. The second part (`C0XXX`) is the Channel ID

### Step 4: Invite AWS Chatbot to Channel

1. In Slack, go to your alerts channel
2. Type: `/invite @AWS Chatbot`
3. Press Enter

### Step 5: Deploy and Test

1. Deploy with Slack parameters (see Quick Start above)

2. Test with a manual alarm trigger:
   ```bash
   aws cloudwatch set-alarm-state \
     --alarm-name travel-ai-api-5xx-errors-prod \
     --state-value ALARM \
     --state-reason "Testing Slack integration"
   ```

3. Check Slack channel for notification

4. Reset alarm:
   ```bash
   aws cloudwatch set-alarm-state \
     --alarm-name travel-ai-api-5xx-errors-prod \
     --state-value OK \
     --state-reason "Test complete"
   ```

## PagerDuty Setup (Detailed)

### Step 1: Create PagerDuty Service

1. Log in to PagerDuty: https://app.pagerduty.com/
2. Go to "Services" → "Service Directory"
3. Click "New Service"
4. Fill in details:
   - **Name**: Travel AI - Production (or your environment)
   - **Description**: Critical alerts for Travel AI application
   - **Escalation Policy**: Select or create appropriate policy
5. Click "Next"
6. Select "Integrate via" → "Events API v2"
7. Click "Create Service"

### Step 2: Get Integration URL

1. You'll be taken to the service page
2. Go to "Integrations" tab
3. Find "Events API V2" integration
4. Click to expand
5. Copy the "Integration URL"
   - Format: `https://events.pagerduty.com/integration/INTEGRATION_KEY/enqueue`
6. Save this URL securely

### Step 3: Configure Escalation Policy (Optional)

1. Go to "People" → "Escalation Policies"
2. Create or edit policy for Travel AI
3. Add escalation levels:
   - Level 1: Primary on-call (notify immediately)
   - Level 2: Secondary on-call (after 15 minutes)
   - Level 3: Engineering manager (after 30 minutes)
4. Save policy

### Step 4: Deploy and Test

1. Deploy with PagerDuty parameter (see Quick Start above)

2. Verify SNS subscription:
   ```bash
   aws sns list-subscriptions-by-topic \
     --topic-arn arn:aws:sns:REGION:ACCOUNT:travel-ai-critical-alerts-prod
   ```

3. Test with a critical alarm:
   ```bash
   aws cloudwatch set-alarm-state \
     --alarm-name travel-ai-lambda-errors-prod \
     --state-value ALARM \
     --state-reason "Testing PagerDuty integration"
   ```

4. Check PagerDuty for incident

5. Acknowledge and resolve incident in PagerDuty

6. Reset alarm to OK

## Testing Checklist

### Email Notifications
- [ ] Confirm all 3 email subscriptions
- [ ] Trigger test alarm for each severity
- [ ] Verify email received for each
- [ ] Check email formatting and content

### Slack Integration
- [ ] AWS Chatbot app added to channel
- [ ] Trigger critical alarm → verify Slack notification
- [ ] Trigger warning alarm → verify Slack notification
- [ ] Trigger info alarm → verify NO Slack notification
- [ ] Check message formatting and links

### PagerDuty Integration
- [ ] SNS subscription confirmed
- [ ] Trigger critical alarm → verify incident created
- [ ] Verify incident details and severity
- [ ] Test auto-resolution (alarm → OK)
- [ ] Verify on-call engineer notified

### Alert Routing
- [ ] Critical alarms → PagerDuty + Slack + Email
- [ ] Warning alarms → Slack + Email (no PagerDuty)
- [ ] Info alarms → Email only

## Troubleshooting

### Email Not Received

**Problem**: Email subscription not confirmed

**Solution**:
```bash
# Check subscription status
aws sns list-subscriptions-by-topic --topic-arn TOPIC_ARN

# If PendingConfirmation, check spam folder for confirmation email
# Or resend confirmation:
aws sns subscribe \
  --topic-arn TOPIC_ARN \
  --protocol email \
  --notification-endpoint your-email@example.com
```

### Slack Not Working

**Problem**: AWS Chatbot not configured

**Solution**:
1. Check AWS Chatbot console
2. Verify workspace and channel IDs
3. Ensure AWS Chatbot app is in channel
4. Check IAM role permissions
5. Review CloudWatch Logs: `/aws/chatbot/travel-ai-alerts-{stage}`

**Problem**: Messages not appearing

**Solution**:
```bash
# Test with manual publish
aws sns publish \
  --topic-arn arn:aws:sns:REGION:ACCOUNT:travel-ai-critical-alerts-prod \
  --message "Test message"

# Check Chatbot logs
aws logs tail /aws/chatbot/travel-ai-alerts-prod --follow
```

### PagerDuty Not Working

**Problem**: Subscription not confirmed

**Solution**:
```bash
# Check subscription
aws sns list-subscriptions-by-topic \
  --topic-arn arn:aws:sns:REGION:ACCOUNT:travel-ai-critical-alerts-prod

# Look for HTTPS subscription with PagerDuty URL
# If missing, redeploy with correct URL
```

**Problem**: Incidents not created

**Solution**:
1. Verify integration URL is correct
2. Check PagerDuty service status
3. Test URL directly:
   ```bash
   curl -X POST YOUR_PAGERDUTY_URL \
     -H "Content-Type: application/json" \
     -d '{
       "event_action": "trigger",
       "payload": {
         "summary": "Test incident",
         "severity": "critical",
         "source": "test"
       }
     }'
   ```
4. Check SNS delivery logs (enable if not already)

## Configuration Files

### Environment Config (production.json)

```json
{
  "environment": "production",
  "alertEmail": "ops-team@example.com",
  "monitoring": {
    "enableDetailedMetrics": true,
    "enableXRayTracing": true,
    "logRetentionDays": 90,
    "alarmActions": [],
    "dashboardEnabled": true
  }
}
```

### CDK Context (cdk.context.json)

```json
{
  "slackWorkspaceId": "T0XXXXXXXXX",
  "slackChannelId": "C0XXXXXXXXX",
  "pagerDutyIntegrationUrl": "https://events.pagerduty.com/integration/YOUR_KEY"
}
```

## Outputs

After deployment, you'll see these outputs:

```
TravelAIStack/MonitoringStack.AlarmTopicArn = arn:aws:sns:...
TravelAIStack/MonitoringStack.CriticalAlertTopicArn = arn:aws:sns:...
TravelAIStack/MonitoringStack.WarningAlertTopicArn = arn:aws:sns:...
TravelAIStack/MonitoringStack.InfoAlertTopicArn = arn:aws:sns:...
```

Save these ARNs for reference and testing.

## Next Steps

1. **Confirm all subscriptions**: Check email and verify all 3 topics
2. **Test each integration**: Use test alarms to verify routing
3. **Review escalation procedures**: See [alert-escalation-procedures.md](./alert-escalation-procedures.md)
4. **Set up on-call schedule**: Configure PagerDuty rotation
5. **Create runbooks**: Document response procedures for each alarm
6. **Train team**: Ensure all engineers understand alert system
7. **Monitor alert volume**: Adjust thresholds if too noisy

## Related Documentation

- [SNS Alert Configuration Guide](./sns-alert-configuration.md) - Comprehensive configuration details
- [Alert Escalation Procedures](./alert-escalation-procedures.md) - Incident response workflows
- [CloudWatch Alarms](./TASK-18.3-CLOUDWATCH-ALARMS.md) - Alarm configuration details
- [Alarm Runbook](./alarm-runbook.md) - Troubleshooting procedures

## Support

For issues or questions:
- AWS Support: Open ticket in AWS Console
- PagerDuty Support: support@pagerduty.com
- Slack Support: Check workspace admin settings
- Internal: #platform-support Slack channel
