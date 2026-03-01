# SNS Alert Configuration Guide

## Overview

The Travel AI application uses a severity-based alert routing system with three SNS topics to ensure appropriate notification channels receive alerts based on their criticality.

## Alert Severity Levels

### Critical Alerts
**Topic**: `travel-ai-critical-alerts-{stage}`  
**Channels**: PagerDuty + Slack + Email  
**Response Time**: Immediate (24/7 on-call)

Critical alerts indicate system failures or severe degradation that require immediate attention:
- API 5XX errors exceeding threshold
- Lambda function errors
- DynamoDB system errors
- X-Ray high error rates
- Composite critical system health failures

### Warning Alerts
**Topic**: `travel-ai-warning-alerts-{stage}`  
**Channels**: Slack + Email  
**Response Time**: Within business hours (or sooner if escalated)

Warning alerts indicate performance degradation or potential issues:
- API 4XX errors exceeding threshold
- API high latency (p95)
- Lambda throttling
- Lambda high duration
- Lambda concurrent execution approaching limits
- DynamoDB throttling events
- DynamoDB high latency
- High search failure rates
- X-Ray high latency
- Performance degradation composite alarms

### Info Alerts
**Topic**: `travel-ai-info-alerts-{stage}`  
**Channels**: Email only  
**Response Time**: Review during normal operations

Info alerts provide awareness of operational metrics:
- Low booking rates (production only)
- Capacity planning notifications
- Scheduled maintenance reminders

## Integration Setup

### Email Subscriptions

Email subscriptions are automatically configured if `alertEmail` is set in the environment configuration:

```json
{
  "alertEmail": "ops-team@example.com"
}
```

All three severity levels will send email notifications to this address.

### Slack Integration

Slack integration uses AWS Chatbot to send notifications to a Slack channel.

#### Prerequisites
1. Slack workspace with admin access
2. AWS Chatbot configured with Slack workspace
3. Slack channel ID for alerts

#### Configuration Steps

1. **Get Slack Workspace ID**:
   - Go to AWS Chatbot console
   - Click "Configure new client" → Slack
   - Authorize AWS Chatbot in your Slack workspace
   - Note the Workspace ID (format: `T0XXXXXXXXX`)

2. **Get Slack Channel ID**:
   - In Slack, right-click the channel → View channel details
   - Scroll down to find the Channel ID (format: `C0XXXXXXXXX`)
   - Or use the channel name with a `#` prefix

3. **Deploy with Slack Configuration**:
   ```bash
   cdk deploy --context slackWorkspaceId=T0XXXXXXXXX --context slackChannelId=C0XXXXXXXXX
   ```

4. **Verify Integration**:
   - Check AWS Chatbot console for the configuration
   - Test by triggering a test alarm
   - Verify messages appear in Slack channel

#### Slack Message Format

Slack notifications include:
- Alarm name and description
- Current state (ALARM, OK, INSUFFICIENT_DATA)
- Metric details and threshold
- Timestamp
- Direct link to CloudWatch console
- Suggested actions (if configured)

### PagerDuty Integration

PagerDuty integration uses HTTPS subscription to forward critical alerts to on-call engineers.

#### Prerequisites
1. PagerDuty account with admin access
2. PagerDuty service for Travel AI application
3. Integration URL from PagerDuty

#### Configuration Steps

1. **Create PagerDuty Service**:
   - Log in to PagerDuty
   - Go to Services → Service Directory
   - Click "New Service"
   - Name: "Travel AI - {Environment}"
   - Escalation Policy: Select appropriate policy
   - Integration Type: "Amazon CloudWatch"
   - Click "Create Service"

2. **Get Integration URL**:
   - Open the newly created service
   - Go to Integrations tab
   - Find "Amazon CloudWatch" integration
   - Copy the Integration URL (format: `https://events.pagerduty.com/integration/...`)

