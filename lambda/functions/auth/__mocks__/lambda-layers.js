/**
 * Mock implementation of Lambda layers for testing
 */

const mockDocClient = {
  send: jest.fn(),
};

const Logger = jest.fn().mockImplementation(() => ({
  info: jest.fn(),
  error: jest.fn(),
  warn: jest.fn(),
  debug: jest.fn(),
}));

const parseBody = jest.fn((event) => JSON.parse(event.body));

const validateRequiredFields = jest.fn((obj, fields) => {
  const missing = fields.filter(f => !obj[f]);
  if (missing.length > 0) throw new Error(`Missing required fields: ${missing.join(', ')}`);
});

const successResponse = jest.fn((data, statusCode = 200) => ({
  statusCode,
  headers: {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Credentials': true,
  },
  body: JSON.stringify({ success: true, data }),
}));

const errorResponse = jest.fn((message, statusCode = 500, errorCode = 'INTERNAL_ERROR') => ({
  statusCode,
  headers: {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Credentials': true,
  },
  body: JSON.stringify({
    success: false,
    error: { code: errorCode, message },
  }),
}));

const PutCommand = jest.fn((params) => params);

module.exports = {
  docClient: mockDocClient,
  PutCommand,
  Logger,
  parseBody,
  validateRequiredFields,
  successResponse,
  errorResponse,
};
