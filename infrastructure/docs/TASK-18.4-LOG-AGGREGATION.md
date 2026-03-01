# Task 18.4: Log Aggregation and Analysis - Implementation Summary

## Overview

This task implements comprehensive log aggregation and analysis capabilities for the Travel AI application, including:
- Environment-specific log retention policies
- Automated log export to S3 for long-term storage
- CloudWatch Logs Insights saved queries for common analysis patterns
- Cost-optimized storage with lifecycle policies

## Implementation Details

### 1. Log Retention Policies

Updated environment configurations with appropriate retention periods:

**Production** (`infrastructure/config/production.json`):
- Log retention: **90 days** in CloudWatch Logs
- S3 export retention: **7 years** (2555 days)
- Lifecycle: 30 days → IA, 90 days → Glacier

**Staging** (`infrastructure/config/staging.json`):
- Log retention: **30 days** in CloudWatch Logs
- S3 export retention: **1 year** (365 days)
- Lifecycle: 30 days → IA, 90 days → Glacier

**Development** (`infrastructure/config/dev.json`):
- Log retention: **7 days** in CloudWatch Logs
- S3 export retention: **1 year** (365 days)
- Lifecycle: 30 days → IA

### 2. S3 Log Export Configuration

**S3 Bucket** (`infrastructure/lib/monitoring-stack.ts`):
- Bucket name: `travel-ai-logs-{stage}-{account-id}`
- Encryption: S3-managed (SSE-S3)
- Versioning: Enabled for production
- Block public access: All access blocked
- Lifecycle rules:
  - Transition to Infrequent Access after 30 days
  - Transition to Glacier after 90 days
  - Automatic deletion based on environment

**Automated Export**:
- Lambda function runs daily at 2 AM UTC
- Exports previous day's logs from all log groups
- Organized by log group name in S3
- Error handling and logging for failed exports

### 3. CloudWatch Logs Insights Saved Queries

Created 20 pre-configured queries for common analysis patterns:

#### Error Analysis
1. **Error Analysis - All Lambda Functions**: Find all errors with context
2. **Top Error Messages**: Identify most common errors for prioritization

#### Performance Analysis
3. **Performance Analysis - Slow Requests**: Identify requests >2 seconds
4. **Lambda Cold Starts**: Track cold start frequency and impact
5. **Memory Usage Analysis**: Analyze Lambda memory patterns

#### User Activity
6. **User Activity Tracking**: Track authentication and user actions
7. **User Journey - Booking Funnel**: Track users through booking flow

#### API Monitoring
8. **API Endpoint Usage Patterns**: Analyze endpoint usage and response times
9. **Authentication Failures**: Track failed login attempts
10. **Security Events**: Monitor security-related events

#### Business Metrics
11. **Booking Flow Analysis**: Analyze booking success/failure rates
12. **Search Query Analysis**: Track search patterns and performance
13. **Notification Delivery Status**: Monitor notification success rates

#### Infrastructure
14. **DynamoDB Throttling Events**: Identify database throttling
15. **External API Failures**: Track third-party API issues
16. **Error Rate by Service**: Calculate error rates across services

#### Cost Optimization
17. **Cost Analysis - Bedrock Usage**: Track AI API usage for cost monitoring
18. **Cache Hit Rate Analysis**: Analyze cache performance

#### AI/ML Performance
19. **Recommendation Engine Performance**: Analyze AI recommendation generation

#### Debugging
20. **Request Correlation Tracking**: Track requests across services using correlation ID

### 4. Deployment Script

**Script**: `infrastructure/scripts/deploy-log-queries.sh`

Features:
- Deploys all saved queries to CloudWatch Logs Insights
- Updates existing queries if they already exist
- Replaces `{stage}` placeholder with actual environment
- Validates AWS credentials and configuration
- Provides detailed output and error handling

Usage:
```bash
# Deploy to dev environment
./infrastructure/scripts/deploy-log-queries.sh dev

# Deploy to staging
./infrastructure/scripts/deploy-log-queries.sh staging

# Deploy to production
./infrastructure/scripts/deploy-log-queries.sh production
```

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                    CloudWatch Log Groups                     │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐      │
│  │ API Logs     │  │ Lambda Logs  │  │ Auth Logs    │      │
│  │ (7-90 days)  │  │ (7-90 days)  │  │ (7-90 days)  │      │
│  └──────┬───────┘  └──────┬───────┘  └──────┬───────┘      │
│         │                  │                  │              │
└─────────┼──────────────────┼──────────────────┼──────────────┘
          │                  │                  │
          │                  │                  │
          ▼                  ▼                  ▼