3. **Deploy with PagerDuty Configuration**:
   ```bash
   cdk deploy --context pagerDutyIntegrationUrl=https://events.pagerduty.com/integration/YOUR_KEY
   ```

4. **Verify Integration**:
   - Trigger a test critical alarm
   - Verify incident created in PagerDuty
   - Check that on-call engineer receives notification

#### PagerDuty Incident Details

PagerDuty incidents include:
- Incident title with alarm name
- Severity level (critical)
- Detailed description with metric information
- Links to CloudWatch console
- Auto-resolution when alarm returns to OK state

## Alert Routing Matrix

| Alarm Type | Severity | PagerDuty | Slack | Email |
|------------|----------|-----------|-------|-------|
| API 5XX Errors | Critical | ✓ | ✓ | ✓ |
| Lambda Errors | Critical | ✓ | ✓ | ✓ |
| DynamoDB System Errors | Critical | ✓ | ✓ | ✓ |
| X-Ray High Error Rate | Critical | ✓ | ✓ | ✓ |
| Critical System Health | Critical | ✓ | ✓ | ✓ |
| API 4XX Errors | Warning | - | ✓ | ✓ |
| API High Latency | Warning | - | ✓ | ✓ |
| Lambda Throttles | Warning | - | ✓ | ✓ |
| Lambda High Duration | Warning | - | ✓ | ✓ |
| DynamoDB Throttles | Warning | - | ✓ | ✓ |
| DynamoDB High Latency | Warning | - | ✓ | ✓ |
| Search Failures | Warning | - | ✓ | ✓ |
| X-Ray High Latency | Warning | - | ✓ | ✓ |
| Performance Degradation | Warning | - | ✓ | ✓ |
| Low Booking Rate | Info | - | - | ✓ |

## Environment-Specific Configuration

### Development
```json
{
  "alertEmail": "dev-team@example.com"
}
```
- Email notifications only
- No Slack or PagerDuty integration
- Higher thresholds to reduce noise

### Staging
```json
{
  "alertEmail": "staging-alerts@example.com"
}
```
- Email + Slack notifications
- No PagerDuty integration
- Production-like thresholds for testing

### Production
```json
{
  "alertEmail": "ops-team@example.com"
}
```
- Full integration: PagerDuty + Slack + Email
- Strict thresholds
- 24/7 monitoring and response

## Testing Alert Configuration

### Test Email Subscription

1. Confirm email subscription:
   ```bash
   aws sns list-subscriptions-by-topic \
     --topic-arn arn:aws:sns:REGION:ACCOUNT:travel-ai-critical-alerts-prod
   ```

2. Send test notification:
   ```bash
   aws sns publish \
     --topic-arn arn:aws:sns:REGION:ACCOUNT:travel-ai-critical-alerts-prod \
     --subject "Test Alert" \
     --message "This is a test alert from Travel AI monitoring system"
   ```

### Test Slack Integration

1. Verify Chatbot configuration:
   ```bash
   aws chatbot describe-slack-channel-configurations
   ```

2. Trigger a test alarm:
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

### Test PagerDuty Integration

1. Verify SNS subscription:
   ```bash
   aws sns list-subscriptions-by-topic \
     --topic-arn arn:aws:sns:REGION:ACCOUNT:travel-ai-critical-alerts-prod \
     --query 'Subscriptions[?Protocol==`https`]'
   ```

2. Trigger test incident:
   ```bash
   aws cloudwatch set-alarm-state \
     --alarm-name travel-ai-lambda-errors-prod \
     --state-value ALARM \
     --state-reason "Testing PagerDuty integration"
   ```

3. Verify incident in PagerDuty dashboard

4. Acknowledge and resolve incident

5. Reset alarm to OK state

## Troubleshooting

### Email Notifications Not Received

1. **Check subscription status**:
   ```bash
   aws sns list-subscriptions-by-topic --topic-arn TOPIC_ARN
   ```
   Status should be "Confirmed"

