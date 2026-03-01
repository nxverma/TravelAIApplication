# SNS Alerts Testing Guide

## Overview

This guide provides step-by-step procedures for testing the SNS alert configuration, including email subscriptions, Slack integration, and PagerDuty integration.

## Prerequisites

- AWS CLI configured with appropriate credentials
- Access to AWS Console
- Email access for subscription confirmation
- Slack workspace access (for Slack testing)
- PagerDuty account access (for PagerDuty testing)

## Test Environment Setup

### 1. Deploy Monitoring Stack

```bash
cd infrastructure
npm run build
cdk deploy TravelAIStack/MonitoringStack --context environment=dev
```

### 2. Verify Stack Outputs

```bash
aws cloudformation describe-stacks \
  --stack-name TravelAIStack-MonitoringStack \
  --query 'Stacks[0].Outputs' \
  --output table
```

Expected outputs:
- `CriticalAlertTopicArn`
- `WarningAlertTopicArn`
- `InfoAlertTopicArn`
- `AlarmTopicArn` (legacy, points to Critical)

## Email Subscription Testing

### Test 1: Verify Subscriptions Created

```bash
# Get topic ARNs from stack outputs
CRITICAL_TOPIC=$(aws cloudformation describe-stacks \
  --stack-name TravelAIStack-MonitoringStack \
  --query 'Stacks[0].Outputs[?OutputKey==`CriticalAlertTopicArn`].OutputValue' \
  --output text)

WARNING_TOPIC=$(aws cloudformation describe-stacks \
  --stack-name TravelAIStack-MonitoringStack \
  --query 'Stacks[0].Outputs[?OutputKey==`WarningAlertTopicArn`].OutputValue' \
  --output text)

INFO_TOPIC=$(aws cloudformation describe-stacks \
  --stack-name TravelAIStack-MonitoringStack \
  --query 'Stacks[0].Outputs[?OutputKey==`InfoAlertTopicArn`].OutputValue' \
  --output text)

# List subscriptions for each topic
echo "Critical Topic Subscriptions:"
aws sns list-subscriptions-by-topic --topic-arn $CRITICAL_TOPIC

echo "Warning Topic Subscriptions:"
aws sns list-subscriptions-by-topic --topic-arn $WARNING_TOPIC

echo "Info Topic Subscriptions:"
aws sns list-subscriptions-by-topic --topic-arn $INFO_TOPIC
```

**Expected Result**: Each topic should have one email subscription with status "Confirmed" or "PendingConfirmation"

### Test 2: Confirm Email Subscriptions

1. Check email inbox for confirmation messages (3 emails, one per topic)
2. Click "Confirm subscription" link in each email
3. Verify confirmation page appears
4. Re-run Test 1 to verify status changed to "Confirmed"

### Test 3: Send Test Notification to Critical Topic

```bash
aws sns publish \
  --topic-arn $CRITICAL_TOPIC \
  --subject "TEST: Critical Alert" \
  --message "This is a test critical alert from Travel AI monitoring system. If you receive this, email notifications are working correctly."
```

**Expected Result**: Email received within 1-2 minutes with subject "TEST: Critical Alert"

### Test 4: Send Test Notification to Warning Topic

```bash
aws sns publish \
  --topic-arn $WARNING_TOPIC \
  --subject "TEST: Warning Alert" \
  --message "This is a test warning alert from Travel AI monitoring system."
```

**Expected Result**: Email received within 1-2 minutes with subject "TEST: Warning Alert"

### Test 5: Send Test Notification to Info Topic

```bash
aws sns publish \
  --topic-arn $INFO_TOPIC \
  --subject "TEST: Info Alert" \
  --message "This is a test info alert from Travel AI monitoring system."
```

**Expected Result**: Email received within 1-2 minutes with subject "TEST: Info Alert"

## Slack Integration Testing

### Prerequisites

- Slack workspace ID
- Slack channel ID
- AWS Chatbot configured

### Test 1: Verify Chatbot Configuration

```bash
aws chatbot describe-slack-channel-configurations \
  --query 'SlackChannelConfigurations[?contains(SlackChannelConfigurationName, `travel-ai`)]' \
  --output json
```

**Expected Result**: Configuration exists with correct workspace and channel IDs

### Test 2: Verify SNS Topic Subscriptions

