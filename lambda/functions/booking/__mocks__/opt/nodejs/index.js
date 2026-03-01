/**
 * Mock for Lambda layer modules
 */

const { v4: uuidv4 } = require('uuid');

// Mock DynamoDB Document Client
const docClient = {
  send: jest.fn(),
};

// Mock DynamoDB Commands
class GetCommand {
  constructor(params) {
    this.params = params;
  }
}

class PutCommand {
  constructor(params) {
    this.params = params;
  }
}

class UpdateCommand {
  constructor(params) {
    this.params = params;
  }
}

class DeleteCommand {
  constructor(params) {
    this.params = params;
  }
}

class QueryCommand {
  constructor(params) {
    this.params = params;
  }
}

class ScanCommand {
  constructor(params) {
    this.params = params;
  }
}

// Mock Logger
class Logger {
  constructor(context) {
    this.requestId = context?.requestId || uuidv4();
    this.functionName = context?.functionName || 'unknown';
  }

  log(level, message, metadata = {}) {
    // Silent in tests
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

// Mock response builders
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

function successResponse(data, statusCode = 200) {
  return buildResponse(statusCode, {
    success: true,
    data,
  });
}

function errorResponse(message, statusCode = 500, errorCode = 'INTERNAL_ERROR') {
  return buildResponse(statusCode, {
    success: false,
    error: {
      code: errorCode,
      message,
    },
  });
}

// Mock parseBody
function parseBody(event) {
  try {
    return event.body ? JSON.parse(event.body) : {};
  } catch (error) {
    throw new Error('Invalid JSON in request body');
  }
}

// Mock getUserId
function getUserId(event) {
  return event.requestContext?.authorizer?.claims?.sub || null;
}

// Mock validateRequiredFields
function validateRequiredFields(obj, requiredFields) {
  const missingFields = requiredFields.filter(field => !(field in obj) || obj[field] === null || obj[field] === undefined);
  if (missingFields.length > 0) {
    throw new Error(`Missing required fields: ${missingFields.join(', ')}`);
  }
}

module.exports = {
  // Clients
  docClient,
  
  // Commands
  GetCommand,
  PutCommand,
  UpdateCommand,
  DeleteCommand,
  QueryCommand,
  ScanCommand,
  
  // Utilities
  Logger,
  buildResponse,
  successResponse,
  errorResponse,
  parseBody,
  getUserId,
  validateRequiredFields,
};
