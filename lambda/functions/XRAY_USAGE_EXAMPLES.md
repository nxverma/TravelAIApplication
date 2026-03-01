# X-Ray Usage Examples for Travel AI Lambda Functions

This document provides practical examples of using AWS X-Ray tracing in Travel AI Lambda functions.

## Table of Contents

1. [Basic Usage](#basic-usage)
2. [Enhanced Handler Wrapper](#enhanced-handler-wrapper)
3. [Custom Subsegments](#custom-subsegments)
4. [Database Operations](#database-operations)
5. [External API Calls](#external-api-calls)
6. [AI Model Invocations](#ai-model-invocations)
7. [Error Handling](#error-handling)
8. [Annotations and Metadata](#annotations-and-metadata)

## Basic Usage

### Simple Handler with X-Ray

```javascript
const { withEnhancedXRay } = require('/opt/nodejs/index');

exports.handler = withEnhancedXRay(async (event, context, { tracer, logger }) => {
  logger.info('Processing request');
  
  // Your business logic here
  const result = await processRequest(event);
  
  // Add custom annotation
  tracer.addAnnotation('resultCount', result.length);
  
  return {
    statusCode: 200,
    body: JSON.stringify({ data: result })
  };
});
```

## Enhanced Handler Wrapper

### With Custom Options

```javascript
const { withEnhancedXRay } = require('/opt/nodejs/index');

exports.handler = withEnhancedXRay(
  async (event, context, { tracer, logger }) => {
    // Handler code
    const bookingId = event.pathParameters.bookingId;
    
    tracer.addAnnotation('bookingId', bookingId);
    
    const booking = await getBooking(bookingId);
    
    return {
      statusCode: 200,
      body: JSON.stringify({ booking })
    };
  },
  {
    // Custom annotations added to every request
    annotations: {
      service: 'booking',
      version: '1.0'
    },
    // Expose detailed errors in development
    exposeErrors: process.env.STAGE === 'dev'
  }
);
```

## Custom Subsegments

### Manual Subsegment Creation

```javascript
const { XRayTracer, Logger } = require('/opt/nodejs/index');

exports.handler = async (event, context) => {
  const tracer = new XRayTracer();
  const logger = new Logger(context);
  
  // Create custom subsegment for business logic
  const result = await tracer.captureAsync('ProcessBooking', async (subsegment) => {
    // Add annotations to subsegment
    subsegment.addAnnotation('bookingType', 'hotel');
    subsegment.addAnnotation('destination', 'Paris');
    
    // Your business logic
    const booking = await createBooking(event);
    
    // Add metadata to subsegment
    subsegment.addMetadata('booking', 'details', {
      checkIn: booking.checkIn,
      checkOut: booking.checkOut,
      guests: booking.guests
    });
    
    return booking;
  });
  
  return {
    statusCode: 200,
    body: JSON.stringify({ booking: result })
  };
};
```

## Database Operations

### DynamoDB Query with Tracing

```javascript
const { XRayTracer } = require('/opt/nodejs/index');
const { DynamoDBClient, QueryCommand } = require('@aws-sdk/client-dynamodb');

// Wrap DynamoDB client with X-Ray
const AWSXRay = require('aws-xray-sdk-core');
const dynamodb = AWSXRay.captureAWSv3Client(new DynamoDBClient({}));

exports.handler = async (event, context) => {
  const tracer = new XRayTracer();
  const userId = event.requestContext.authorizer.claims.sub;
  
  // Capture database operation
  const bookings = await tracer.captureDatabaseOperation(
    'Bookings',
    'query',
    async () => {
      const command = new QueryCommand({
        TableName: process.env.BOOKINGS_TABLE,
        KeyConditionExpression: 'userId = :userId',
        ExpressionAttributeValues: {
          ':userId': { S: userId }
        }
      });
      
      const response = await dynamodb.send(command);
      return response.Items;
    }
  );
  
  tracer.addAnnotation('bookingCount', bookings.length);
  
  return {
    statusCode: 200,
    body: JSON.stringify({ bookings })
  };
};
```

### DynamoDB Put with Error Handling

```javascript
const { XRayTracer, Logger } = require('/opt/nodejs/index');
const { DynamoDBClient, PutItemCommand } = require('@aws-sdk/client-dynamodb');

const AWSXRay = require('aws-xray-sdk-core');
const dynamodb = AWSXRay.captureAWSv3Client(new DynamoDBClient({}));

exports.handler = async (event, context) => {
  const tracer = new XRayTracer();
  const logger = new Logger(context);
  
  try {
    const booking = JSON.parse(event.body);
    
    await tracer.captureDatabaseOperation(
      'Bookings',
      'put',
      async () => {
        const command = new PutItemCommand({
          TableName: process.env.BOOKINGS_TABLE,
          Item: {
            bookingId: { S: booking.bookingId },
            userId: { S: booking.userId },
            destination: { S: booking.destination },
            status: { S: 'pending' }
          }
        });
        
        await dynamodb.send(command);
      }
    );
    
    logger.info('Booking created', { bookingId: booking.bookingId });
    tracer.addAnnotation('bookingCreated', true);
    
    return {
      statusCode: 201,
      body: JSON.stringify({ message: 'Booking created' })
    };
  } catch (error) {
    logger.error('Failed to create booking', { error: error.message });
    tracer.addError(error);
    tracer.markFault();
    
    return {
      statusCode: 500,
      body: JSON.stringify({ error: 'Failed to create booking' })
    };
  }
};
```

## External API Calls

### HTTP Call with Tracing

```javascript
const { XRayTracer, Logger } = require('/opt/nodejs/index');
const axios = require('axios');

// Wrap axios with X-Ray
const AWSXRay = require('aws-xray-sdk-core');
const http = AWSXRay.captureHTTPsGlobal(require('http'));
const https = AWSXRay.captureHTTPsGlobal(require('https'));

exports.handler = async (event, context) => {
  const tracer = new XRayTracer();
  const logger = new Logger(context);
  
  const destination = event.queryStringParameters.destination;
  
  // Capture external API call
  const hotelData = await tracer.captureHTTPCall(
    'https://api.hotels.com/search',
    async () => {
      const response = await axios.get('https://api.hotels.com/search', {
        params: { destination },
        headers: {
          'Authorization': `Bearer ${process.env.HOTEL_API_KEY}`
        }
      });
      
      return response.data;
    }
  );
  
  tracer.addAnnotation('hotelCount', hotelData.hotels.length);
  tracer.addMetadata('api', 'response', {
    destination,
    resultCount: hotelData.hotels.length
  });
  
  logger.info('Hotels fetched', { count: hotelData.hotels.length });
  
  return {
    statusCode: 200,
    body: JSON.stringify({ hotels: hotelData.hotels })
  };
};
```

### Multiple External API Calls

```javascript
const { XRayTracer } = require('/opt/nodejs/index');
const axios = require('axios');

const AWSXRay = require('aws-xray-sdk-core');
AWSXRay.captureHTTPsGlobal(require('https'));

exports.handler = async (event, context) => {
  const tracer = new XRayTracer();
  const destination = event.queryStringParameters.destination;
  
  // Parallel API calls with individual tracing
  const [hotels, flights, activities] = await Promise.all([
    tracer.captureHTTPCall(
      'https://api.hotels.com/search',
      () => axios.get('https://api.hotels.com/search', { params: { destination } })
    ),
    tracer.captureHTTPCall(
      'https://api.flights.com/search',
      () => axios.get('https://api.flights.com/search', { params: { destination } })
    ),
    tracer.captureHTTPCall(
      'https://api.activities.com/search',
      () => axios.get('https://api.activities.com/search', { params: { destination } })
    )
  ]);
  
  tracer.addAnnotation('totalResults', 
    hotels.data.length + flights.data.length + activities.data.length
  );
  
  return {
    statusCode: 200,
    body: JSON.stringify({
      hotels: hotels.data,
      flights: flights.data,
      activities: activities.data
    })
  };
};
```

## AI Model Invocations

### Bedrock Model Invocation

```javascript
const { XRayTracer, Logger } = require('/opt/nodejs/index');
const { BedrockRuntimeClient, InvokeModelCommand } = require('@aws-sdk/client-bedrock-runtime');

const AWSXRay = require('aws-xray-sdk-core');
const bedrock = AWSXRay.captureAWSv3Client(new BedrockRuntimeClient({}));

exports.handler = async (event, context) => {
  const tracer = new XRayTracer();
  const logger = new Logger(context);
  
  const userPreferences = JSON.parse(event.body);
  const modelId = 'anthropic.claude-v2';
  
  // Capture AI model invocation
  const recommendations = await tracer.captureAIInvocation(
    modelId,
    async () => {
      const prompt = `Generate travel recommendations for a user with these preferences: ${JSON.stringify(userPreferences)}`;
      
      const command = new InvokeModelCommand({
        modelId,
        body: JSON.stringify({
          prompt: `\n\nHuman: ${prompt}\n\nAssistant:`,
          max_tokens_to_sample: 1000,
          temperature: 0.7
        })
      });
      
      const response = await bedrock.send(command);
      const responseBody = JSON.parse(new TextDecoder().decode(response.body));
      
      return responseBody.completion;
    }
  );
  
  tracer.addAnnotation('modelId', modelId);
  tracer.addMetadata('ai', 'preferences', userPreferences);
  tracer.addMetadata('ai', 'recommendations', recommendations);
  
  logger.info('Recommendations generated', { modelId });
  
  return {
    statusCode: 200,
    body: JSON.stringify({ recommendations })
  };
};
```

### Streaming Response with Tracing

```javascript
const { XRayTracer } = require('/opt/nodejs/index');
const { BedrockRuntimeClient, InvokeModelWithResponseStreamCommand } = require('@aws-sdk/client-bedrock-runtime');

const AWSXRay = require('aws-xray-sdk-core');
const bedrock = AWSXRay.captureAWSv3Client(new BedrockRuntimeClient({}));

exports.handler = async (event, context) => {
  const tracer = new XRayTracer();
  const query = event.queryStringParameters.query;
  
  let fullResponse = '';
  
  await tracer.captureAIInvocation(
    'anthropic.claude-v2',
    async () => {
      const command = new InvokeModelWithResponseStreamCommand({
        modelId: 'anthropic.claude-v2',
        body: JSON.stringify({
          prompt: `\n\nHuman: ${query}\n\nAssistant:`,
          max_tokens_to_sample: 500
        })
      });
      
      const response = await bedrock.send(command);
      
      for await (const chunk of response.body) {
        if (chunk.chunk) {
          const chunkData = JSON.parse(new TextDecoder().decode(chunk.chunk.bytes));
          fullResponse += chunkData.completion;
        }
      }
    }
  );
  
  tracer.addAnnotation('responseLength', fullResponse.length);
  
  return {
    statusCode: 200,
    body: JSON.stringify({ response: fullResponse })
  };
};
```

## Error Handling

### Comprehensive Error Handling

```javascript
const { XRayTracer, Logger, errorResponse } = require('/opt/nodejs/index');

exports.handler = async (event, context) => {
  const tracer = new XRayTracer();
  const logger = new Logger(context);
  
  try {
    // Add user context
    const userId = event.requestContext?.authorizer?.claims?.sub;
    if (userId) {
      tracer.addUserContext(userId);
    }
    
    // Your business logic
    const result = await processRequest(event);
    
    return {
      statusCode: 200,
      body: JSON.stringify({ data: result })
    };
    
  } catch (error) {
    logger.error('Request failed', {
      error: error.message,
      stack: error.stack,
      event: JSON.stringify(event)
    });
    
    // Add error to trace
    tracer.addError(error);
    
    // Determine error type and mark accordingly
    if (error.statusCode) {
      if (error.statusCode >= 500) {
        tracer.markFault(); // Server error
      } else if (error.statusCode >= 400) {
        tracer.markError(); // Client error
      }
      
      return errorResponse(error.message, error.statusCode, error.code);
    }
    
    // Unknown error - mark as fault
    tracer.markFault();
    return errorResponse('Internal server error', 500, 'INTERNAL_ERROR');
  }
};
```

### Throttling Detection

```javascript
const { XRayTracer, Logger } = require('/opt/nodejs/index');

exports.handler = async (event, context) => {
  const tracer = new XRayTracer();
  const logger = new Logger(context);
  
  try {
    const result = await performOperation();
    return {
      statusCode: 200,
      body: JSON.stringify({ data: result })
    };
    
  } catch (error) {
    // Check if error is due to throttling
    if (error.name === 'ThrottlingException' || 
        error.name === 'ProvisionedThroughputExceededException') {
      
      logger.warn('Request throttled', { error: error.message });
      tracer.markThrottled();
      tracer.addAnnotation('throttled', true);
      
      return {
        statusCode: 429,
        body: JSON.stringify({ error: 'Too many requests' })
      };
    }
    
    // Other errors
    logger.error('Request failed', { error: error.message });
    tracer.addError(error);
    tracer.markFault();
    
    return {
      statusCode: 500,
      body: JSON.stringify({ error: 'Internal server error' })
    };
  }
};
```

## Annotations and Metadata

### Strategic Use of Annotations

```javascript
const { XRayTracer } = require('/opt/nodejs/index');

exports.handler = async (event, context) => {
  const tracer = new XRayTracer();
  
  // Searchable annotations (indexed)
  tracer.addAnnotation('userId', event.requestContext.authorizer.claims.sub);
  tracer.addAnnotation('bookingType', 'hotel');
  tracer.addAnnotation('region', process.env.AWS_REGION);
  tracer.addAnnotation('stage', process.env.STAGE);
  tracer.addAnnotation('version', '1.0');
  
  // Non-searchable metadata (for context)
  tracer.addMetadata('request', 'headers', event.headers);
  tracer.addMetadata('request', 'queryParams', event.queryStringParameters);
  tracer.addMetadata('request', 'pathParams', event.pathParameters);
  
  // Business logic
  const booking = await createBooking(event);
  
  // Add result metadata
  tracer.addMetadata('booking', 'details', {
    bookingId: booking.bookingId,
    destination: booking.destination,
    checkIn: booking.checkIn,
    checkOut: booking.checkOut,
    totalCost: booking.totalCost
  });
  
  return {
    statusCode: 200,
    body: JSON.stringify({ booking })
  };
};
```

### Performance Metrics

```javascript
const { XRayTracer } = require('/opt/nodejs/index');

exports.handler = async (event, context) => {
  const tracer = new XRayTracer();
  const startTime = Date.now();
  
  // Your business logic
  const result = await processRequest(event);
  
  const duration = Date.now() - startTime;
  
  // Add performance annotations
  tracer.addAnnotation('processingTime', duration);
  tracer.addAnnotation('resultSize', JSON.stringify(result).length);
  tracer.addAnnotation('cacheHit', result.fromCache || false);
  
  // Add performance metadata
  tracer.addMetadata('performance', 'metrics', {
    startTime,
    endTime: Date.now(),
    duration,
    memoryUsed: process.memoryUsage().heapUsed,
    resultSize: JSON.stringify(result).length
  });
  
  return {
    statusCode: 200,
    body: JSON.stringify({ data: result })
  };
};
```

## Complete Example: Booking Handler

```javascript
const { withEnhancedXRay, XRayTracer } = require('/opt/nodejs/index');
const { DynamoDBClient, PutItemCommand } = require('@aws-sdk/client-dynamodb');
const { SNSClient, PublishCommand } = require('@aws-sdk/client-sns');
const axios = require('axios');

const AWSXRay = require('aws-xray-sdk-core');
const dynamodb = AWSXRay.captureAWSv3Client(new DynamoDBClient({}));
const sns = AWSXRay.captureAWSv3Client(new SNSClient({}));
AWSXRay.captureHTTPsGlobal(require('https'));

exports.handler = withEnhancedXRay(
  async (event, context, { tracer, logger }) => {
    const bookingData = JSON.parse(event.body);
    const userId = event.requestContext.authorizer.claims.sub;
    
    // Add user context
    tracer.addUserContext(userId);
    tracer.addAnnotation('bookingType', bookingData.type);
    tracer.addAnnotation('destination', bookingData.destination);
    
    logger.info('Creating booking', { userId, destination: bookingData.destination });
    
    // Step 1: Call external hotel API
    const hotelConfirmation = await tracer.captureHTTPCall(
      'https://api.hotels.com/book',
      async () => {
        const response = await axios.post('https://api.hotels.com/book', bookingData);
        return response.data;
      }
    );
    
    tracer.addAnnotation('hotelConfirmationCode', hotelConfirmation.confirmationCode);
    
    // Step 2: Save to DynamoDB
    await tracer.captureDatabaseOperation(
      'Bookings',
      'put',
      async () => {
        const command = new PutItemCommand({
          TableName: process.env.BOOKINGS_TABLE,
          Item: {
            bookingId: { S: hotelConfirmation.bookingId },
            userId: { S: userId },
            destination: { S: bookingData.destination },
            confirmationCode: { S: hotelConfirmation.confirmationCode },
            status: { S: 'confirmed' },
            createdAt: { S: new Date().toISOString() }
          }
        });
        
        await dynamodb.send(command);
      }
    );
    
    // Step 3: Send notification
    await tracer.captureAsync('SendNotification', async () => {
      const command = new PublishCommand({
        TopicArn: process.env.BOOKING_CONFIRMATION_TOPIC,
        Message: JSON.stringify({
          userId,
          bookingId: hotelConfirmation.bookingId,
          destination: bookingData.destination
        })
      });
      
      await sns.send(command);
    });
    
    // Add final metadata
    tracer.addMetadata('booking', 'complete', {
      bookingId: hotelConfirmation.bookingId,
      confirmationCode: hotelConfirmation.confirmationCode,
      destination: bookingData.destination,
      totalCost: hotelConfirmation.totalCost
    });
    
    logger.info('Booking created successfully', {
      bookingId: hotelConfirmation.bookingId
    });
    
    return {
      statusCode: 201,
      body: JSON.stringify({
        bookingId: hotelConfirmation.bookingId,
        confirmationCode: hotelConfirmation.confirmationCode,
        message: 'Booking created successfully'
      })
    };
  },
  {
    annotations: {
      service: 'booking',
      version: '1.0'
    }
  }
);
```

## Best Practices Summary

1. **Always use the enhanced wrapper** for automatic error handling and tracing
2. **Add user context** at the start of every handler
3. **Use annotations for searchable values** (userId, bookingId, region)
4. **Use metadata for detailed context** (request/response bodies, configuration)
5. **Capture all external calls** (HTTP, DynamoDB, Bedrock, SNS)
6. **Handle errors properly** and mark faults vs errors
7. **Add performance metrics** for optimization insights
8. **Keep subsegments focused** on distinct operations
9. **Close subsegments properly** using try/finally or helpers
10. **Don't store sensitive data** in annotations or metadata

## References

- [X-Ray Configuration Guide](../infrastructure/docs/xray-configuration.md)
- [AWS X-Ray SDK for Node.js](https://docs.aws.amazon.com/xray/latest/devguide/xray-sdk-nodejs.html)
- [X-Ray Best Practices](https://docs.aws.amazon.com/xray/latest/devguide/xray-best-practices.html)