```bash
aws chatbot describe-slack-channel-configurations \
  --query 'SlackChannelConfigurations[?contains(SlackChannelConfigurationName, `travel-ai`)].SnsTopicArns' \
  --output json
```

**Expected Result**: Both Critical and Warning topic ARNs listed

### Test 3: Send Test Message to Critical Topic

```bash
aws sns publish \
  --topic-arn $CRITICAL_TOPIC \
  --subject "TEST: Critical Slack Alert" \
  --message "This is a test critical alert to verify Slack integration."
```

**Expected Result**: 
- Message appears in Slack channel within 30 seconds
- Message includes subject and body
- Message formatted with AWS Chatbot styling

### Test 4: Send Test Message to Warning Topic

```bash
aws sns publish \
  --topic-arn $WARNING_TOPIC \
  --subject "TEST: Warning Slack Alert" \
  --message "This is a test warning alert to verify Slack integration."
```

**Expected Result**: Message appears in Slack channel

### Test 5: Verify Info Topic NOT in Slack

```bash
aws sns publish \
  --topic-arn $INFO_TOPIC \
  --subject "TEST: Info Alert (Should NOT appear in Slack)" \
  --message "This message should NOT appear in Slack."
```

**Expected Result**: 
- Email received
- NO message in Slack channel (Info alerts are email-only)

### Test 6: Trigger Actual CloudWatch Alarm

```bash
# Get an alarm name
ALARM_NAME=$(aws cloudwatch describe-alarms \
  --query 'MetricAlarms[?contains(AlarmName, `travel-ai-api-5xx`)].AlarmName' \
  --output text | head -1)

# Set alarm to ALARM state
aws cloudwatch set-alarm-state \
  --alarm-name $ALARM_NAME \
  --state-value ALARM \
  --state-reason "Testing Slack integration with real alarm"

# Wait 30 seconds
sleep 30

# Reset to OK
aws cloudwatch set-alarm-state \
  --alarm-name $ALARM_NAME \
  --state-value OK \
  --state-reason "Test complete"
```

**Expected Result**:
- Slack message with alarm details
- Includes alarm name, description, state
- Includes link to CloudWatch console
- Second message when alarm returns to OK

### Test 7: Check Chatbot Logs

```bash
# Find log group
LOG_GROUP=$(aws logs describe-log-groups \
  --query 'logGroups[?contains(logGroupName, `chatbot`)].logGroupName' \
  --output text)

# Tail logs
aws logs tail $LOG_GROUP --follow
```

**Expected Result**: Log entries showing message delivery to Slack

## PagerDuty Integration Testing

### Prerequisites

- PagerDuty integration URL configured
- PagerDuty service created

### Test 1: Verify HTTPS Subscription

```bash
aws sns list-subscriptions-by-topic \
  --topic-arn $CRITICAL_TOPIC \
  --query 'Subscriptions[?Protocol==`https`]' \
  --output json
```

**Expected Result**: One HTTPS subscription with PagerDuty endpoint URL

### Test 2: Verify Subscription Confirmed

```bash
aws sns get-subscription-attributes \
  --subscription-arn $(aws sns list-subscriptions-by-topic \
    --topic-arn $CRITICAL_TOPIC \
    --query 'Subscriptions[?Protocol==`https`].SubscriptionArn' \
    --output text)
```

**Expected Result**: `PendingConfirmation` should be `false`

### Test 3: Send Test Notification

```bash
aws sns publish \
  --topic-arn $CRITICAL_TOPIC \
  --subject "TEST: PagerDuty Critical Alert" \
  --message '{
    "AlarmName": "test-alarm",
    "AlarmDescription": "Test alarm for PagerDuty integration",
    "NewStateValue": "ALARM",
    "NewStateReason": "Testing PagerDuty integration",
    "StateChangeTime": "'$(date -u +%Y-%m-%dT%H:%M:%S.000Z)'"
  }'
```

**Expected Result**:
- Incident created in PagerDuty within 1 minute
- On-call engineer notified
- Incident details include alarm information

### Test 4: Verify Incident in PagerDuty

1. Log in to PagerDuty
2. Go to Incidents
3. Find incident with title containing "test-alarm"
4. Verify incident details:
   - Status: Triggered
   - Urgency: High
   - Service: Travel AI
   - Description includes alarm details

### Test 5: Test Auto-Resolution

