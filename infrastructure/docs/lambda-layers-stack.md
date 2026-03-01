# Lambda Layers Stack

## Overview

The Lambda Layers Stack creates reusable Lambda layers containing shared dependencies and utilities for all Lambda functions in the Travel AI application. This approach reduces deployment package sizes, improves cold start times, and promotes code reuse.

## Architecture

### Layers Created

1. **Common Utils Layer** (`travel-ai-common-utils-{stage}`)
   - Structured logging utility
   - API response builders
   - Request parsing and validation
   - X-Ray tracing wrapper
   - User context extraction

2. **AWS SDK Clients Layer** (`travel-ai-aws-sdk-clients-{stage}`)
   - Pre-configured AWS SDK v3 clients
   - DynamoDB Document Client
   - Secrets Manager Client
   - SNS Client
   - SES Client
   - Bedrock Runtime Client
   - Kendra Client
   - Helper functions for common operations

3. **External API Clients Layer** (`travel-ai-external-api-clients-{stage}`)
   - Rail booking API client
   - Bus booking API client
   - Hotel booking API client
   - Stripe payment API client
   - PayPal payment API client
   - Axios with retry logic

## Layer Structure

Each layer follows the AWS Lambda layer structure:

```
lambda/layers/{layer-name}/
└── nodejs/
    ├── package.json
    └── index.js (or other modules)
```

The `nodejs` directory is required for Node.js runtimes and will be extracted to `/opt/nodejs` in the Lambda execution environment.

## Usage in Lambda Functions

### Importing from Layers

```javascript
// Import from Common Utils Layer
const { Logger, successResponse, errorResponse } = require('/opt/nodejs/index');

// Import from AWS SDK Clients Layer
const { docClient, GetCommand, PutCommand, getSecret } = require('/opt/nodejs/index');

// Import from External API Clients Layer
const { RailApiClient, HotelApiClient } = require('/opt/nodejs/index');
```

### Example Lambda Function

```javascript
const { Logger, successResponse, errorResponse } = require('/opt/nodejs/index');
const { docClient, GetCommand } = require('/opt/nodejs/index');

exports.handler = async (event, context) => {
  const logger = new Logger(context);
  
  try {
    logger.info('Processing request', { path: event.path });
    
    const command = new GetCommand({
      TableName: process.env.USERS_TABLE,
      Key: { userId: event.pathParameters.id },
    });
    
    const result = await docClient.send(command);
    
    return successResponse(result.Item);
  } catch (error) {
    logger.error('Error processing request', { error: error.message });
    return errorResponse(error.message, 500);
  }
};
```

## Common Utils Layer API

### Logger Class

```javascript
const logger = new Logger(context);

logger.info('Message', { metadata });
logger.error('Error message', { error });
logger.warn('Warning message', { metadata });
logger.debug('Debug message', { metadata });
```

### Response Builders

```javascript
// Success response (200)
successResponse({ data: 'value' });

// Success response with custom status code
successResponse({ data: 'value' }, 201);

// Error response
errorResponse('Error message', 400, 'VALIDATION_ERROR');
```

### Utility Functions

```javascript
// Parse request body
const body = parseBody(event);

// Get user ID from Cognito authorizer
const userId = getUserId(event);

// Validate required fields
validateRequiredFields(body, ['name', 'email']);

// Wrap handler with X-Ray tracing
exports.handler = withXRay(async (event, context) => {
  // Handler logic
});
```

## AWS SDK Clients Layer API

### Pre-configured Clients

```javascript
const { 
  docClient,        // DynamoDB Document Client
  secretsClient,    // Secrets Manager Client
  snsClient,        // SNS Client
  sesClient,        // SES Client
  bedrockClient,    // Bedrock Runtime Client
  kendraClient      // Kendra Client
} = require('/opt/nodejs/index');
```

### DynamoDB Commands

```javascript
const { GetCommand, PutCommand, UpdateCommand, DeleteCommand, QueryCommand, ScanCommand } = require('/opt/nodejs/index');

// Get item
const result = await docClient.send(new GetCommand({
  TableName: 'Users',
  Key: { userId: '123' }
}));

// Put item
await docClient.send(new PutCommand({
  TableName: 'Users',
  Item: { userId: '123', name: 'John' }
}));
```

