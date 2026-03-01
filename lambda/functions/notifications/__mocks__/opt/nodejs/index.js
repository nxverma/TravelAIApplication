module.exports = {
  docClient: {
    send: jest.fn(),
  },
  snsClient: {
    send: jest.fn(),
  },
  sesClient: {
    send: jest.fn(),
  },
  GetCommand: jest.fn((params) => params),
  PutCommand: jest.fn((params) => params),
  UpdateCommand: jest.fn((params) => params),
  PublishCommand: jest.fn((params) => params),
  SendTemplatedEmailCommand: jest.fn((params) => params),
  Logger: jest.fn().mockImplementation(() => ({
    info: jest.fn(),
    error: jest.fn(),
    warn: jest.fn(),
    debug: jest.fn(),
  })),
  parseBody: jest.fn((event) => JSON.parse(event.body)),
  validateRequiredFields: jest.fn((obj, fields) => {
    const missing = fields.filter(f => !(f in obj));
    if (missing.length > 0) {
      throw new Error(`Missing required fields: ${missing.join(', ')}`);
    }
  }),
  getUserId: jest.fn((event) => event.requestContext?.authorizer?.claims?.sub),
  successResponse: jest.fn((data, statusCode = 200) => ({
    statusCode,
    body: JSON.stringify({ success: true, data }),
  })),
  errorResponse: jest.fn((message, statusCode = 500, errorCode = 'ERROR') => ({
    statusCode,
    body: JSON.stringify({ success: false, error: { code: errorCode, message } }),
  })),
};