```bash
# Send ALARM notification
aws sns publish \
  --topic-arn $CRITICAL_TOPIC \
  --subject "TEST: Auto-Resolution Test" \
  --message '{
    "AlarmName": "test-auto-resolve",
    "NewStateValue": "ALARM",
    "NewStateReason": "Testing auto-resolution"
  }'

# Wait 30 seconds
sleep 30

# Send OK notification
aws sns publish \
  --topic-arn $CRITICAL_TOPIC \
  --subject "TEST: Auto-Resolution Test" \
  --message '{
    "AlarmName": "test-auto-resolve",
    "NewStateValue": "OK",
    "NewStateReason": "Test complete - alarm resolved"
  }'
```

**Expected Result**:
- First message creates incident
- Second message auto-resolves incident
- Incident status changes to "Resolved"

### Test 6: Trigger Real CloudWatch Alarm

```bash
# Get a critical alarm
CRITICAL_ALARM=$(aws cloudwatch describe-alarms \
  --query 'MetricAlarms[?contains(AlarmName, `travel-ai-lambda-errors`)].AlarmName' \
  --output text | head -1)

# Trigger alarm
aws cloudwatch set-alarm-state \
  --alarm-name $CRITICAL_ALARM \
  --state-value ALARM \
  --state-reason "Testing PagerDuty integration with real alarm"

# Wait for incident creation (check PagerDuty)
echo "Check PagerDuty for incident..."
sleep 60

# Resolve alarm
aws cloudwatch set-alarm-state \
  --alarm-name $CRITICAL_ALARM \
  --state-value OK \
  --state-reason "Test complete"
```

**Expected Result**:
- Incident created with real alarm details
- Incident includes CloudWatch console link
- Incident auto-resolves when alarm returns to OK

### Test 7: Verify Warning Alarms NOT in PagerDuty

```bash
# Get a warning alarm
WARNING_ALARM=$(aws cloudwatch describe-alarms \
  --query 'MetricAlarms[?contains(AlarmName, `travel-ai-api-4xx`)].AlarmName' \
  --output text | head -1)

# Trigger alarm
aws cloudwatch set-alarm-state \
  --alarm-name $WARNING_ALARM \
  --state-value ALARM \
  --state-reason "Testing that warning alarms do NOT go to PagerDuty"

# Wait 60 seconds
sleep 60

# Reset alarm
aws cloudwatch set-alarm-state \
  --alarm-name $WARNING_ALARM \
  --state-value OK \
  --state-reason "Test complete"
```

**Expected Result**:
- NO incident created in PagerDuty
- Slack notification received
- Email notification received

## Alert Routing Verification

### Test Matrix

Run this comprehensive test to verify all routing rules:

```bash
#!/bin/bash

# Test Critical Alarm (should go to PagerDuty + Slack + Email)
echo "Testing Critical Alarm..."
aws cloudwatch set-alarm-state \
  --alarm-name travel-ai-api-5xx-errors-dev \
  --state-value ALARM \
  --state-reason "Routing test: Critical"

echo "Verify: PagerDuty incident + Slack message + Email"
read -p "Press enter when verified..."

aws cloudwatch set-alarm-state \
  --alarm-name travel-ai-api-5xx-errors-dev \
  --state-value OK \
  --state-reason "Test complete"

# Test Warning Alarm (should go to Slack + Email, NOT PagerDuty)
echo "Testing Warning Alarm..."
aws cloudwatch set-alarm-state \
  --alarm-name travel-ai-api-4xx-errors-dev \
  --state-value ALARM \
  --state-reason "Routing test: Warning"

echo "Verify: Slack message + Email (NO PagerDuty)"
read -p "Press enter when verified..."

aws cloudwatch set-alarm-state \
  --alarm-name travel-ai-api-4xx-errors-dev \
  --state-value OK \
  --state-reason "Test complete"

# Test Info Alarm (should go to Email only)
echo "Testing Info Alarm..."
aws sns publish \
  --topic-arn $INFO_TOPIC \
  --subject "Routing Test: Info Alert" \
  --message "This should only appear in email"

echo "Verify: Email only (NO Slack, NO PagerDuty)"
read -p "Press enter when verified..."

echo "All routing tests complete!"
```

## Performance Testing

### Test 1: Alert Delivery Latency