### Helper Functions

```javascript
// Get secret from Secrets Manager
const secret = await getSecret('my-secret-name');

// Publish to SNS
await publishSNS('arn:aws:sns:...', 'Message', 'Subject');

// Send email via SES
await sendEmail({
  Source: 'noreply@example.com',
  Destination: { ToAddresses: ['user@example.com'] },
  Message: {
    Subject: { Data: 'Subject' },
    Body: { Text: { Data: 'Body' } }
  }
});

// Invoke Bedrock model
const response = await invokeBedrockModel('anthropic.claude-v2', 'Prompt text', {
  maxTokens: 2000,
  temperature: 0.7
});

// Query Kendra index
const results = await queryKendra('index-id', 'search query', 10);
```

## External API Clients Layer API

### Client Classes

```javascript
const { 
  RailApiClient,
  BusApiClient,
  HotelApiClient,
  StripeApiClient,
  PayPalApiClient
} = require('/opt/nodejs/index');
```

### Usage Example

```javascript
// Initialize client with API key
const railClient = new RailApiClient(apiKey);

// Search trains
const trains = await railClient.searchTrains({
  from: 'NYC',
  to: 'BOS',
  date: '2024-01-15'
});

// Book train
const booking = await railClient.bookTrain({
  trainId: '123',
  passengers: 2
});

// Get booking
const bookingDetails = await railClient.getBooking('booking-id');

// Cancel booking
await railClient.cancelBooking('booking-id');
```

## Deployment

### Building Layers

Before deploying, install dependencies for each layer:

```bash
# Common Utils Layer
cd lambda/layers/common-utils/nodejs
npm install

# AWS SDK Clients Layer
cd lambda/layers/aws-sdk-clients/nodejs
npm install

# External API Clients Layer
cd lambda/layers/external-api-clients/nodejs
npm install
```

### CDK Deployment

The layers are automatically deployed with the main stack:

```bash
cd infrastructure
npm run deploy
```

### Layer Versioning

Lambda layers are versioned automatically by AWS. Each deployment creates a new version. The stack uses `RemovalPolicy.RETAIN` to preserve old versions for rollback purposes.

## Best Practices

1. **Keep Layers Small**: Only include necessary dependencies in each layer
2. **Version Control**: Use semantic versioning for layer package.json files
3. **Testing**: Test layers locally before deployment
4. **Documentation**: Document all exported functions and classes
5. **Error Handling**: Include proper error handling in all helper functions
6. **Logging**: Use structured logging for better observability
7. **Retry Logic**: Implement retry logic for external API calls

## Troubleshooting

### Layer Not Found

If Lambda functions cannot find layer modules:
- Verify the layer is attached to the function
- Check the import path uses `/opt/nodejs/`
- Ensure the layer structure follows AWS conventions

### Dependency Conflicts

If there are dependency version conflicts:
- Review package.json in each layer
- Ensure compatible versions across layers
- Consider consolidating dependencies

### Cold Start Performance

To optimize cold start times:
- Keep layer sizes minimal
- Use AWS SDK v3 with modular imports
- Consider provisioned concurrency for critical functions

## Outputs

The stack exports the following CloudFormation outputs:

- `CommonUtilsLayerArn`: ARN of the Common Utils Lambda Layer
- `AwsSdkClientsLayerArn`: ARN of the AWS SDK Clients Lambda Layer
- `ExternalApiClientsLayerArn`: ARN of the External API Clients Lambda Layer

These ARNs can be used to attach layers to Lambda functions in other stacks.

## Related Resources

- [AWS Lambda Layers Documentation](https://docs.aws.amazon.com/lambda/latest/dg/configuration-layers.html)
- [AWS SDK for JavaScript v3](https://docs.aws.amazon.com/AWSJavaScriptSDK/v3/latest/)
- [Lambda Best Practices](https://docs.aws.amazon.com/lambda/latest/dg/best-practices.html)
