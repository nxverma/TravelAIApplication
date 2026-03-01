# Lambda Layers

This directory contains Lambda layers for the Travel AI application. Lambda layers provide shared code and dependencies that can be used across multiple Lambda functions.

## Structure

```
lambda/layers/
├── common-utils/           # Common utilities and helpers
│   └── nodejs/
│       ├── package.json
│       └── index.js
├── aws-sdk-clients/        # AWS SDK v3 clients
│   └── nodejs/
│       ├── package.json
│       └── index.js
└── external-api-clients/   # External API clients
    └── nodejs/
        ├── package.json
        └── index.js
```

## Available Layers

### 1. Common Utils Layer

Provides common utilities for all Lambda functions:
- Structured logging with request correlation
- API response builders (success/error)
- Request body parsing and validation
- User context extraction from Cognito
- X-Ray tracing wrapper

**Dependencies:**
- `aws-xray-sdk-core`: X-Ray tracing
- `uuid`: Unique ID generation

### 2. AWS SDK Clients Layer

Pre-configured AWS SDK v3 clients with helper functions:
- DynamoDB Document Client
- Secrets Manager Client
- SNS Client
- SES Client
- Bedrock Runtime Client
- Kendra Client

**Dependencies:**
- `@aws-sdk/client-dynamodb`
- `@aws-sdk/lib-dynamodb`
- `@aws-sdk/client-secrets-manager`
- `@aws-sdk/client-sns`
- `@aws-sdk/client-ses`
- `@aws-sdk/client-bedrock-runtime`
- `@aws-sdk/client-kendra`

### 3. External API Clients Layer

API clients for third-party services:
- Rail booking API
- Bus booking API
- Hotel booking API
- Stripe payment API
- PayPal payment API

**Dependencies:**
- `axios`: HTTP client
- `axios-retry`: Automatic retry logic

## Installation

Install dependencies for each layer before deployment:

```bash
# Common Utils Layer
cd common-utils/nodejs
npm install

# AWS SDK Clients Layer
cd ../../aws-sdk-clients/nodejs
npm install

# External API Clients Layer
cd ../../external-api-clients/nodejs
npm install
```

## Usage in Lambda Functions

Import modules from layers using the `/opt/nodejs/` path:

```javascript
// Common Utils
const { Logger, successResponse, errorResponse } = require('/opt/nodejs/index');

// AWS SDK Clients
const { docClient, GetCommand, getSecret } = require('/opt/nodejs/index');

// External API Clients
const { RailApiClient, HotelApiClient } = require('/opt/nodejs/index');
```

## Development

### Adding New Utilities

To add new utilities to a layer:

1. Edit the appropriate `index.js` file
2. Add any new dependencies to `package.json`
3. Run `npm install` in the layer's `nodejs` directory
4. Test locally before deployment
5. Update documentation

### Testing Locally

You can test layer code locally by requiring it directly:

```javascript
const utils = require('./lambda/layers/common-utils/nodejs/index');
const logger = new utils.Logger({ requestId: 'test-123' });
logger.info('Test message');
```

### Best Practices

1. **Keep layers focused**: Each layer should have a single responsibility
2. **Minimize dependencies**: Only include necessary packages
3. **Version dependencies**: Pin dependency versions in package.json
4. **Document exports**: Add JSDoc comments for all exported functions
5. **Error handling**: Include proper error handling in all functions
6. **Logging**: Use structured logging for better observability

## Deployment

Layers are automatically deployed by the CDK infrastructure stack. The deployment process:

1. CDK packages each layer directory
2. Uploads to S3
3. Creates Lambda layer versions
4. Attaches layers to Lambda functions

To deploy:

```bash
cd infrastructure
npm run deploy
```

## Layer Limits

AWS Lambda has the following limits for layers:

- Maximum 5 layers per function
- Maximum 250 MB unzipped deployment package size (including layers)
- Maximum 50 MB zipped deployment package size per layer

Keep these limits in mind when adding dependencies.

## Troubleshooting

### Module Not Found

If you get "Cannot find module" errors:
- Verify the layer is attached to your Lambda function
- Check the import path uses `/opt/nodejs/`
- Ensure dependencies are installed in the layer

### Dependency Conflicts

If there are version conflicts:
- Check package.json in each layer
- Ensure compatible versions across layers
- Consider using npm's peer dependencies

### Large Layer Size

If a layer exceeds size limits:
- Remove unused dependencies
- Use AWS SDK v3 modular imports
- Split into multiple focused layers

## Related Documentation

- [Lambda Layers Stack Documentation](../../infrastructure/docs/lambda-layers-stack.md)
- [AWS Lambda Layers](https://docs.aws.amazon.com/lambda/latest/dg/configuration-layers.html)
- [AWS SDK for JavaScript v3](https://docs.aws.amazon.com/AWSJavaScriptSDK/v3/latest/)