```bash
#!/bin/bash

echo "Testing alert delivery latency..."

# Record start time
START_TIME=$(date +%s)

# Trigger alarm
aws cloudwatch set-alarm-state \
  --alarm-name travel-ai-api-5xx-errors-dev \
  --state-value ALARM \
  --state-reason "Latency test"

echo "Alarm triggered at: $(date)"
echo "Check email, Slack, and PagerDuty for arrival time"
echo "Calculate latency: arrival_time - $START_TIME seconds"

read -p "Press enter to reset alarm..."

aws cloudwatch set-alarm-state \
  --alarm-name travel-ai-api-5xx-errors-dev \
  --state-value OK \
  --state-reason "Test complete"
```

**Expected Latency**:
- Email: < 2 minutes
- Slack: < 30 seconds
- PagerDuty: < 1 minute

### Test 2: High Volume Alert Handling

```bash
#!/bin/bash

echo "Testing high volume alert handling..."

# Trigger multiple alarms simultaneously
for alarm in $(aws cloudwatch describe-alarms \
  --query 'MetricAlarms[?contains(AlarmName, `travel-ai`)].AlarmName' \
  --output text | head -5); do
  
  echo "Triggering $alarm..."
  aws cloudwatch set-alarm-state \
    --alarm-name $alarm \
    --state-value ALARM \
    --state-reason "High volume test" &
done

wait

echo "All alarms triggered. Check notification channels..."
read -p "Press enter to reset all alarms..."

# Reset all alarms
for alarm in $(aws cloudwatch describe-alarms \
  --query 'MetricAlarms[?contains(AlarmName, `travel-ai`)].AlarmName' \
  --output text | head -5); do
  
  aws cloudwatch set-alarm-state \
    --alarm-name $alarm \
    --state-value OK \
    --state-reason "Test complete" &
done

wait
echo "All alarms reset."
```

**Expected Result**: All notifications delivered without loss or significant delay

## Troubleshooting Tests

### Test 1: Email Delivery Failure

```bash
# Check SNS delivery logs (if enabled)
aws sns get-topic-attributes \
  --topic-arn $CRITICAL_TOPIC \
  --query 'Attributes.{DeliveryPolicy:DeliveryPolicy,EffectiveDeliveryPolicy:EffectiveDeliveryPolicy}'

# Check subscription filter policy
aws sns get-subscription-attributes \
  --subscription-arn $(aws sns list-subscriptions-by-topic \
    --topic-arn $CRITICAL_TOPIC \
    --query 'Subscriptions[?Protocol==`email`].SubscriptionArn' \
    --output text)
```

### Test 2: Slack Delivery Failure

```bash
# Check Chatbot logs
aws logs tail /aws/chatbot/travel-ai-alerts-dev --follow --since 10m

# Check IAM role permissions
aws iam get-role-policy \
  --role-name $(aws chatbot describe-slack-channel-configurations \
    --query 'SlackChannelConfigurations[0].IamRoleArn' \
    --output text | cut -d'/' -f2) \
  --policy-name ChatbotPolicy
```

### Test 3: PagerDuty Delivery Failure

```bash
# Enable SNS delivery status logging
aws sns set-topic-attributes \
  --topic-arn $CRITICAL_TOPIC \
  --attribute-name HTTPSuccessFeedbackRoleArn \
  --attribute-value arn:aws:iam::ACCOUNT_ID:role/SNSSuccessFeedback

aws sns set-topic-attributes \
  --topic-arn $CRITICAL_TOPIC \
  --attribute-name HTTPFailureFeedbackRoleArn \
  --attribute-value arn:aws:iam::ACCOUNT_ID:role/SNSFailureFeedback

# Trigger test and check logs
aws sns publish --topic-arn $CRITICAL_TOPIC --message "Test"

# Check delivery logs
aws logs tail /aws/sns/us-east-1/ACCOUNT_ID/travel-ai-critical-alerts-dev/Failure --follow
```

## Test Checklist

Use this checklist to verify complete functionality:

### Email Notifications
- [ ] Critical topic subscription confirmed
- [ ] Warning topic subscription confirmed
- [ ] Info topic subscription confirmed
- [ ] Test message received for each topic
- [ ] Email formatting correct
- [ ] Delivery latency < 2 minutes

### Slack Integration
- [ ] Chatbot configuration exists
- [ ] Critical alerts appear in Slack
- [ ] Warning alerts appear in Slack
- [ ] Info alerts do NOT appear in Slack
- [ ] Message formatting correct
- [ ] CloudWatch links work
- [ ] Delivery latency < 30 seconds

