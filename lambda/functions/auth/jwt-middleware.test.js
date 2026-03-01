/**
 * Unit tests for JWT Token Validation Middleware
 */

const { validateToken, authMiddleware } = require('./jwt-middleware');
const crypto = require('crypto');

// Mock the common-utils layer
jest.mock('/opt/nodejs/index', () => ({
  Logger: jest.fn().mockImplementation(() => ({
    info: jest.fn(),
    error: jest.fn(),
    warn: jest.fn(),
    debug: jest.fn(),
  })),
  errorResponse: jest.fn((message, statusCode, errorCode) => ({
    statusCode,
    body: JSON.stringify({
      success: false,
      error: { code: errorCode, message },
    }),
  })),
}));

// Mock https module
jest.mock('https', () => ({
  get: jest.fn(),
}));

const https = require('https');

describe('JWT Middleware', () => {
  const mockUserPoolId = 'us-east-1_TestPool123';
  const mockRegion = 'us-east-1';
  const mockContext = {
    requestId: 'test-request-id',
    functionName: 'test-function',
  };

  // Generate RSA key pair for testing
  let publicKey, privateKey;
  
  beforeAll(() => {
    const { publicKey: pubKey, privateKey: privKey } = crypto.generateKeyPairSync('rsa', {
      modulusLength: 2048,
      publicKeyEncoding: { type: 'spki', format: 'pem' },
      privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
    });
    publicKey = pubKey;
    privateKey = privKey;
  });

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('validateToken', () => {
    test('should throw error if token is missing', async () => {
      await expect(validateToken(null, mockUserPoolId, mockRegion))
        .rejects.toThrow('Token is required');
    });

    test('should throw error if user pool ID is missing', async () => {
      await expect(validateToken('some-token', null, mockRegion))
        .rejects.toThrow('User Pool ID is required');
    });

    test('should throw error for invalid token format', async () => {
      await expect(validateToken('invalid.token', mockUserPoolId, mockRegion))
        .rejects.toThrow('Invalid token format');
    });

    test('should throw error for expired token', async () => {
      const expiredToken = createMockToken({
        exp: Math.floor(Date.now() / 1000) - 3600, // Expired 1 hour ago
        iss: `https://cognito-idp.${mockRegion}.amazonaws.com/${mockUserPoolId}`,
        token_use: 'access',
        sub: 'user-123',
      });

      await expect(validateToken(expiredToken, mockUserPoolId, mockRegion))
        .rejects.toThrow('Token has expired');
    });

    test('should throw error for token not yet valid', async () => {
      const futureToken = createMockToken({
        exp: Math.floor(Date.now() / 1000) + 3600,
        nbf: Math.floor(Date.now() / 1000) + 1800, // Valid in 30 minutes
        iss: `https://cognito-idp.${mockRegion}.amazonaws.com/${mockUserPoolId}`,
        token_use: 'access',
        sub: 'user-123',
      });

      await expect(validateToken(futureToken, mockUserPoolId, mockRegion))
        .rejects.toThrow('Token not yet valid');
    });

    test('should throw error for invalid issuer', async () => {
      const invalidIssuerToken = createMockToken({
        exp: Math.floor(Date.now() / 1000) + 3600,
        iss: 'https://invalid-issuer.com',
        token_use: 'access',
        sub: 'user-123',
      });

      await expect(validateToken(invalidIssuerToken, mockUserPoolId, mockRegion))
        .rejects.toThrow('Invalid token issuer');
    });

    test('should throw error for invalid token use', async () => {
      const invalidUseToken = createMockToken({
        exp: Math.floor(Date.now() / 1000) + 3600,
        iss: `https://cognito-idp.${mockRegion}.amazonaws.com/${mockUserPoolId}`,
        token_use: 'invalid',
        sub: 'user-123',
      });

      await expect(validateToken(invalidUseToken, mockUserPoolId, mockRegion))
        .rejects.toThrow('Invalid token use');
    });

    test('should validate token with correct signature', async () => {
      // Mock JWKS response
      const jwk = publicKeyToJWK(publicKey, 'test-kid');
      mockJWKSResponse(jwk);

      const validToken = createSignedToken({
        exp: Math.floor(Date.now() / 1000) + 3600,
        iss: `https://cognito-idp.${mockRegion}.amazonaws.com/${mockUserPoolId}`,
        token_use: 'access',
        sub: 'user-123',
        username: 'testuser@example.com',
      }, privateKey, 'test-kid');

      const claims = await validateToken(validToken, mockUserPoolId, mockRegion);

      expect(claims).toBeDefined();
      expect(claims.sub).toBe('user-123');
      expect(claims.username).toBe('testuser@example.com');
      expect(claims.token_use).toBe('access');
    });

    test('should validate ID token', async () => {
      const jwk = publicKeyToJWK(publicKey, 'test-kid');
      mockJWKSResponse(jwk);

      const validToken = createSignedToken({
        exp: Math.floor(Date.now() / 1000) + 3600,
        iss: `https://cognito-idp.${mockRegion}.amazonaws.com/${mockUserPoolId}`,
        token_use: 'id',
        sub: 'user-456',
        email: 'user@example.com',
      }, privateKey, 'test-kid');

      const claims = await validateToken(validToken, mockUserPoolId, mockRegion);

      expect(claims).toBeDefined();
      expect(claims.sub).toBe('user-456');
      expect(claims.token_use).toBe('id');
      expect(claims.email).toBe('user@example.com');
    });
  });

  describe('authMiddleware', () => {
    test('should return error if Authorization header is missing', async () => {
      const event = {
        headers: {},
      };

      const result = await authMiddleware(event, mockContext, mockUserPoolId, mockRegion);

      expect(result.statusCode).toBe(401);
      const body = JSON.parse(result.body);
      expect(body.error.code).toBe('UNAUTHORIZED');
    });

    test('should return error for invalid Authorization header format', async () => {
      const event = {
        headers: {
          Authorization: 'InvalidFormat token123',
        },
      };

      const result = await authMiddleware(event, mockContext, mockUserPoolId, mockRegion);

      expect(result.statusCode).toBe(401);
      const body = JSON.parse(result.body);
      expect(body.error.code).toBe('INVALID_AUTH_HEADER');
    });

    test('should return error for expired token', async () => {
      const expiredToken = createMockToken({
        exp: Math.floor(Date.now() / 1000) - 3600,
        iss: `https://cognito-idp.${mockRegion}.amazonaws.com/${mockUserPoolId}`,
        token_use: 'access',
        sub: 'user-123',
      });

      const event = {
        headers: {
          Authorization: `Bearer ${expiredToken}`,
        },
      };

      const result = await authMiddleware(event, mockContext, mockUserPoolId, mockRegion);

      expect(result.statusCode).toBe(401);
      const body = JSON.parse(result.body);
      expect(body.error.code).toBe('TOKEN_EXPIRED');
    });

    test('should successfully validate token and return claims', async () => {
      const jwk = publicKeyToJWK(publicKey, 'test-kid');
      mockJWKSResponse(jwk);

      const validToken = createSignedToken({
        exp: Math.floor(Date.now() / 1000) + 3600,
        iss: `https://cognito-idp.${mockRegion}.amazonaws.com/${mockUserPoolId}`,
        token_use: 'access',
        sub: 'user-123',
        username: 'testuser@example.com',
      }, privateKey, 'test-kid');

      const event = {
        headers: {
          Authorization: `Bearer ${validToken}`,
        },
      };

      const result = await authMiddleware(event, mockContext, mockUserPoolId, mockRegion);

      expect(result.success).toBe(true);
      expect(result.userId).toBe('user-123');
      expect(result.claims.username).toBe('testuser@example.com');
    });

    test('should handle lowercase authorization header', async () => {
      const jwk = publicKeyToJWK(publicKey, 'test-kid');
      mockJWKSResponse(jwk);

      const validToken = createSignedToken({
        exp: Math.floor(Date.now() / 1000) + 3600,
        iss: `https://cognito-idp.${mockRegion}.amazonaws.com/${mockUserPoolId}`,
        token_use: 'access',
        sub: 'user-456',
      }, privateKey, 'test-kid');

      const event = {
        headers: {
          authorization: `bearer ${validToken}`, // lowercase
        },
      };

      const result = await authMiddleware(event, mockContext, mockUserPoolId, mockRegion);

      expect(result.success).toBe(true);
      expect(result.userId).toBe('user-456');
    });

    test('should return error if token missing sub claim', async () => {
      const jwk = publicKeyToJWK(publicKey, 'test-kid');
      mockJWKSResponse(jwk);

      const tokenWithoutSub = createSignedToken({
        exp: Math.floor(Date.now() / 1000) + 3600,
        iss: `https://cognito-idp.${mockRegion}.amazonaws.com/${mockUserPoolId}`,
        token_use: 'access',
        // Missing sub claim
      }, privateKey, 'test-kid');

      const event = {
        headers: {
          Authorization: `Bearer ${tokenWithoutSub}`,
        },
      };

      const result = await authMiddleware(event, mockContext, mockUserPoolId, mockRegion);

      expect(result.statusCode).toBe(401);
      const body = JSON.parse(result.body);
      expect(body.error.code).toBe('INVALID_TOKEN');
    });
  });

  describe('JWKS Fetching and Caching', () => {
    test('should handle missing kid in token header', async () => {
      const jwk = publicKeyToJWK(publicKey, 'test-kid');
      mockJWKSResponse(jwk);

      // Create token with different kid
      const tokenWithWrongKid = createSignedToken({
        exp: Math.floor(Date.now() / 1000) + 3600,
        iss: `https://cognito-idp.${mockRegion}.amazonaws.com/${mockUserPoolId}`,
        token_use: 'access',
        sub: 'user-123',
      }, privateKey, 'wrong-kid');

      await expect(validateToken(tokenWithWrongKid, mockUserPoolId, mockRegion))
        .rejects.toThrow('No matching key found in JWKS');
    });

    test('should handle invalid signature', async () => {
      const jwk = publicKeyToJWK(publicKey, 'test-kid');
      mockJWKSResponse(jwk);

      // Create a token with invalid signature
      const header = { alg: 'RS256', kid: 'test-kid', typ: 'JWT' };
      const payload = {
        exp: Math.floor(Date.now() / 1000) + 3600,
        iss: `https://cognito-idp.${mockRegion}.amazonaws.com/${mockUserPoolId}`,
        token_use: 'access',
        sub: 'user-123',
      };
      const encodedHeader = base64UrlEncode(JSON.stringify(header));
      const encodedPayload = base64UrlEncode(JSON.stringify(payload));
      const invalidSignature = 'invalid-signature';
      
      const invalidToken = `${encodedHeader}.${encodedPayload}.${invalidSignature}`;

      await expect(validateToken(invalidToken, mockUserPoolId, mockRegion))
        .rejects.toThrow('Invalid token signature');
    });

    test('should return error for invalid token signature in middleware', async () => {
      const jwk = publicKeyToJWK(publicKey, 'test-kid');
      mockJWKSResponse(jwk);

      const header = { alg: 'RS256', kid: 'test-kid', typ: 'JWT' };
      const payload = {
        exp: Math.floor(Date.now() / 1000) + 3600,
        iss: `https://cognito-idp.${mockRegion}.amazonaws.com/${mockUserPoolId}`,
        token_use: 'access',
        sub: 'user-123',
      };
      const encodedHeader = base64UrlEncode(JSON.stringify(header));
      const encodedPayload = base64UrlEncode(JSON.stringify(payload));
      const invalidSignature = 'invalid-signature';
      
      const invalidToken = `${encodedHeader}.${encodedPayload}.${invalidSignature}`;

      const event = {
        headers: {
          Authorization: `Bearer ${invalidToken}`,
        },
      };

      const result = await authMiddleware(event, mockContext, mockUserPoolId, mockRegion);

      expect(result.statusCode).toBe(401);
      const body = JSON.parse(result.body);
      expect(body.error.code).toBe('INVALID_SIGNATURE');
    });

    test('should return error for invalid token issuer in middleware', async () => {
      const jwk = publicKeyToJWK(publicKey, 'test-kid');
      mockJWKSResponse(jwk);

      const tokenWithInvalidIssuer = createSignedToken({
        exp: Math.floor(Date.now() / 1000) + 3600,
        iss: 'https://invalid-issuer.com',
        token_use: 'access',
        sub: 'user-123',
      }, privateKey, 'test-kid');

      const event = {
        headers: {
          Authorization: `Bearer ${tokenWithInvalidIssuer}`,
        },
      };

      const result = await authMiddleware(event, mockContext, mockUserPoolId, mockRegion);

      expect(result.statusCode).toBe(401);
      const body = JSON.parse(result.body);
      expect(body.error.code).toBe('INVALID_ISSUER');
    });

    test('should return error for invalid token format in middleware', async () => {
      const event = {
        headers: {
          Authorization: 'Bearer invalid.token',
        },
      };

      const result = await authMiddleware(event, mockContext, mockUserPoolId, mockRegion);

      expect(result.statusCode).toBe(401);
      const body = JSON.parse(result.body);
      expect(body.error.code).toBe('INVALID_TOKEN_FORMAT');
    });
  });
});