┌─────────────────────────────────────────────────────────────┐
│              CloudWatch Logs Insights                        │
│  ┌────────────────────────────────────────────────────┐     │
│  │  20 Saved Queries for Common Analysis Patterns     │     │
│  │  - Error Analysis                                   │     │
│  │  - Performance Monitoring                           │     │
│  │  - User Activity Tracking                           │     │
│  │  - Business Metrics                                 │     │
│  └────────────────────────────────────────────────────┘     │
└─────────────────────────────────────────────────────────────┘
          │
          │ Daily Export (2 AM UTC)
          ▼
┌─────────────────────────────────────────────────────────────┐
│              Lambda Export Function                          │
│  - Triggered by EventBridge Rule                            │
│  - Exports previous day's logs                              │
│  - Handles all log groups                                   │
└─────────────────────────────────────────────────────────────┘
          │
          ▼
┌─────────────────────────────────────────────────────────────┐
│              S3 Log Export Bucket                            │
│  ┌────────────────────────────────────────────────────┐     │
│  │  Standard Storage (0-30 days)                      │     │
│  │         ↓                                           │     │
│  │  Infrequent Access (30-90 days)                    │     │
│  │         ↓                                           │     │
│  │  Glacier (90+ days)                                │     │
│  │         ↓                                           │     │
│  │  Automatic Deletion (1-7 years)                    │     │
│  └────────────────────────────────────────────────────┘     │
└─────────────────────────────────────────────────────────────┘
```

## Cost Analysis

### CloudWatch Logs Costs

**Ingestion** (per GB):
- First 5 GB/month: $0.50/GB
- Next 5 TB/month: $0.50/GB
- Over 5 TB/month: $0.50/GB

**Storage** (per GB/month):
- $0.03/GB

**Logs Insights Queries**:
- $0.005 per GB scanned

**Estimated Monthly Costs** (assuming 10 GB/day log volume):

| Environment | Ingestion | Storage | Queries | Total/Month |
|-------------|-----------|---------|---------|-------------|
| Development | $150      | $6.30   | $15     | ~$171       |
| Staging     | $150      | $27     | $30     | ~$207       |
| Production  | $150      | $81     | $50     | ~$281       |

### S3 Storage Costs

**Storage Classes** (per GB/month):
- Standard: $0.023/GB
- Infrequent Access: $0.0125/GB
- Glacier: $0.004/GB

**Estimated Monthly Costs** (300 GB total):
- 0-30 days (100 GB Standard): $2.30
- 30-90 days (100 GB IA): $1.25
- 90+ days (100 GB Glacier): $0.40
- **Total S3 Storage**: ~$4/month

### Total Estimated Costs

| Environment | CloudWatch | S3 | Total/Month |
|-------------|------------|-----|-------------|
| Development | $171       | $4  | ~$175       |
| Staging     | $207       | $4  | ~$211       |
| Production  | $281       | $4  | ~$285       |

### Cost Optimization Recommendations

1. **Adjust Retention Periods**: Review and reduce if logs aren't needed
2. **Filter Log Ingestion**: Only log necessary information
3. **Use Metric Filters**: Extract metrics instead of querying logs
4. **Optimize Query Frequency**: Cache query results when possible
5. **Archive to Glacier Earlier**: Move to Glacier after 60 days instead of 90
6. **Use Sampling**: For high-volume logs, consider sampling

## Usage Guide

### Accessing Saved Queries

1. Open AWS Console → CloudWatch → Logs → Insights
2. Select log groups to query
3. Click "Queries" dropdown
4. Select a saved query
5. Adjust time range
6. Click "Run query"

### Common Query Patterns

#### Find Errors for Specific User
```
fields @timestamp, @message, userId, @logStream
| filter userId = "user-123"
| filter @message like /ERROR|Error|error/
| sort @timestamp desc
```

#### Track Request Through System
```
fields @timestamp, @message, correlationId, service
| filter correlationId = "abc-123-def"
| sort @timestamp asc
```

#### Calculate API Success Rate
```
fields @timestamp, statusCode
| stats count() as total,
        sum(statusCode < 400) as success,
        sum(statusCode >= 400) as errors
        by bin(5m)
| fields @timestamp, total, success, errors, (success / total * 100) as successRate
```

### Exporting Query Results

1. Run query in Logs Insights
2. Click "Export results"
3. Choose format (CSV or JSON)
4. Download file

### Setting Up Alerts from Queries

1. Run query in Logs Insights
2. Click "Create alarm"
3. Configure threshold
4. Select SNS topic
5. Create alarm

## Accessing Exported Logs in S3

### Using AWS CLI

```bash
# List exported logs
aws s3 ls s3://travel-ai-logs-prod-{account-id}/ --recursive

