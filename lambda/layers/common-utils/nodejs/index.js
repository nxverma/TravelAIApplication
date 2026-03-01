/**
 * Common utilities for Travel AI Lambda functions
 */

const AWSXRay = require('aws-xray-sdk-core');
const { v4: uuidv4 } = require('uuid');

/**
 * Logger utility with structured logging
 */
class Logger {
  constructor(context) {
    this.requestId = context?.requestId || uuidv4();
    this.functionName = context?.functionName || 'unknown';
  }

  log(level, message, metadata = {}) {
    const logEntry = {
      timestamp: new Date().toISOString(),
      level,
      requestId: this.requestId,
      functionName: this.functionName,
      message,
      ...metadata,
    };
    console.log(JSON.stringify(logEntry));
  }

  info(message, metadata) {
    this.log('INFO', message, metadata);
  }

  error(message, metadata) {
    this.log('ERROR', message, metadata);
  }

  warn(message, metadata) {
    this.log('WARN', message, metadata);
  }

  debug(message, metadata) {
    this.log('DEBUG', message, metadata);
  }
}

/**
 * Standard API response builder
 */
function buildResponse(statusCode, body, headers = {}) {
  return {
    statusCode,
    headers: {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Credentials': true,
      ...headers,
    },
    body: JSON.stringify(body),
  };
}

/**
 * Success response helper
 */
function successResponse(data, statusCode = 200) {
  return buildResponse(statusCode, {
    success: true,
    data,
  });
}

/**
 * Error response helper
 */
function errorResponse(message, statusCode = 500, errorCode = 'INTERNAL_ERROR') {
  return buildResponse(statusCode, {
    success: false,
    error: {
      code: errorCode,
      message,
    },
  });
}

/**
 * Parse and validate JSON body from API Gateway event
 */
function parseBody(event) {
  try {
    return event.body ? JSON.parse(event.body) : {};
  } catch (error) {
    throw new Error('Invalid JSON in request body');
  }
}

/**
 * Extract user ID from Cognito authorizer context
 */
function getUserId(event) {
  return event.requestContext?.authorizer?.claims?.sub || null;
}

/**
 * Validate required fields in an object
 */
function validateRequiredFields(obj, requiredFields) {
  const missingFields = requiredFields.filter(field => !(field in obj) || obj[field] === null || obj[field] === undefined);
  if (missingFields.length > 0) {
    throw new Error(`Missing required fields: ${missingFields.join(', ')}`);
  }
}

/**
 * Wrap handler with X-Ray tracing
 */
function withXRay(handler) {
  return async (event, context) => {
    const segment = AWSXRay.getSegment();
    if (segment) {
      segment.addAnnotation('functionName', context.functionName);
      segment.addAnnotation('requestId', context.requestId);
    }
    return handler(event, context);
  };
}

/**
 * X-Ray utilities for custom tracing
 */
class XRayTracer {
  constructor() {
    this.segment = AWSXRay.getSegment();
  }

  /**
   * Add custom annotation (indexed, searchable)
   * Use for values you want to filter/search by in X-Ray console
   */
  addAnnotation(key, value) {
    if (this.segment) {
      this.segment.addAnnotation(key, value);
    }
  }

  /**
   * Add custom metadata (not indexed, for context)
   * Use for detailed information that doesn't need to be searchable
   */
  addMetadata(namespace, key, value) {
    if (this.segment) {
      this.segment.addMetadata(key, value, namespace);
    }
  }

  /**
   * Create a custom subsegment for tracking specific operations
   * @param {string} name - Name of the subsegment
   * @param {function} operation - Async function to execute within subsegment
   * @returns {Promise} Result of the operation
   */
  async captureAsync(name, operation) {
    if (!this.segment) {
      return operation();
    }

    const subsegment = this.segment.addNewSubsegment(name);
    try {
      const result = await operation(subsegment);
      subsegment.close();
      return result;
    } catch (error) {
      subsegment.addError(error);
      subsegment.close();
      throw error;
    }
  }

  /**
   * Capture external HTTP call
   * @param {string} url - URL being called
   * @param {function} operation - Async function making the HTTP call
   */
  async captureHTTPCall(url, operation) {
    return this.captureAsync(`HTTP ${url}`, async (subsegment) => {
      subsegment.addAnnotation('url', url);
      subsegment.namespace = 'remote';
      return operation();
    });
  }

