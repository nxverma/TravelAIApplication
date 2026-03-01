# Lambda Roles Stack

## Overview

The Lambda Roles Stack creates IAM execution roles and policies for all Lambda functions in the Travel AI application. Each role follows the principle of least privilege, granting only the permissions necessary for its specific function.

## Roles

### 1. Auth Handler Role

**Purpose**: Handles user authentication, registration, and token management.

**Permissions**:
- DynamoDB: Read/Write access to Users table
- Cognito: Admin operations on User Pool (create user, set password, get user, update attributes, delete user)
- CloudWatch Logs: Write logs
- VPC: Network interface management (if VPC-enabled)
- X-Ray: Tracing (if enabled)

**Use Cases**:
- User registration
- User login
- Token refresh
- Password reset
- User profile management

### 2. Search Orchestrator Role

**Purpose**: Processes travel search queries and returns ranked results.

**Permissions**:
- DynamoDB: Read access to TravelData table and Users table
- Kendra: Query and describe index operations
- Bedrock: Invoke model for embeddings
- CloudWatch Logs: Write logs
- VPC: Network interface management (if VPC-enabled)
- X-Ray: Tracing (if enabled)

**Use Cases**:
- Natural language search processing
- Vector similarity search
- Search result ranking
- Search suggestions

### 3. Recommendation Engine Role

**Purpose**: Generates AI-powered personalized travel recommendations.

**Permissions**:
- DynamoDB: Read access to Users, Bookings, and TravelData tables
- Bedrock: Invoke model and invoke model with response stream
- CloudWatch Logs: Write logs
- VPC: Network interface management (if VPC-enabled)
- X-Ray: Tracing (if enabled)

**Use Cases**:
- Personalized destination recommendations
- Travel itinerary generation
- Activity suggestions based on preferences
- Travel history analysis

### 4. Booking Processor Role

**Purpose**: Manages travel bookings and integrates with external booking APIs.

**Permissions**:
- DynamoDB: Read/Write access to Bookings table, Read access to Users table
- Secrets Manager: Read API keys for external booking services
- SNS: Publish notifications
- CloudWatch Logs: Write logs
- VPC: Network interface management (if VPC-enabled)
- X-Ray: Tracing (if enabled)

**Use Cases**:
- Create new bookings
- Update booking status
- Cancel bookings
- Retrieve booking details
- Integrate with rail, bus, and hotel APIs

### 5. Notification Manager Role

**Purpose**: Sends multi-channel notifications to users.

**Permissions**:
- DynamoDB: Read access to Users table for notification preferences
- SNS: Publish, subscribe, and unsubscribe operations
- SES: Send email, raw email, and templated email
- Pinpoint: Send messages and user messages
- CloudWatch Logs: Write logs
- VPC: Network interface management (if VPC-enabled)
- X-Ray: Tracing (if enabled)

**Use Cases**:
- Send booking confirmation emails
- Send SMS alerts for travel updates
- Send push notifications to mobile apps
- Manage notification preferences

## Security Best Practices

### Least Privilege

Each role is granted only the minimum permissions required for its function. Resource-level permissions should be further restricted in the Lambda function implementation to specific ARNs where possible.

### Managed Policies

All roles include AWS managed policies for basic Lambda execution:
- `AWSLambdaBasicExecutionRole`: CloudWatch Logs permissions
- `AWSLambdaVPCAccessExecutionRole`: VPC network interface management (if VPC-enabled)

### Resource Restrictions

The current implementation uses wildcard (`*`) resources for some AWS services. In production, these should be restricted to specific resources:

```typescript
// Example: Restrict Cognito access to specific User Pool
actions: ['cognito-idp:AdminInitiateAuth'],
resources: [`arn:aws:cognito-idp:${region}:${account}:userpool/${userPoolId}`]

// Example: Restrict Bedrock access to specific models
actions: ['bedrock:InvokeModel'],
resources: [
  `arn:aws:bedrock:${region}::foundation-model/anthropic.claude-v2`,
  `arn:aws:bedrock:${region}::foundation-model/amazon.titan-embed-text-v1`
]
```

### X-Ray Tracing

When X-Ray is enabled in the environment configuration, all roles receive permissions to write trace segments and telemetry records for distributed tracing.

## Integration with Other Stacks

The Lambda Roles Stack depends on:
- **Data Stack**: DynamoDB table references for granting access
- **Secrets Stack**: Secrets Manager secret references for API keys
- **Config**: Environment-specific settings (stage, X-Ray enablement)

The Lambda Roles Stack is used by:
- **Lambda Functions**: Each function will reference its corresponding role
- **API Stack**: Lambda integrations will use these roles for execution

## Usage Example

```typescript
import { LambdaRolesStack } from './lambda-roles-stack';

// In your main stack
const lambdaRoles = new LambdaRolesStack(this, 'LambdaRoles', {
  config,
  usersTable: dataStack.usersTable,
  bookingsTable: dataStack.bookingsTable,
  travelDataTable: dataStack.travelDataTable,
  staticAssetsBucket: dataStack.staticAssetsBucket,
  apiKeysSecret: secretsStack.apiKeysSecret,
});

// Use roles in Lambda functions
const authHandler = new lambda.Function(this, 'AuthHandler', {
  role: lambdaRoles.authHandlerRole,
  // ... other properties
});
```

## Environment-Specific Configuration

The roles adapt to the environment configuration:
- **Development**: Basic permissions, no X-Ray
- **Staging**: Full permissions, X-Ray enabled
- **Production**: Full permissions, X-Ray enabled, stricter resource restrictions

## Monitoring and Auditing

All role usage is logged to CloudWatch and can be monitored through:
- CloudWatch Logs: Lambda execution logs
- CloudTrail: IAM role assumption events
- X-Ray: Distributed tracing (when enabled)
- CloudWatch Metrics: Lambda invocation and error metrics

## Future Enhancements

1. **Resource-Level Restrictions**: Replace wildcard resources with specific ARNs
2. **Condition Keys**: Add IAM condition keys for additional security
3. **Permission Boundaries**: Implement permission boundaries for defense in depth
4. **Cross-Account Access**: Add support for cross-account resource access if needed
5. **Service Control Policies**: Integrate with AWS Organizations SCPs