# Download specific log export
aws s3 cp s3://travel-ai-logs-prod-{account-id}/aws-travel-ai-lambda-prod/2024-01-15/ ./logs/ --recursive

# Search within exported logs
aws s3 cp s3://travel-ai-logs-prod-{account-id}/aws-travel-ai-lambda-prod/2024-01-15/file.gz - | gunzip | grep "ERROR"
```

### Using AWS Console

1. Open S3 Console
2. Navigate to `travel-ai-logs-{stage}-{account-id}` bucket
3. Browse by log group and date
4. Download files (they are gzipped)
5. Extract and analyze locally

## Troubleshooting

### Query Returns No Results

**Possible Causes**:
1. Time range doesn't include log data
2. Log group names don't match
3. Filter criteria too restrictive

**Solutions**:
- Expand time range
- Verify log group names
- Simplify filter criteria
- Check if logs are being generated

### Export Task Fails

**Possible Causes**:
1. S3 bucket permissions incorrect
2. Log group doesn't exist
3. Time range invalid

**Solutions**:
- Check Lambda function logs
- Verify S3 bucket policy
- Ensure log groups exist
- Check EventBridge rule is enabled

### High Query Costs

**Solutions**:
1. Reduce query frequency
2. Use more specific time ranges
3. Filter log groups before querying
4. Use metric filters for repeated queries
5. Cache query results

## Maintenance

### Regular Tasks

**Weekly**:
- Review top error messages query
- Check authentication failures
- Monitor external API failures

**Monthly**:
- Review cost analysis queries
- Analyze performance trends
- Update saved queries as needed
- Review S3 storage costs

**Quarterly**:
- Audit log retention policies
- Review and optimize queries
- Update documentation
- Assess cost optimization opportunities

### Updating Queries

1. Edit `infrastructure/config/logs-insights-queries.json`
2. Run deployment script:
   ```bash
   ./infrastructure/scripts/deploy-log-queries.sh {stage}
   ```
3. Verify in AWS Console

### Adding New Queries

1. Add query to `logs-insights-queries.json`:
   ```json
   {
     "name": "New Query Name",
     "description": "Query description",
     "queryString": "fields @timestamp, @message\n| filter ...",
     "logGroupNames": ["/aws/travel-ai/lambda/{stage}"]
   }
   ```
2. Deploy using script
3. Test in AWS Console
4. Document in this guide

## Security Considerations

1. **S3 Bucket**:
   - All public access blocked
   - Encryption at rest enabled
   - Versioning enabled (production)
   - Access logging enabled

2. **IAM Permissions**:
   - Lambda has minimal required permissions
   - CloudWatch Logs can only write to specific S3 bucket
   - Principle of least privilege applied

3. **Data Retention**:
   - Complies with data retention policies
   - Automatic deletion after retention period
   - Audit trail maintained

4. **Access Control**:
   - Only authorized users can access logs
   - CloudTrail logs all access
   - MFA required for production access

## Compliance

### Data Retention Requirements

- **GDPR**: Logs containing personal data retained per policy
- **PCI DSS**: Payment-related logs retained for 1 year minimum
- **SOC 2**: Audit logs retained for compliance period
- **HIPAA**: Not applicable (no health data)

### Audit Trail

All log access is tracked via:
- CloudTrail logs
- S3 access logs
- CloudWatch Logs Insights query history

## Next Steps

1. **Task 18.5**: Configure SNS alerts for incidents
2. **Task 18.6**: Add cost monitoring and budgets
3. **Integration**: Connect with incident management system
4. **Automation**: Create automated reports from queries
5. **ML/AI**: Implement anomaly detection on logs

## References

- [CloudWatch Logs Documentation](https://docs.aws.amazon.com/AmazonCloudWatch/latest/logs/)
- [Logs Insights Query Syntax](https://docs.aws.amazon.com/AmazonCloudWatch/latest/logs/CWL_QuerySyntax.html)
- [S3 Lifecycle Policies](https://docs.aws.amazon.com/AmazonS3/latest/userguide/object-lifecycle-mgmt.html)
- [Log Export to S3](https://docs.aws.amazon.com/AmazonCloudWatch/latest/logs/S3Export.html)

## Support

For issues or questions:
1. Check CloudWatch Logs for Lambda export function
2. Review S3 bucket policies
3. Verify EventBridge rule is enabled
4. Contact DevOps team