// Helper functions for testing

function createMockToken(payload) {
  const header = { alg: 'RS256', kid: 'test-kid', typ: 'JWT' };
  const encodedHeader = base64UrlEncode(JSON.stringify(header));
  const encodedPayload = base64UrlEncode(JSON.stringify(payload));
  const signature = 'mock-signature';
  return `${encodedHeader}.${encodedPayload}.${signature}`;
}

function createSignedToken(payload, privateKey, kid) {
  const header = { alg: 'RS256', kid, typ: 'JWT' };
  const encodedHeader = base64UrlEncode(JSON.stringify(header));
  const encodedPayload = base64UrlEncode(JSON.stringify(payload));
  
  const sign = crypto.createSign('RSA-SHA256');
  sign.update(`${encodedHeader}.${encodedPayload}`);
  const signature = sign.sign(privateKey);
  const encodedSignature = base64UrlEncode(signature);
  
  return `${encodedHeader}.${encodedPayload}.${encodedSignature}`;
}

function base64UrlEncode(data) {
  const buffer = Buffer.isBuffer(data) ? data : Buffer.from(data, 'utf8');
  return buffer.toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=/g, '');
}

function publicKeyToJWK(publicKeyPem, kid) {
  const publicKeyObj = crypto.createPublicKey(publicKeyPem);
  const jwk = publicKeyObj.export({ format: 'jwk' });
  
  return {
    kid,
    kty: jwk.kty,
    n: jwk.n,
    e: jwk.e,
    alg: 'RS256',
    use: 'sig',
  };
}

function mockJWKSResponse(jwk) {
  https.get.mockImplementation((url, callback) => {
    const mockResponse = {
      statusCode: 200,
      on: jest.fn((event, handler) => {
        if (event === 'data') {
          handler(JSON.stringify({ keys: [jwk] }));
        }
        if (event === 'end') {
          handler();
        }
        return mockResponse;
      }),
    };

    callback(mockResponse);

    return {
      on: jest.fn(),
    };
  });
}
