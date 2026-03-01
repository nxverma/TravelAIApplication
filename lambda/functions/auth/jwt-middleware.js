/**
 * JWT Token Validation Middleware
 * 
 * Validates JWT tokens issued by AWS Cognito
 * - Verifies token signature using Cognito JWKS
 * - Checks token expiration
 * - Extracts and validates user claims
 * 
 * Usage:
 *   const { validateToken } = require('./jwt-middleware');
 *   const claims = await validateToken(token, userPoolId, region);
 */

const https = require('https');
const crypto = require('crypto');
const { Logger, errorResponse } = require('/opt/nodejs/index');

// Cache for JWKS (JSON Web Key Set)
let jwksCache = null;
let jwksCacheExpiry = 0;
const JWKS_CACHE_TTL = 3600000; // 1 hour in milliseconds

/**
 * Validate JWT token from Cognito
 * 
 * @param {string} token - JWT token to validate
 * @param {string} userPoolId - Cognito User Pool ID
 * @param {string} region - AWS region
 * @returns {Promise<object>} - Decoded token claims
 * @throws {Error} - If token is invalid
 */
async function validateToken(token, userPoolId, region = 'us-east-1') {
  if (!token) {
    throw new Error('Token is required');
  }

  if (!userPoolId) {
    throw new Error('User Pool ID is required');
  }

  // Parse token structure
  const tokenParts = token.split('.');
  if (tokenParts.length !== 3) {
    throw new Error('Invalid token format');
  }

  // Decode header and payload
  const header = JSON.parse(base64UrlDecode(tokenParts[0]));
  const payload = JSON.parse(base64UrlDecode(tokenParts[1]));
  const signature = tokenParts[2];

  // Validate token expiration
  const currentTime = Math.floor(Date.now() / 1000);
  if (payload.exp && payload.exp < currentTime) {
    throw new Error('Token has expired');
  }

  // Validate token not used before its time
  if (payload.nbf && payload.nbf > currentTime) {
    throw new Error('Token not yet valid');
  }

  // Validate issuer
  const expectedIssuer = `https://cognito-idp.${region}.amazonaws.com/${userPoolId}`;
  if (payload.iss !== expectedIssuer) {
    throw new Error('Invalid token issuer');
  }

  // Validate token use (should be 'access' or 'id')
  if (!payload.token_use || !['access', 'id'].includes(payload.token_use)) {
    throw new Error('Invalid token use');
  }

  // Get JWKS and verify signature
  const jwks = await getJWKS(userPoolId, region);
  const key = findMatchingKey(jwks, header.kid);
  
  if (!key) {
    throw new Error('No matching key found in JWKS');
  }

  // Verify signature
  const isValid = verifySignature(tokenParts[0], tokenParts[1], signature, key);
  if (!isValid) {
    throw new Error('Invalid token signature');
  }

  return payload;
}

/**
 * Middleware wrapper for Lambda functions
 * Extracts token from Authorization header and validates it
 * 
 * @param {object} event - Lambda event object
 * @param {object} context - Lambda context object
 * @param {string} userPoolId - Cognito User Pool ID
 * @param {string} region - AWS region
 * @returns {Promise<object>} - { claims, userId } or error response
 */
async function authMiddleware(event, context, userPoolId, region = 'us-east-1') {
  const logger = new Logger(context);
  
  try {
    // Extract token from Authorization header
    const authHeader = event.headers?.Authorization || event.headers?.authorization;
    
    if (!authHeader) {
      logger.warn('Missing Authorization header');
      return errorResponse('Missing Authorization header', 401, 'UNAUTHORIZED');
    }

    // Extract Bearer token
    const tokenMatch = authHeader.match(/^Bearer\s+(.+)$/i);
    if (!tokenMatch) {
      logger.warn('Invalid Authorization header format');
      return errorResponse('Invalid Authorization header format. Expected: Bearer <token>', 401, 'INVALID_AUTH_HEADER');
    }

    const token = tokenMatch[1];

    // Validate token
    logger.info('Validating JWT token');
    const claims = await validateToken(token, userPoolId, region);
    
    // Extract user ID from claims
    const userId = claims.sub;
    if (!userId) {
      logger.error('Token missing sub claim');
      return errorResponse('Invalid token: missing user ID', 401, 'INVALID_TOKEN');
    }

    logger.info('Token validated successfully', { userId });

    return {
      success: true,
      claims,
      userId,
    };

  } catch (error) {
    logger.error('Token validation failed', { error: error.message });

    // Map specific errors to appropriate responses
    if (error.message.includes('expired')) {
      return errorResponse('Token has expired', 401, 'TOKEN_EXPIRED');
    }

    if (error.message.includes('Invalid token format')) {
      return errorResponse('Invalid token format', 401, 'INVALID_TOKEN_FORMAT');
    }

    if (error.message.includes('Invalid token signature')) {
      return errorResponse('Invalid token signature', 401, 'INVALID_SIGNATURE');
    }

    if (error.message.includes('Invalid token issuer')) {
      return errorResponse('Invalid token issuer', 401, 'INVALID_ISSUER');
    }

    return errorResponse('Token validation failed', 401, 'UNAUTHORIZED');
  }
}