2. **Confirm subscription**: Check email for confirmation link if status is "PendingConfirmation"

3. **Check spam folder**: SNS emails may be filtered

4. **Verify email address**: Ensure correct email in config

### Slack Notifications Not Appearing

1. **Verify Chatbot configuration**:
   - Check AWS Chatbot console
   - Ensure workspace and channel IDs are correct
   - Verify IAM role permissions

2. **Check Slack channel**:
   - Ensure AWS Chatbot app is added to channel
   - Verify channel permissions

3. **Review CloudWatch Logs**:
   ```bash
   aws logs tail /aws/chatbot/travel-ai-alerts-prod --follow
   ```

4. **Test with manual publish**:
   ```bash
   aws sns publish --topic-arn TOPIC_ARN --message "Test"
   ```

### PagerDuty Incidents Not Created

1. **Verify subscription**:
   ```bash
   aws sns get-subscription-attributes --subscription-arn SUBSCRIPTION_ARN
   ```

2. **Check PagerDuty integration**:
   - Verify integration URL is correct
   - Check PagerDuty service status
   - Review integration logs in PagerDuty

3. **Test with curl**:
   ```bash
   curl -X POST PAGERDUTY_URL \
     -H "Content-Type: application/json" \
     -d '{"event_action":"trigger","payload":{"summary":"Test"}}'
   ```

4. **Check SNS delivery logs**:
   - Enable SNS delivery status logging
   - Review CloudWatch Logs for delivery failures

### High Alert Volume

1. **Review alarm thresholds**: May need adjustment based on actual traffic

2. **Check for false positives**: Investigate if alarms are triggered by normal operations

3. **Implement alert suppression**: Use composite alarms to reduce noise

4. **Adjust evaluation periods**: Increase to reduce sensitivity

## Maintenance

### Adding New Alert Recipients

1. **Email**: Add subscription via SNS console or CLI
2. **Slack**: Update Chatbot configuration with new channel
3. **PagerDuty**: Add to escalation policy in PagerDuty

### Modifying Alert Thresholds

Edit `infrastructure/lib/monitoring-stack.ts`:

```typescript
private getAlarmThresholds(stage: string) {
  return {
    prod: {
      api5xxErrors: 50,  // Adjust as needed
      // ... other thresholds
    }
  };
}
```

Redeploy:
```bash
cdk deploy TravelAIStack/MonitoringStack
```

### Disabling Alerts Temporarily

1. **Disable specific alarm**:
   ```bash
   aws cloudwatch disable-alarm-actions --alarm-names ALARM_NAME
   ```

2. **Re-enable**:
   ```bash
   aws cloudwatch enable-alarm-actions --alarm-names ALARM_NAME
   ```

3. **Disable all alarms** (maintenance window):
   ```bash
   aws cloudwatch describe-alarms --query 'MetricAlarms[*].AlarmName' \
     | jq -r '.[]' \
     | xargs -I {} aws cloudwatch disable-alarm-actions --alarm-names {}
   ```

## Best Practices

1. **Test integrations regularly**: Monthly test of all notification channels

2. **Review alert effectiveness**: Quarterly review of alert volume and response times

3. **Update escalation policies**: Keep PagerDuty escalation policies current

4. **Document runbooks**: Link alarms to specific runbook procedures

5. **Monitor alert fatigue**: Track acknowledgment times and adjust thresholds

6. **Use composite alarms**: Reduce noise by combining related alarms

7. **Implement auto-remediation**: Use Lambda functions to auto-resolve common issues

8. **Maintain contact lists**: Keep email lists and on-call schedules updated

## Related Documentation

- [CloudWatch Alarms Configuration](./TASK-18.3-CLOUDWATCH-ALARMS.md)
- [Alert Escalation Procedures](./alert-escalation-procedures.md)
- [Incident Response Runbook](./alarm-runbook.md)
- [Monitoring Stack Documentation](./monitoring-stack.md)