### PagerDuty Integration
- [ ] HTTPS subscription confirmed
- [ ] Critical alerts create incidents
- [ ] Warning alerts do NOT create incidents
- [ ] Incident details correct
- [ ] Auto-resolution works
- [ ] On-call engineer notified
- [ ] Delivery latency < 1 minute

### Alert Routing
- [ ] Critical → PagerDuty + Slack + Email
- [ ] Warning → Slack + Email (no PagerDuty)
- [ ] Info → Email only

### Performance
- [ ] All notifications delivered
- [ ] No message loss under load
- [ ] Latency within SLA

## Cleanup

After testing, clean up test incidents and alarms:

```bash
# Reset any alarms still in ALARM state
for alarm in $(aws cloudwatch describe-alarms \
  --state-value ALARM \
  --query 'MetricAlarms[?contains(AlarmName, `travel-ai`)].AlarmName' \
  --output text); do
  
  aws cloudwatch set-alarm-state \
    --alarm-name $alarm \
    --state-value OK \
    --state-reason "Cleanup after testing"
done

# Resolve any open PagerDuty incidents
echo "Manually resolve any test incidents in PagerDuty"

# Clear Slack test messages (optional)
echo "Optionally clear test messages from Slack channel"
```

## Automated Testing Script

Save this as `test-sns-alerts.sh`:

```bash
#!/bin/bash
set -e

# Configuration
STACK_NAME="TravelAIStack-MonitoringStack"
ENVIRONMENT="dev"

# Get topic ARNs
echo "Getting topic ARNs..."
CRITICAL_TOPIC=$(aws cloudformation describe-stacks \
  --stack-name $STACK_NAME \
  --query 'Stacks[0].Outputs[?OutputKey==`CriticalAlertTopicArn`].OutputValue' \
  --output text)

WARNING_TOPIC=$(aws cloudformation describe-stacks \
  --stack-name $STACK_NAME \
  --query 'Stacks[0].Outputs[?OutputKey==`WarningAlertTopicArn`].OutputValue' \
  --output text)

INFO_TOPIC=$(aws cloudformation describe-stacks \
  --stack-name $STACK_NAME \
  --query 'Stacks[0].Outputs[?OutputKey==`InfoAlertTopicArn`].OutputValue' \
  --output text)

echo "Critical Topic: $CRITICAL_TOPIC"
echo "Warning Topic: $WARNING_TOPIC"
echo "Info Topic: $INFO_TOPIC"

# Test email subscriptions
echo -e "\n=== Testing Email Subscriptions ==="
aws sns publish --topic-arn $CRITICAL_TOPIC --subject "TEST: Critical" --message "Test critical alert"
aws sns publish --topic-arn $WARNING_TOPIC --subject "TEST: Warning" --message "Test warning alert"
aws sns publish --topic-arn $INFO_TOPIC --subject "TEST: Info" --message "Test info alert"
echo "Check email for 3 test messages"

# Test Slack integration
echo -e "\n=== Testing Slack Integration ==="
aws sns publish --topic-arn $CRITICAL_TOPIC --subject "TEST: Slack Critical" --message "Test Slack critical"
aws sns publish --topic-arn $WARNING_TOPIC --subject "TEST: Slack Warning" --message "Test Slack warning"
echo "Check Slack for 2 messages (critical and warning)"

# Test PagerDuty integration
echo -e "\n=== Testing PagerDuty Integration ==="
aws sns publish --topic-arn $CRITICAL_TOPIC --subject "TEST: PagerDuty" --message "Test PagerDuty incident"
echo "Check PagerDuty for incident"

echo -e "\n=== All tests complete ==="
echo "Verify:"
echo "1. Email: 3 messages received"
echo "2. Slack: 2 messages received (critical and warning)"
echo "3. PagerDuty: 1 incident created (critical only)"
```

Make executable and run:
```bash
chmod +x test-sns-alerts.sh
./test-sns-alerts.sh
```

## Related Documentation

- [SNS Alert Configuration](./sns-alert-configuration.md)
- [Alert Escalation Procedures](./alert-escalation-procedures.md)
- [Setup Guide](./TASK-18.5-SNS-ALERTS-SETUP.md)