  /**
   * Capture database operation
   * @param {string} tableName - DynamoDB table name
   * @param {string} operation - Operation type (query, scan, put, etc.)
   * @param {function} dbOperation - Async function performing the DB operation
   */
  async captureDatabaseOperation(tableName, operation, dbOperation) {
    return this.captureAsync(`DynamoDB ${operation}`, async (subsegment) => {
      subsegment.addAnnotation('tableName', tableName);
      subsegment.addAnnotation('operation', operation);
      subsegment.namespace = 'aws';
      return dbOperation();
    });
  }

  /**
   * Capture AI/ML model invocation
   * @param {string} modelId - Bedrock model ID
   * @param {function} operation - Async function invoking the model
   */
  async captureAIInvocation(modelId, operation) {
    return this.captureAsync(`Bedrock ${modelId}`, async (subsegment) => {
      subsegment.addAnnotation('modelId', modelId);
      subsegment.namespace = 'aws';
      return operation();
    });
  }

  /**
   * Add user context to trace
   */
  addUserContext(userId, email = null) {
    this.addAnnotation('userId', userId);
    if (email) {
      this.addMetadata('user', 'email', email);
    }
  }

  /**
   * Add error to current segment
   */
  addError(error) {
    if (this.segment) {
      this.segment.addError(error);
    }
  }

  /**
   * Mark segment as throttled
   */
  markThrottled() {
    if (this.segment) {
      this.segment.addAnnotation('throttled', true);
      this.segment.throttle = true;
    }
  }

  /**
   * Mark segment as fault (5xx error)
   */
  markFault() {
    if (this.segment) {
      this.segment.addAnnotation('fault', true);
      this.segment.fault = true;
    }
  }

  /**
   * Mark segment as error (4xx error)
   */
  markError() {
    if (this.segment) {
      this.segment.addAnnotation('error', true);
      this.segment.error = true;
    }
  }
}

/**
 * Enhanced handler wrapper with X-Ray tracing and error handling
 */
function withEnhancedXRay(handler, options = {}) {
  return async (event, context) => {
    const tracer = new XRayTracer();
    const logger = new Logger(context);

    try {
      // Add standard annotations
      tracer.addAnnotation('functionName', context.functionName);
      tracer.addAnnotation('requestId', context.requestId);
      tracer.addAnnotation('stage', process.env.STAGE || 'unknown');

      // Add HTTP method and path if available
      if (event.httpMethod) {
        tracer.addAnnotation('httpMethod', event.httpMethod);
      }
      if (event.path) {
        tracer.addAnnotation('path', event.path);
      }

      // Add user context if available
      const userId = getUserId(event);
      if (userId) {
        tracer.addUserContext(userId);
      }

      // Add custom annotations from options
      if (options.annotations) {
        Object.entries(options.annotations).forEach(([key, value]) => {
          tracer.addAnnotation(key, value);
        });
      }

      logger.info('Request started', {
        httpMethod: event.httpMethod,
        path: event.path,
        userId,
      });

      // Execute handler
      const result = await handler(event, context, { tracer, logger });

      // Mark successful response
      if (result.statusCode >= 200 && result.statusCode < 300) {
        tracer.addAnnotation('success', true);
      } else if (result.statusCode >= 400 && result.statusCode < 500) {
        tracer.markError();
      } else if (result.statusCode >= 500) {
        tracer.markFault();
      }

      logger.info('Request completed', {
        statusCode: result.statusCode,
      });

      return result;
    } catch (error) {
      logger.error('Request failed', {
        error: error.message,
        stack: error.stack,
      });

      tracer.addError(error);
      tracer.markFault();

      // Return error response
      return errorResponse(
        options.exposeErrors ? error.message : 'Internal server error',
        500,
        'INTERNAL_ERROR'
      );
    }
  };
}

module.exports = {
  Logger,
  buildResponse,
  successResponse,
  errorResponse,
  parseBody,
  getUserId,
  validateRequiredFields,
  withXRay,
  XRayTracer,
  withEnhancedXRay,
  AWSXRay, // Export for advanced usage
};
