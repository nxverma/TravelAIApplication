# Log Analysis Procedures

## Overview

This document provides step-by-step procedures for common log analysis tasks in the Travel AI application. Use these procedures for troubleshooting, monitoring, and incident response.

## Table of Contents

1. [Investigating Production Errors](#investigating-production-errors)
2. [Performance Troubleshooting](#performance-troubleshooting)
3. [Security Incident Response](#security-incident-response)
4. [User Issue Investigation](#user-issue-investigation)
5. [API Debugging](#api-debugging)
6. [Database Performance Analysis](#database-performance-analysis)
7. [Cost Analysis](#cost-analysis)
8. [Booking Flow Debugging](#booking-flow-debugging)

---

## Investigating Production Errors

### Procedure: Identify and Diagnose Errors

**When to Use**: When alarms trigger or users report errors

**Steps**:

1. **Check Error Dashboard**
   - Navigate to CloudWatch → Dashboards → TravelAI-API-Lambda-{stage}
   - Review "Application Errors by Source" widget
   - Note which services have elevated error rates

2. **Run Error Analysis Query**
   ```
   Query: "Error Analysis - All Lambda Functions"
   Time Range: Last 1 hour (or when issue started)
   ```

3. **Identify Error Patterns**
   - Look for common error messages
   - Note affected log streams (functions)
   - Check timestamps for error clusters

4. **Get Detailed Error Context**
   ```
   fields @timestamp, @message, @requestId, @logStream
   | filter @message like /ERROR|Error|error/
   | filter @logStream like /function-name/
   | sort @timestamp desc
   | limit 50
   ```

5. **Trace Request Flow**
   - Extract correlation ID from error message
   - Use "Request Correlation Tracking" query
   - Replace placeholder with actual correlation ID
   - Review full request flow across services

6. **Check Related Metrics**
   - Review Lambda duration metrics
   - Check DynamoDB throttling
   - Verify external API status

7. **Document Findings**
   - Record error message
   - Note affected users/requests
   - Document root cause
   - Create incident ticket

**Example Investigation**:

```bash
# Step 1: Find recent errors
Query: Error Analysis - All Lambda Functions
Time: Last 1 hour
Result: 45 errors in booking-processor function

# Step 2: Get error details
fields @timestamp, @message, @requestId
| filter @logStream like /booking-processor/
| filter @message like /ERROR/
| sort @timestamp desc
| limit 10

# Step 3: Extract correlation ID
Result: correlationId: "abc-123-def-456"

# Step 4: Trace full request
fields @timestamp, @message, correlationId, service
| filter correlationId = "abc-123-def-456"
| sort @timestamp asc

# Step 5: Identify root cause
Result: External booking API timeout after 30 seconds
```

---

## Performance Troubleshooting

### Procedure: Diagnose Slow Requests

**When to Use**: When latency alarms trigger or users report slow performance

**Steps**:

1. **Run Performance Analysis Query**
   ```
   Query: "Performance Analysis - Slow Requests"
   Time Range: Last 1 hour
   ```

2. **Identify Slow Functions**
   - Note functions with duration >2000ms
   - Check if pattern is consistent or sporadic
   - Review affected endpoints

3. **Check for Cold Starts**
   ```
   Query: "Lambda Cold Starts"
   Time Range: Last 1 hour
   ```
   - High cold start count indicates provisioned concurrency needed
   - Review init duration vs execution duration

4. **Analyze Memory Usage**
   ```
   Query: "Memory Usage Analysis"
   Time Range: Last 1 hour
   ```
   - If memory usage near limit, increase allocation
   - If memory usage low, decrease to save costs

5. **Check Database Performance**
   ```
   fields @timestamp, tableName, operation, duration
   | filter @message like /dynamodb/
   | filter duration > 100
   | stats avg(duration) as avgDuration, max(duration) as maxDuration by tableName, operation
   | sort avgDuration desc
   ```

6. **Review External API Calls**
   ```
   fields @timestamp, apiName, endpoint, duration
   | filter @message like /external api/
   | stats avg(duration) as avgDuration, max(duration) as maxDuration by apiName
   | sort avgDuration desc
   ```

7. **Check Cache Performance**
   ```
   Query: "Cache Hit Rate Analysis"
   Time Range: Last 1 hour
   ```
   - Low hit rate indicates cache issues
   - Review cache TTL settings

8. **Implement Fixes**
   - Increase Lambda memory if needed
   - Add provisioned concurrency for cold starts
   - Optimize database queries
   - Implement caching where missing
   - Add timeouts for external APIs

---

## Security Incident Response

### Procedure: Investigate Security Events

**When to Use**: When security alarms trigger or suspicious activity detected

**Steps**:

1. **Run Security Events Query**
   ```
   Query: "Security Events"
   Time Range: Last 24 hours
   ```

2. **Check Authentication Failures**
   ```
   Query: "Authentication Failures"
   Time Range: Last 24 hours
   ```
   - Look for brute force patterns (many failures from same IP)
   - Check for credential stuffing (many failures across different users)

3. **Identify Suspicious IPs**
   ```
   fields @timestamp, ipAddress, userId, action, @message
   | filter @message like /unauthorized|forbidden|blocked/
   | stats count() as attempts by ipAddress
   | sort attempts desc
   | limit 20
   ```

4. **Review User Activity**
   ```
   fields @timestamp, userId, action, ipAddress, userAgent
   | filter userId = "suspicious-user-id"
   | sort @timestamp asc
   ```

5. **Check for Data Exfiltration**
   ```
   fields @timestamp, userId, endpoint, responseSize
   | filter responseSize > 1000000
   | stats count() as largeResponses, sum(responseSize) as totalData by userId
   | sort totalData desc
   ```

6. **Review API Rate Limiting**
   ```
   fields @timestamp, ipAddress, endpoint, @message
   | filter @message like /rate limit|throttle/
   | stats count() as throttleCount by ipAddress, endpoint
   | sort throttleCount desc
   ```

7. **Take Action**
   - Block suspicious IPs in WAF
   - Disable compromised user accounts
   - Force password reset if needed
   - Notify security team
   - Document incident

8. **Post-Incident Review**
   - Analyze attack pattern
   - Update security rules
   - Improve monitoring
   - Document lessons learned

---

## User Issue Investigation

### Procedure: Debug User-Reported Issues

**When to Use**: When user reports problem with their account or booking

**Steps**:

1. **Gather User Information**
   - User ID or email
   - Approximate time of issue
   - Description of problem

2. **Find User Activity**
   ```
   fields @timestamp, userId, action, @message, @logStream
   | filter userId = "user-123"
   | filter @timestamp >= "2024-01-15T10:00:00" and @timestamp <= "2024-01-15T11:00:00"
   | sort @timestamp asc
   ```

3. **Track User Journey**
   ```
   Query: "User Journey - Booking Funnel"
   Filter: userId = "user-123"
   Time Range: When issue occurred
   ```

4. **Check for Errors**
   ```
   fields @timestamp, @message, @requestId
   | filter userId = "user-123"
   | filter @message like /ERROR|Error|error/
   | sort @timestamp desc
   ```

5. **Review Specific Actions**
   - Login attempts
   - Search queries
   - Booking attempts
   - Payment processing

6. **Check Related Services**
   ```
   fields @timestamp, service, @message, correlationId
   | filter userId = "user-123"
   | sort @timestamp asc
   ```

7. **Identify Root Cause**
   - User error (incorrect input)
   - System error (bug or outage)
   - External service issue
   - Data inconsistency

8. **Resolve Issue**
   - Fix data if corrupted
   - Retry failed operation
   - Provide workaround to user
   - Create bug ticket if needed

---

## API Debugging

### Procedure: Debug API Endpoint Issues

**When to Use**: When specific API endpoint has errors or performance issues

**Steps**:

1. **Identify Problematic Endpoint**
   ```
   Query: "API Endpoint Usage Patterns"
   Time Range: Last 1 hour
   ```
   - Look for high error rates
   - Check average duration
   - Note request volume

2. **Get Endpoint Errors**
   ```
   fields @timestamp, method, path, statusCode, @message, @requestId
   | filter path = "/api/bookings"
   | filter statusCode >= 400
   | sort @timestamp desc
   | limit 50
   ```

3. **Analyze Error Distribution**
   ```
   fields @timestamp, statusCode
   | filter path = "/api/bookings"
   | stats count() as errorCount by statusCode
   | sort errorCount desc
   ```

4. **Check Request Patterns**
   ```
   fields @timestamp, method, path, requestBody
   | filter path = "/api/bookings"
   | filter statusCode >= 400
   | limit 20
   ```

5. **Review Lambda Function Logs**
   ```
   fields @timestamp, @message, @requestId
   | filter @message like /bookings/
   | filter @message like /ERROR/
   | sort @timestamp desc
   ```

6. **Check Input Validation**
   ```
   fields @timestamp, @message, validationError
   | filter @message like /validation failed/
   | stats count() as failures by validationError
   | sort failures desc
   ```

7. **Test Endpoint**
   - Use curl or Postman
   - Verify request format
   - Check authentication
   - Review response

8. **Fix Issues**
   - Update validation rules
   - Fix Lambda function code
   - Update API Gateway configuration
   - Deploy fix

---

## Database Performance Analysis

### Procedure: Analyze DynamoDB Performance

**When to Use**: When database throttling occurs or queries are slow

**Steps**:

1. **Check Throttling Events**
   ```
   Query: "DynamoDB Throttling Events"
   Time Range: Last 1 hour
   ```

2. **Review Table Metrics**
   - Navigate to CloudWatch → Dashboards → TravelAI-Database-{stage}
   - Check consumed capacity
   - Review throttle events
   - Check latency metrics

3. **Identify Hot Partitions**
   ```
   fields @timestamp, tableName, partitionKey, operation
   | filter @message like /dynamodb/
   | stats count() as operations by tableName, partitionKey
   | sort operations desc
   | limit 20
   ```

4. **Analyze Query Patterns**
   ```
   fields @timestamp, tableName, operation, itemCount, duration
   | filter @message like /dynamodb/
   | stats avg(duration) as avgDuration, avg(itemCount) as avgItems by tableName, operation
   | sort avgDuration desc
   ```

5. **Check for Scan Operations**
   ```
   fields @timestamp, tableName, operation, itemCount
   | filter operation = "Scan"
   | stats count() as scanCount, avg(itemCount) as avgItems by tableName
   | sort scanCount desc
   ```

6. **Review GSI Usage**
   ```
   fields @timestamp, tableName, indexName, operation
   | filter ispresent(indexName)
   | stats count() as operations by tableName, indexName
   | sort operations desc
   ```

7. **Optimize**
   - Add GSI for common queries
   - Implement caching
   - Use batch operations
   - Optimize partition key design
   - Enable auto-scaling if needed

---

## Cost Analysis

### Procedure: Analyze and Optimize Costs

**When to Use**: Monthly cost review or when costs spike

**Steps**:

1. **Review Bedrock Usage**
   ```
   Query: "Cost Analysis - Bedrock Usage"
   Time Range: Last 30 days
   ```
   - Calculate token costs
   - Identify high-usage models
   - Check for inefficient prompts

2. **Analyze Lambda Costs**
   ```
   fields @timestamp, @logStream, @duration, @memorySize, @maxMemoryUsed
   | filter @type = "REPORT"
   | stats count() as invocations, 
           avg(@duration) as avgDuration,
           avg(@maxMemoryUsed) as avgMemory,
           avg(@memorySize) as allocatedMemory
           by @logStream
   | fields @logStream, invocations, avgDuration, avgMemory, allocatedMemory,
           (invocations * avgDuration / 1000 * allocatedMemory / 1024) as gbSeconds
   | sort gbSeconds desc
   ```

3. **Check DynamoDB Costs**
   - Review consumed capacity metrics
   - Check for unnecessary scans
   - Analyze read/write patterns

4. **Review Log Costs**
   ```
   # Check log volume
   fields @timestamp
   | stats count() as logCount by bin(1d)
   | sort @timestamp desc
   ```

5. **Identify Optimization Opportunities**
   - Over-provisioned Lambda memory
   - Inefficient queries
   - Excessive logging
   - Unused resources

6. **Implement Optimizations**
   - Right-size Lambda functions
   - Implement caching
   - Reduce log verbosity
   - Optimize database queries

---

## Booking Flow Debugging

### Procedure: Debug Booking Issues

**When to Use**: When bookings fail or have issues

**Steps**:

1. **Run Booking Flow Analysis**
   ```
   Query: "Booking Flow Analysis"
   Time Range: Last 1 hour
   ```
   - Check success vs failure rate
   - Identify trends

2. **Find Failed Bookings**
   ```
   fields @timestamp, bookingId, userId, status, errorMessage
   | filter @message like /booking/
   | filter status = "failed"
   | sort @timestamp desc
   | limit 50
   ```

3. **Analyze Failure Reasons**
   ```
   fields @timestamp, errorMessage
   | filter @message like /booking/
   | filter status = "failed"
   | stats count() as failures by errorMessage
   | sort failures desc
   ```

4. **Check External API Issues**
   ```
   Query: "External API Failures"
   Filter: apiName like /booking/
   Time Range: Last 1 hour
   ```

5. **Review Payment Processing**
   ```
   fields @timestamp, bookingId, paymentStatus, paymentProvider
   | filter @message like /payment/
   | filter paymentStatus != "success"
   | sort @timestamp desc
   ```

6. **Check Notification Delivery**
   ```
   Query: "Notification Delivery Status"
   Filter: notificationType = "booking_confirmation"
   Time Range: Last 1 hour
   ```

7. **Trace Specific Booking**
   ```
   fields @timestamp, @message, service, @logStream
   | filter bookingId = "booking-123"
   | sort @timestamp asc
   ```

8. **Resolve Issues**
   - Retry failed bookings
   - Contact external API provider
   - Fix payment integration
   - Resend notifications
   - Update user

---

## Best Practices

### General Guidelines

1. **Start Broad, Then Narrow**
   - Begin with overview queries
   - Drill down into specific issues
   - Use correlation IDs to trace requests

2. **Use Time Ranges Effectively**
   - Start with recent time range
   - Expand if needed
   - Consider timezone differences

3. **Save Custom Queries**
   - Save frequently used queries
   - Share with team
   - Document query purpose

4. **Document Findings**
   - Record investigation steps
   - Note root causes
   - Share learnings with team

5. **Automate Common Tasks**
   - Create CloudWatch alarms
   - Set up automated reports
   - Use Lambda for complex analysis

### Query Optimization

1. **Filter Early**
   - Apply filters before aggregations
   - Use specific log groups
   - Limit time ranges

2. **Use Appropriate Functions**
   - `stats` for aggregations
   - `parse` for extracting fields
   - `filter` for conditions

3. **Limit Results**
   - Use `limit` clause
   - Focus on relevant data
   - Export large result sets

### Security

1. **Protect Sensitive Data**
   - Don't log passwords or tokens
   - Mask PII in logs
   - Use encryption for exports

2. **Control Access**
   - Use IAM policies
   - Enable MFA
   - Audit log access

3. **Compliance**
   - Follow retention policies
   - Document access
   - Regular audits

---

## Quick Reference

### Common Filters

```
# Errors only
| filter @message like /ERROR|Error|error/

# Specific user
| filter userId = "user-123"

# Time range
| filter @timestamp >= "2024-01-15T10:00:00" and @timestamp <= "2024-01-15T11:00:00"

# Specific function
| filter @logStream like /function-name/

# Status codes
| filter statusCode >= 400

# Slow requests
| filter duration > 2000
```

### Common Aggregations

```
# Count by field
| stats count() by field

# Average
| stats avg(duration) as avgDuration by service

# Sum
| stats sum(bytes) as totalBytes by user

# Multiple stats
| stats count() as total, avg(duration) as avgDuration, max(duration) as maxDuration by endpoint
```

### Useful Patterns

```
# Error rate calculation
| stats count() as total, sum(@message like /ERROR/) as errors
| fields total, errors, (errors / total * 100) as errorRate

# Percentiles
| stats pct(@duration, 50) as p50, pct(@duration, 95) as p95, pct(@duration, 99) as p99

# Time series
| stats count() by bin(5m)
```

---

## Support and Resources

### Internal Resources
- CloudWatch Dashboards: [Link to dashboards]
- Runbook: `infrastructure/docs/alarm-runbook.md`
- Architecture: `aws-architecture.md`

### AWS Documentation
- [CloudWatch Logs Insights Query Syntax](https://docs.aws.amazon.com/AmazonCloudWatch/latest/logs/CWL_QuerySyntax.html)
- [CloudWatch Logs Best Practices](https://docs.aws.amazon.com/AmazonCloudWatch/latest/logs/WhatIsCloudWatchLogs.html)

### Team Contacts
- DevOps Team: devops@travelai.com
- On-Call Engineer: Use PagerDuty
- Security Team: security@travelai.com