/**
 * Get JWKS (JSON Web Key Set) from Cognito
 * Uses caching to avoid repeated requests
 */
async function getJWKS(userPoolId, region) {
  const now = Date.now();
  
  // Return cached JWKS if still valid
  if (jwksCache && jwksCacheExpiry > now) {
    return jwksCache;
  }

  // Fetch JWKS from Cognito
  const jwksUrl = `https://cognito-idp.${region}.amazonaws.com/${userPoolId}/.well-known/jwks.json`;
  
  const jwks = await new Promise((resolve, reject) => {
    https.get(jwksUrl, (res) => {
      let data = '';
      
      res.on('data', (chunk) => {
        data += chunk;
      });
      
      res.on('end', () => {
        if (res.statusCode === 200) {
          try {
            const parsed = JSON.parse(data);
            resolve(parsed);
          } catch (error) {
            reject(new Error('Failed to parse JWKS response'));
          }
        } else {
          reject(new Error(`Failed to fetch JWKS: ${res.statusCode}`));
        }
      });
    }).on('error', (error) => {
      reject(new Error(`Failed to fetch JWKS: ${error.message}`));
    });
  });

  // Cache JWKS
  jwksCache = jwks;
  jwksCacheExpiry = now + JWKS_CACHE_TTL;

  return jwks;
}

/**
 * Find matching key in JWKS by key ID
 */
function findMatchingKey(jwks, kid) {
  if (!jwks.keys || !Array.isArray(jwks.keys)) {
    return null;
  }

  return jwks.keys.find(key => key.kid === kid);
}

/**
 * Verify JWT signature using RSA public key
 */
function verifySignature(header, payload, signature, key) {
  try {
    // Construct public key from JWK
    const publicKey = jwkToPem(key);
    
    // Create verifier
    const verifier = crypto.createVerify('RSA-SHA256');
    verifier.update(`${header}.${payload}`);
    
    // Verify signature
    const signatureBuffer = base64UrlDecodeToBuffer(signature);
    return verifier.verify(publicKey, signatureBuffer);
  } catch (error) {
    console.error('Signature verification error:', error);
    return false;
  }
}

/**
 * Convert JWK to PEM format
 */
function jwkToPem(key) {
  if (key.kty !== 'RSA') {
    throw new Error('Only RSA keys are supported');
  }

  // Decode modulus and exponent
  const modulus = base64UrlDecodeToBuffer(key.n);
  const exponent = base64UrlDecodeToBuffer(key.e);

  // Create public key object
  const publicKey = crypto.createPublicKey({
    key: {
      kty: 'RSA',
      n: key.n,
      e: key.e,
    },
    format: 'jwk',
  });

  // Export as PEM
  return publicKey.export({
    type: 'spki',
    format: 'pem',
  });
}

/**
 * Base64 URL decode to string
 */
function base64UrlDecode(str) {
  // Replace URL-safe characters
  let base64 = str.replace(/-/g, '+').replace(/_/g, '/');
  
  // Add padding if needed
  while (base64.length % 4 !== 0) {
    base64 += '=';
  }
  
  // Decode from base64
  return Buffer.from(base64, 'base64').toString('utf8');
}

/**
 * Base64 URL decode to buffer
 */
function base64UrlDecodeToBuffer(str) {
  // Replace URL-safe characters
  let base64 = str.replace(/-/g, '+').replace(/_/g, '/');
  
  // Add padding if needed
  while (base64.length % 4 !== 0) {
    base64 += '=';
  }
  
  // Decode from base64
  return Buffer.from(base64, 'base64');
}

module.exports = {
  validateToken,
  authMiddleware,
};
