# Travel AI Application - Security Best Practices

## Table of Contents

1. [Overview](#1-overview)
2. [Authentication and Authorization](#2-authentication-and-authorization)
3. [Data Protection](#3-data-protection)
4. [API Security](#4-api-security)
5. [AWS Security Services](#5-aws-security-services)
6. [Secrets Management](#6-secrets-management)
7. [Network Security](#7-network-security)
8. [Lambda Function Security](#8-lambda-function-security)
9. [DynamoDB Security](#9-dynamodb-security)
10. [S3 Bucket Security](#10-s3-bucket-security)
11. [Cognito Security Configuration](#11-cognito-security-configuration)
12. [Logging and Monitoring for Security](#12-logging-and-monitoring-for-security)
13. [Incident Response Procedures](#13-incident-response-procedures)
14. [Compliance Considerations](#14-compliance-considerations)
15. [Security Testing and Auditing](#15-security-testing-and-auditing)
16. [Developer Security Guidelines](#16-developer-security-guidelines)
17. [Production Security Checklist](#17-production-security-checklist)

---

## 1. Overview

The Travel AI Application handles sensitive user data including personal information, payment details, and travel bookings. This document outlines comprehensive security best practices for developers, operations teams, and security auditors.

### 1.1 Security Principles

- **Defense in Depth**: Multiple layers of security controls
- **Least Privilege**: Minimal permissions for all resources
- **Zero Trust**: Verify every request, never assume trust
- **Encryption Everywhere**: Data encrypted at rest and in transit
- **Audit Everything**: Comprehensive logging and monitoring
- **Fail Securely**: Secure defaults and graceful failure handling

### 1.2 Threat Model

**Assets to Protect:**
- User credentials and personal information
- Payment card data (PCI DSS scope)
- Travel booking details and itineraries
- API keys and secrets
- AI model prompts and responses

**Threat Actors:**
- External attackers (credential stuffing, SQL injection, DDoS)
- Malicious insiders (unauthorized data access)
- Compromised third-party services

**Attack Vectors:**
- API abuse and injection attacks
- Authentication bypass attempts
- Data exfiltration
- Denial of service attacks
- Supply chain attacks

---

## 2. Authentication and Authorization

### 2.1 AWS Cognito Configuration

**User Pool Settings:**
```typescript
// Strong password policy
passwordPolicy: {
  minLength: 8,
  requireLowercase: true,
  requireUppercase: true,
  requireDigits: true,
  requireSymbols: true,
  tempPasswordValidity: Duration.days(3)
}

// MFA configuration
mfa: Mfa.OPTIONAL,
mfaSecondFactor: {
  sms: true,
  otp: true  // Time-based one-time password
}
```

**Best Practices:**
- ✅ Enable MFA for all users (mandatory for admin accounts)
- ✅ Use email verification for new accounts
- ✅ Implement account lockout after 5 failed login attempts
- ✅ Set short token expiration times (1 hour for access tokens)
- ✅ Use refresh tokens with 30-day maximum validity
- ✅ Enable advanced security features (compromised credentials detection)
- ❌ Never store passwords in plain text
- ❌ Never log authentication tokens

### 2.2 JWT Token Management

**Token Security:**
```javascript
// Token validation middleware
const validateToken = async (token) => {
  // Verify signature
  const decoded = jwt.verify(token, publicKey, {
    algorithms: ['RS256'],
    issuer: `https://cognito-idp.${region}.amazonaws.com/${userPoolId}`,
    audience: clientId
  });
  
  // Check expiration
  if (decoded.exp < Date.now() / 1000) {
    throw new Error('Token expired');
  }
  
  // Verify token hasn't been revoked
  await checkTokenRevocation(decoded.jti);
  
  return decoded;
};
```

**Best Practices:**
- ✅ Store tokens in memory (not localStorage for sensitive apps)
- ✅ Use httpOnly cookies for web applications
- ✅ Implement token refresh before expiration
- ✅ Revoke tokens on logout
- ✅ Validate token signature, issuer, and audience
- ✅ Check token revocation list for critical operations
- ❌ Never expose tokens in URLs or logs
- ❌ Never share tokens between users

### 2.3 Authorization Patterns

**Role-Based Access Control (RBAC):**
```javascript
// Define user roles
const ROLES = {
  USER: 'user',
  PREMIUM_USER: 'premium_user',
  ADMIN: 'admin'
};

// Permission checks
const hasPermission = (user, resource, action) => {
  const permissions = {
    user: ['read:own_bookings', 'create:bookings'],
    premium_user: ['read:own_bookings', 'create:bookings', 'access:premium_features'],
    admin: ['read:all_bookings', 'create:bookings', 'delete:bookings', 'manage:users']
  };
  
  return permissions[user.role]?.includes(`${action}:${resource}`);
};
```

**Best Practices:**
- ✅ Implement least privilege access
- ✅ Validate permissions on every API request
- ✅ Use IAM roles for service-to-service authentication
- ✅ Separate read and write permissions
- ✅ Audit permission changes
- ❌ Never trust client-side authorization checks
- ❌ Never hardcode admin credentials

---

## 3. Data Protection

### 3.1 Encryption at Rest

**DynamoDB Encryption:**
```typescript
// All tables use AWS-managed encryption
encryption: TableEncryption.AWS_MANAGED

// For sensitive data, use customer-managed keys
encryption: TableEncryption.CUSTOMER_MANAGED,
encryptionKey: kmsKey
```

**S3 Encryption:**
```typescript
// Server-side encryption for all buckets
encryption: BucketEncryption.S3_MANAGED

// For PCI DSS compliance, use KMS
encryption: BucketEncryption.KMS_MANAGED,
encryptionKey: kmsKey
```

**Best Practices:**
- ✅ Enable encryption for all data stores
- ✅ Use AWS KMS for key management
- ✅ Rotate encryption keys annually
- ✅ Use separate keys for different environments
- ✅ Enable point-in-time recovery for DynamoDB
- ✅ Enable versioning for S3 buckets
- ❌ Never store encryption keys in code
- ❌ Never disable encryption to improve performance

### 3.2 Encryption in Transit

**TLS Configuration:**
```typescript
// API Gateway requires TLS 1.2+
securityPolicy: SecurityPolicy.TLS_1_2

// CloudFront SSL/TLS settings
viewerProtocolPolicy: ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
minimumProtocolVersion: SecurityPolicyProtocol.TLS_V1_2_2021
```

**Best Practices:**
- ✅ Enforce HTTPS for all API endpoints
- ✅ Use TLS 1.2 or higher
- ✅ Implement certificate pinning for mobile apps
- ✅ Use AWS Certificate Manager for SSL certificates
- ✅ Enable HTTP Strict Transport Security (HSTS)
- ❌ Never allow unencrypted HTTP traffic
- ❌ Never use self-signed certificates in production

### 3.3 Data Classification and Handling

**Data Classification Levels:**

| Level | Examples | Encryption | Access Control | Retention |
|-------|----------|------------|----------------|-----------|
| **Public** | Marketing content | Optional | Public read | Indefinite |
| **Internal** | Travel data, recommendations | Required | Authenticated users | 7 years |
| **Confidential** | User profiles, preferences | Required | Owner + authorized services | 7 years |
| **Restricted** | Payment data, credentials | Required + KMS | Minimal access, audited | PCI DSS requirements |

**Sensitive Data Handling:**
```javascript
// Mask sensitive data in logs
const maskPII = (data) => {
  return {
    ...data,
    email: data.email?.replace(/(.{2}).*(@.*)/, '$1***$2'),
    phone: data.phone?.replace(/(\d{3})\d{4}(\d{3})/, '$1****$2'),
    cardNumber: data.cardNumber?.replace(/\d{12}(\d{4})/, '************$1')
  };
};

// Log safely
console.log('User data:', maskPII(userData));
```

**Best Practices:**
- ✅ Classify all data according to sensitivity
- ✅ Mask PII in logs and error messages
- ✅ Implement data retention policies
- ✅ Use tokenization for payment card data
- ✅ Anonymize data for analytics
- ❌ Never log credit card numbers or passwords
- ❌ Never store sensitive data longer than necessary

---

## 4. API Security

### 4.1 Rate Limiting

**API Gateway Throttling:**
```typescript
// Per-user rate limits
throttle: {
  rateLimit: 100,      // requests per second
  burstLimit: 200      // maximum concurrent requests
}

// Per-endpoint limits
'/search': { rateLimit: 50, burstLimit: 100 },
'/bookings': { rateLimit: 10, burstLimit: 20 }
```

**Best Practices:**
- ✅ Implement rate limiting on all public endpoints
- ✅ Use different limits for authenticated vs. unauthenticated users
- ✅ Set stricter limits for expensive operations (AI, search)
- ✅ Return 429 status code with Retry-After header
- ✅ Monitor rate limit violations
- ❌ Never allow unlimited API requests
- ❌ Never use the same rate limit for all endpoints

### 4.2 Input Validation

**Validation Strategy:**
```javascript
// Schema-based validation
const bookingSchema = {
  destination: { type: 'string', minLength: 2, maxLength: 100, required: true },
  startDate: { type: 'date', min: 'today', required: true },
  endDate: { type: 'date', min: 'startDate', required: true },
  travelers: { type: 'number', min: 1, max: 10, required: true },
  budget: { type: 'number', min: 0, max: 1000000, required: false }
};

const validateInput = (data, schema) => {
  // Validate types, ranges, formats
  // Sanitize strings (remove HTML, SQL)
  // Check for injection patterns
  return sanitizedData;
};
```

**Best Practices:**
- ✅ Validate all input on the server side
- ✅ Use allowlists instead of denylists
- ✅ Sanitize user input to prevent injection attacks
- ✅ Validate data types, lengths, and formats
- ✅ Reject requests with unexpected fields
- ✅ Use parameterized queries for database operations
- ❌ Never trust client-side validation alone
- ❌ Never execute user input as code

### 4.3 CORS Configuration

**Secure CORS Setup:**
```typescript
// Restrict origins to known domains
corsOptions: {
  allowedOrigins: [
    'https://travelai.com',
    'https://www.travelai.com',
    'https://staging.travelai.com'
  ],
  allowedMethods: ['GET', 'POST', 'PUT', 'DELETE'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  exposedHeaders: ['X-Request-Id'],
  credentials: true,
  maxAge: 3600
}
```

**Best Practices:**
- ✅ Specify exact allowed origins (no wildcards in production)
- ✅ Limit allowed HTTP methods
- ✅ Restrict allowed headers
- ✅ Set appropriate preflight cache duration
- ❌ Never use `Access-Control-Allow-Origin: *` with credentials
- ❌ Never allow all origins in production

### 4.4 API Authentication

**Request Signing:**
```javascript
// Verify request authenticity
const verifyRequest = async (request) => {
  const signature = request.headers['x-signature'];
  const timestamp = request.headers['x-timestamp'];
  
  // Check timestamp (prevent replay attacks)
  if (Math.abs(Date.now() - timestamp) > 300000) { // 5 minutes
    throw new Error('Request expired');
  }
  
  // Verify signature
  const expectedSignature = crypto
    .createHmac('sha256', apiSecret)
    .update(`${timestamp}${request.body}`)
    .digest('hex');
  
  if (signature !== expectedSignature) {
    throw new Error('Invalid signature');
  }
};
```

**Best Practices:**
- ✅ Require authentication for all non-public endpoints
- ✅ Use API Gateway authorizers
- ✅ Implement request signing for sensitive operations
- ✅ Add timestamp validation to prevent replay attacks
- ✅ Use nonces for idempotency
- ❌ Never expose internal APIs publicly
- ❌ Never use API keys in client-side code

---

## 5. AWS Security Services

### 5.1 AWS WAF (Web Application Firewall)

**WAF Rules Configuration:**
```typescript
// Core rule set
const wafRules = [
  // AWS Managed Rules
  { name: 'AWSManagedRulesCommonRuleSet', priority: 1 },
  { name: 'AWSManagedRulesKnownBadInputsRuleSet', priority: 2 },
  { name: 'AWSManagedRulesSQLiRuleSet', priority: 3 },
  { name: 'AWSManagedRulesLinuxRuleSet', priority: 4 },
  
  // Custom rules
  {
    name: 'RateLimitRule',
    priority: 10,
    action: 'block',
    rateLimit: 2000 // requests per 5 minutes per IP
  },
  {
    name: 'GeoBlockingRule',
    priority: 11,
    action: 'block',
    countries: ['CN', 'RU', 'KP'] // Example: block high-risk countries
  }
];
```

**Best Practices:**
- ✅ Enable AWS Managed Rules for common threats
- ✅ Implement rate-based rules to prevent DDoS
- ✅ Use geo-blocking for regions you don't serve
- ✅ Create custom rules for application-specific threats
- ✅ Monitor WAF logs and blocked requests
- ✅ Test WAF rules in count mode before blocking
- ❌ Never disable WAF in production
- ❌ Never ignore WAF alerts

### 5.2 AWS GuardDuty

**GuardDuty Configuration:**
```typescript
// Enable GuardDuty for threat detection
const guardDuty = new guardduty.CfnDetector(this, 'GuardDuty', {
  enable: true,
  findingPublishingFrequency: 'FIFTEEN_MINUTES'
});

// Send findings to SNS for alerting
const findings = new events.Rule(this, 'GuardDutyFindings', {
  eventPattern: {
    source: ['aws.guardduty'],
    detailType: ['GuardDuty Finding']
  },
  targets: [new targets.SnsTopic(securityAlertTopic)]
});
```

**Best Practices:**
- ✅ Enable GuardDuty in all regions
- ✅ Configure automated responses to findings
- ✅ Integrate with Security Hub for centralized view
- ✅ Review findings daily
- ✅ Tune detection based on false positives
- ❌ Never ignore high-severity findings
- ❌ Never disable GuardDuty to reduce costs

### 5.3 AWS Security Hub

**Security Hub Integration:**
```typescript
// Enable Security Hub
const securityHub = new securityhub.CfnHub(this, 'SecurityHub', {
  enableDefaultStandards: true
});

// Enable compliance standards
const standards = [
  'arn:aws:securityhub:::ruleset/cis-aws-foundations-benchmark/v/1.2.0',
  'arn:aws:securityhub:us-east-1::standards/aws-foundational-security-best-practices/v/1.0.0',
  'arn:aws:securityhub:us-east-1::standards/pci-dss/v/3.2.1'
];
```

**Best Practices:**
- ✅ Enable all relevant compliance standards
- ✅ Automate remediation for common findings
- ✅ Review security score weekly
- ✅ Integrate with ticketing system for tracking
- ✅ Export findings to SIEM for analysis
- ❌ Never suppress findings without documentation
- ❌ Never ignore compliance failures


---

## 6. Secrets Management

### 6.1 AWS Secrets Manager

**Secret Storage:**
```typescript
// Store API keys securely
const apiSecret = new secretsmanager.Secret(this, 'ApiSecret', {
  secretName: `travel-ai/api-key/${stage}`,
  description: 'External API credentials',
  generateSecretString: {
    secretStringTemplate: JSON.stringify({ provider: 'example' }),
    generateStringKey: 'apiKey',
    excludePunctuation: true
  },
  removalPolicy: stage === 'prod' ? RemovalPolicy.RETAIN : RemovalPolicy.DESTROY
});

// Automatic rotation
apiSecret.addRotationSchedule('RotationSchedule', {
  automaticallyAfter: Duration.days(30)
});
```

**Accessing Secrets in Lambda:**
```javascript
const AWS = require('aws-sdk');
const secretsManager = new AWS.SecretsManager();

// Cache secrets to reduce API calls
let cachedSecret = null;
let cacheExpiry = 0;

const getSecret = async (secretName) => {
  // Return cached secret if still valid
  if (cachedSecret && Date.now() < cacheExpiry) {
    return cachedSecret;
  }
  
  const data = await secretsManager.getSecretValue({ SecretId: secretName }).promise();
  cachedSecret = JSON.parse(data.SecretString);
  cacheExpiry = Date.now() + (5 * 60 * 1000); // Cache for 5 minutes
  
  return cachedSecret;
};
```

**Best Practices:**
- ✅ Store all secrets in Secrets Manager (never in code)
- ✅ Enable automatic rotation for credentials
- ✅ Use separate secrets for each environment
- ✅ Grant least privilege access to secrets
- ✅ Cache secrets in Lambda to reduce costs
- ✅ Audit secret access with CloudTrail
- ❌ Never commit secrets to version control
- ❌ Never log secret values
- ❌ Never share secrets between environments

### 6.2 AWS KMS (Key Management Service)

**Key Management:**
```typescript
// Create customer-managed key
const kmsKey = new kms.Key(this, 'EncryptionKey', {
  description: 'Travel AI data encryption key',
  enableKeyRotation: true,
  removalPolicy: RemovalPolicy.RETAIN,
  policy: new iam.PolicyDocument({
    statements: [
      new iam.PolicyStatement({
        sid: 'Enable IAM User Permissions',
        effect: iam.Effect.ALLOW,
        principals: [new iam.AccountRootPrincipal()],
        actions: ['kms:*'],
        resources: ['*']
      }),
      new iam.PolicyStatement({
        sid: 'Allow Lambda to use key',
        effect: iam.Effect.ALLOW,
        principals: [lambdaRole],
        actions: ['kms:Decrypt', 'kms:DescribeKey'],
        resources: ['*']
      })
    ]
  })
});
```

**Best Practices:**
- ✅ Enable automatic key rotation
- ✅ Use separate keys for different data types
- ✅ Implement key policies with least privilege
- ✅ Monitor key usage with CloudWatch
- ✅ Use key aliases for easier management
- ❌ Never delete keys (disable instead)
- ❌ Never grant kms:* permissions broadly

### 6.3 Environment Variables

**Secure Environment Variable Usage:**
```javascript
// Lambda environment variables (encrypted with KMS)
environment: {
  USER_POOL_ID: userPool.userPoolId,
  TABLE_NAME: table.tableName,
  // Reference secrets by ARN, not value
  API_SECRET_ARN: apiSecret.secretArn,
  LOG_LEVEL: 'INFO'
}

// Access in code
const secretArn = process.env.API_SECRET_ARN;
const secret = await getSecret(secretArn);
```

**Best Practices:**
- ✅ Use Secrets Manager for sensitive values
- ✅ Encrypt environment variables with KMS
- ✅ Reference secrets by ARN, not value
- ✅ Use different values per environment
- ❌ Never store secrets directly in environment variables
- ❌ Never log environment variables

---

## 7. Network Security

### 7.1 VPC Configuration

**Network Isolation:**
```typescript
// VPC with public and private subnets
const vpc = new ec2.Vpc(this, 'VPC', {
  ipAddresses: ec2.IpAddresses.cidr('10.0.0.0/16'),
  maxAzs: 2,
  natGateways: stage === 'prod' ? 2 : 1,
  subnetConfiguration: [
    {
      name: 'Public',
      subnetType: ec2.SubnetType.PUBLIC,
      cidrMask: 24
    },
    {
      name: 'Private',
      subnetType: ec2.SubnetType.PRIVATE_WITH_EGRESS,
      cidrMask: 24
    }
  ]
});
```

**Best Practices:**
- ✅ Deploy Lambda functions in private subnets
- ✅ Use NAT Gateways for outbound internet access
- ✅ Enable VPC Flow Logs for traffic analysis
- ✅ Use multiple availability zones for high availability
- ✅ Implement network segmentation
- ❌ Never expose databases to the internet
- ❌ Never use default VPC for production

### 7.2 Security Groups

**Least Privilege Network Access:**
```typescript
// Lambda security group
const lambdaSG = new ec2.SecurityGroup(this, 'LambdaSG', {
  vpc,
  description: 'Security group for Lambda functions',
  allowAllOutbound: true
});

// ElastiCache security group
const cacheSG = new ec2.SecurityGroup(this, 'CacheSG', {
  vpc,
  description: 'Security group for ElastiCache',
  allowAllOutbound: false
});

// Allow Lambda to access cache
cacheSG.addIngressRule(
  lambdaSG,
  ec2.Port.tcp(6379),
  'Allow Lambda to access Redis'
);
```

**Best Practices:**
- ✅ Use security groups as virtual firewalls
- ✅ Implement least privilege access
- ✅ Use descriptive names and descriptions
- ✅ Reference security groups instead of CIDR blocks
- ✅ Regularly audit security group rules
- ❌ Never allow 0.0.0.0/0 for inbound rules
- ❌ Never use overly permissive rules

### 7.3 VPC Endpoints

**Private AWS Service Access:**
```typescript
// DynamoDB Gateway Endpoint (no cost)
vpc.addGatewayEndpoint('DynamoDbEndpoint', {
  service: ec2.GatewayVpcEndpointAwsService.DYNAMODB
});

// S3 Gateway Endpoint (no cost)
vpc.addGatewayEndpoint('S3Endpoint', {
  service: ec2.GatewayVpcEndpointAwsService.S3
});

// Secrets Manager Interface Endpoint
vpc.addInterfaceEndpoint('SecretsManagerEndpoint', {
  service: ec2.InterfaceVpcEndpointAwsService.SECRETS_MANAGER,
  privateDnsEnabled: true
});
```

**Best Practices:**
- ✅ Use VPC endpoints to keep traffic within AWS network
- ✅ Enable private DNS for interface endpoints
- ✅ Use gateway endpoints for S3 and DynamoDB (free)
- ✅ Restrict endpoint access with policies
- ❌ Never route sensitive data over the internet
- ❌ Never skip VPC endpoints to save costs

### 7.4 Network ACLs

**Additional Network Layer Security:**
```typescript
// Network ACL for private subnets
const privateNacl = new ec2.NetworkAcl(this, 'PrivateNacl', {
  vpc,
  subnetSelection: { subnetType: ec2.SubnetType.PRIVATE_WITH_EGRESS }
});

// Allow HTTPS outbound
privateNacl.addEntry('AllowHttpsOutbound', {
  cidr: ec2.AclCidr.anyIpv4(),
  ruleNumber: 100,
  traffic: ec2.AclTraffic.tcpPort(443),
  direction: ec2.TrafficDirection.EGRESS,
  ruleAction: ec2.Action.ALLOW
});
```

**Best Practices:**
- ✅ Use NACLs as an additional security layer
- ✅ Implement deny rules for known bad actors
- ✅ Allow only necessary ports and protocols
- ✅ Use stateless rules for performance
- ❌ Never rely solely on NACLs (use with security groups)
- ❌ Never create overly complex NACL rules

---

## 8. Lambda Function Security

### 8.1 IAM Roles and Policies

**Least Privilege Lambda Execution Role:**
```typescript
// Create role with minimal permissions
const lambdaRole = new iam.Role(this, 'LambdaRole', {
  assumedBy: new iam.ServicePrincipal('lambda.amazonaws.com'),
  description: 'Execution role for booking Lambda function'
});

// Add specific permissions
lambdaRole.addToPolicy(new iam.PolicyStatement({
  effect: iam.Effect.ALLOW,
  actions: [
    'dynamodb:GetItem',
    'dynamodb:PutItem',
    'dynamodb:UpdateItem'
  ],
  resources: [bookingsTable.tableArn]
}));

// Add CloudWatch Logs permissions
lambdaRole.addManagedPolicy(
  iam.ManagedPolicy.fromAwsManagedPolicyName('service-role/AWSLambdaVPCAccessExecutionRole')
);
```

**Best Practices:**
- ✅ Create separate roles for each Lambda function
- ✅ Grant only required permissions
- ✅ Use resource-level permissions (specific ARNs)
- ✅ Avoid wildcard permissions (*)
- ✅ Regularly review and audit IAM policies
- ❌ Never use AdministratorAccess policy
- ❌ Never share roles between unrelated functions

### 8.2 Function Configuration

**Secure Lambda Settings:**
```typescript
const secureFunction = new lambda.Function(this, 'SecureFunction', {
  runtime: lambda.Runtime.NODEJS_18_X,
  handler: 'index.handler',
  code: lambda.Code.fromAsset('lambda'),
  
  // Security settings
  vpc,
  vpcSubnets: { subnetType: ec2.SubnetType.PRIVATE_WITH_EGRESS },
  securityGroups: [lambdaSG],
  
  // Resource limits
  timeout: Duration.seconds(30),
  memorySize: 512,
  reservedConcurrentExecutions: 100,
  
  // Environment encryption
  environmentEncryption: kmsKey,
  
  // Tracing
  tracing: lambda.Tracing.ACTIVE,
  
  // Dead letter queue
  deadLetterQueue: dlq,
  deadLetterQueueEnabled: true
});
```

**Best Practices:**
- ✅ Deploy functions in VPC for network isolation
- ✅ Set appropriate timeout and memory limits
- ✅ Enable X-Ray tracing for observability
- ✅ Use reserved concurrency to prevent runaway costs
- ✅ Encrypt environment variables with KMS
- ✅ Configure dead letter queues for error handling
- ❌ Never use maximum timeout (15 minutes) unless necessary
- ❌ Never disable logging

### 8.3 Code Security

**Secure Coding Practices:**
```javascript
// Input validation
const validateInput = (event) => {
  const schema = Joi.object({
    userId: Joi.string().uuid().required(),
    destination: Joi.string().min(2).max(100).required(),
    startDate: Joi.date().iso().min('now').required(),
    travelers: Joi.number().integer().min(1).max(10).required()
  });
  
  const { error, value } = schema.validate(event);
  if (error) {
    throw new ValidationError(error.details[0].message);
  }
  return value;
};

// Error handling (don't leak sensitive info)
const handleError = (error) => {
  console.error('Error:', error); // Log full error
  
  // Return sanitized error to client
  return {
    statusCode: error.statusCode || 500,
    body: JSON.stringify({
      error: error.name,
      message: error.userMessage || 'An error occurred'
      // Never include stack traces or internal details
    })
  };
};

// Secure database queries
const getBooking = async (bookingId, userId) => {
  // Use parameterized queries
  const params = {
    TableName: process.env.TABLE_NAME,
    Key: { bookingId, userId },
    // Verify user owns the booking
    ConditionExpression: 'userId = :userId',
    ExpressionAttributeValues: { ':userId': userId }
  };
  
  return await dynamodb.get(params).promise();
};
```

**Best Practices:**
- ✅ Validate all inputs
- ✅ Use parameterized queries
- ✅ Implement proper error handling
- ✅ Sanitize error messages for clients
- ✅ Use security linters (ESLint security plugins)
- ✅ Keep dependencies updated
- ❌ Never trust user input
- ❌ Never expose stack traces to clients
- ❌ Never use eval() or similar dynamic code execution

### 8.4 Dependency Management

**Secure Dependencies:**
```json
// package.json
{
  "scripts": {
    "audit": "npm audit",
    "audit:fix": "npm audit fix",
    "check-updates": "npm outdated"
  },
  "dependencies": {
    "aws-sdk": "^2.1400.0",
    "joi": "^17.9.0"
  }
}
```

**Best Practices:**
- ✅ Run `npm audit` regularly
- ✅ Keep dependencies updated
- ✅ Use exact versions for critical dependencies
- ✅ Review dependency licenses
- ✅ Use Lambda layers for shared dependencies
- ✅ Scan for vulnerabilities in CI/CD pipeline
- ❌ Never use deprecated packages
- ❌ Never ignore security vulnerabilities

---

## 9. DynamoDB Security

### 9.1 Encryption and Backup

**Data Protection:**
```typescript
const table = new dynamodb.Table(this, 'SecureTable', {
  tableName: `travel-ai-bookings-${stage}`,
  partitionKey: { name: 'bookingId', type: dynamodb.AttributeType.STRING },
  
  // Encryption at rest
  encryption: dynamodb.TableEncryption.AWS_MANAGED,
  // For compliance, use customer-managed keys
  // encryption: dynamodb.TableEncryption.CUSTOMER_MANAGED,
  // encryptionKey: kmsKey,
  
  // Point-in-time recovery
  pointInTimeRecovery: true,
  
  // Deletion protection
  deletionProtection: stage === 'prod',
  
  // Backup
  pointInTimeRecoverySpecification: {
    pointInTimeRecoveryEnabled: true
  },
  
  // Streams for audit trail
  stream: dynamodb.StreamViewType.NEW_AND_OLD_IMAGES
});
```

**Best Practices:**
- ✅ Enable encryption at rest for all tables
- ✅ Enable point-in-time recovery
- ✅ Use deletion protection in production
- ✅ Enable DynamoDB Streams for audit trails
- ✅ Create regular backups
- ❌ Never disable encryption
- ❌ Never skip backups for production tables

### 9.2 Access Control

**Fine-Grained Access Control:**
```typescript
// IAM policy for table access
const tablePolicy = new iam.PolicyStatement({
  effect: iam.Effect.ALLOW,
  actions: [
    'dynamodb:GetItem',
    'dynamodb:Query'
  ],
  resources: [table.tableArn],
  conditions: {
    'ForAllValues:StringEquals': {
      'dynamodb:LeadingKeys': ['${cognito-identity.amazonaws.com:sub}']
    }
  }
});
```

**Row-Level Security:**
```javascript
// Ensure users can only access their own data
const getUserBookings = async (userId) => {
  const params = {
    TableName: process.env.BOOKINGS_TABLE,
    IndexName: 'UserIdIndex',
    KeyConditionExpression: 'userId = :userId',
    ExpressionAttributeValues: {
      ':userId': userId
    }
  };
  
  return await dynamodb.query(params).promise();
};
```

**Best Practices:**
- ✅ Implement row-level security in application code
- ✅ Use IAM conditions for fine-grained access
- ✅ Validate user ownership before data access
- ✅ Use separate tables for different data classifications
- ✅ Audit all data access
- ❌ Never allow users to query other users' data
- ❌ Never use overly permissive IAM policies

### 9.3 Data Validation

**Schema Validation:**
```javascript
// Validate data before writing
const validateBooking = (booking) => {
  const schema = {
    bookingId: { type: 'string', required: true },
    userId: { type: 'string', required: true },
    status: { type: 'string', enum: ['pending', 'confirmed', 'cancelled'] },
    amount: { type: 'number', min: 0, max: 1000000 },
    createdAt: { type: 'string', format: 'iso-date-time' }
  };
  
  return validate(booking, schema);
};

// Prevent injection attacks
const sanitizeInput = (input) => {
  // Remove special characters that could be used in NoSQL injection
  return input.replace(/[{}$]/g, '');
};
```

**Best Practices:**
- ✅ Validate all data before writing
- ✅ Use schema validation
- ✅ Sanitize user input
- ✅ Use expression attribute names and values
- ✅ Implement data type checking
- ❌ Never trust client-provided data
- ❌ Never concatenate user input into queries


---

## 10. S3 Bucket Security

### 10.1 Bucket Configuration

**Secure S3 Bucket Setup:**
```typescript
const secureBucket = new s3.Bucket(this, 'SecureBucket', {
  bucketName: `travel-ai-assets-${stage}-${account}`,
  
  // Block all public access
  blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
  
  // Encryption
  encryption: s3.BucketEncryption.S3_MANAGED,
  // For compliance: s3.BucketEncryption.KMS_MANAGED
  
  // Versioning
  versioned: true,
  
  // Lifecycle rules
  lifecycleRules: [
    {
      id: 'DeleteOldVersions',
      noncurrentVersionExpiration: Duration.days(30),
      enabled: true
    },
    {
      id: 'TransitionToIA',
      transitions: [{
        storageClass: s3.StorageClass.INFREQUENT_ACCESS,
        transitionAfter: Duration.days(90)
      }],
      enabled: true
    }
  ],
  
  // Access logging
  serverAccessLogsBucket: logBucket,
  serverAccessLogsPrefix: 'access-logs/',
  
  // Object lock (for compliance)
  objectLockEnabled: stage === 'prod',
  
  // Removal policy
  removalPolicy: stage === 'prod' ? RemovalPolicy.RETAIN : RemovalPolicy.DESTROY,
  autoDeleteObjects: stage !== 'prod'
});
```

**Best Practices:**
- ✅ Block all public access by default
- ✅ Enable encryption at rest
- ✅ Enable versioning for data protection
- ✅ Configure lifecycle policies
- ✅ Enable access logging
- ✅ Use object lock for compliance requirements
- ❌ Never make buckets publicly accessible
- ❌ Never disable encryption

### 10.2 Bucket Policies

**Least Privilege Access:**
```typescript
// Restrict access to specific IAM roles
secureBucket.addToResourcePolicy(new iam.PolicyStatement({
  effect: iam.Effect.ALLOW,
  principals: [lambdaRole],
  actions: [
    's3:GetObject',
    's3:PutObject'
  ],
  resources: [`${secureBucket.bucketArn}/*`],
  conditions: {
    StringEquals: {
      's3:x-amz-server-side-encryption': 'AES256'
    }
  }
}));

// Deny unencrypted uploads
secureBucket.addToResourcePolicy(new iam.PolicyStatement({
  effect: iam.Effect.DENY,
  principals: [new iam.AnyPrincipal()],
  actions: ['s3:PutObject'],
  resources: [`${secureBucket.bucketArn}/*`],
  conditions: {
    StringNotEquals: {
      's3:x-amz-server-side-encryption': 'AES256'
    }
  }
}));

// Enforce HTTPS
secureBucket.addToResourcePolicy(new iam.PolicyStatement({
  effect: iam.Effect.DENY,
  principals: [new iam.AnyPrincipal()],
  actions: ['s3:*'],
  resources: [
    secureBucket.bucketArn,
    `${secureBucket.bucketArn}/*`
  ],
  conditions: {
    Bool: {
      'aws:SecureTransport': 'false'
    }
  }
}));
```

**Best Practices:**
- ✅ Use bucket policies for access control
- ✅ Enforce encryption for all uploads
- ✅ Require HTTPS for all requests
- ✅ Use conditions to restrict access
- ✅ Regularly audit bucket policies
- ❌ Never use wildcard principals with Allow
- ❌ Never allow unencrypted data

### 10.3 Pre-Signed URLs

**Secure Temporary Access:**
```javascript
const AWS = require('aws-sdk');
const s3 = new AWS.S3();

// Generate pre-signed URL for upload
const generateUploadUrl = async (key, contentType) => {
  const params = {
    Bucket: process.env.BUCKET_NAME,
    Key: key,
    Expires: 300, // 5 minutes
    ContentType: contentType,
    ServerSideEncryption: 'AES256',
    // Restrict file size
    Conditions: [
      ['content-length-range', 0, 10485760] // Max 10MB
    ]
  };
  
  return s3.getSignedUrl('putObject', params);
};

// Generate pre-signed URL for download
const generateDownloadUrl = async (key, userId) => {
  // Verify user has access to this object
  const metadata = await getObjectMetadata(key);
  if (metadata.userId !== userId) {
    throw new Error('Unauthorized');
  }
  
  const params = {
    Bucket: process.env.BUCKET_NAME,
    Key: key,
    Expires: 300 // 5 minutes
  };
  
  return s3.getSignedUrl('getObject', params);
};
```

**Best Practices:**
- ✅ Use short expiration times (5-15 minutes)
- ✅ Validate user authorization before generating URLs
- ✅ Restrict file types and sizes
- ✅ Use unique, unpredictable object keys
- ✅ Log pre-signed URL generation
- ❌ Never use long expiration times
- ❌ Never generate URLs without authorization checks

### 10.4 CORS Configuration

**Secure CORS for S3:**
```typescript
secureBucket.addCorsRule({
  allowedOrigins: [
    'https://travelai.com',
    'https://www.travelai.com'
  ],
  allowedMethods: [
    s3.HttpMethods.GET,
    s3.HttpMethods.PUT,
    s3.HttpMethods.POST
  ],
  allowedHeaders: [
    'Content-Type',
    'x-amz-server-side-encryption'
  ],
  exposedHeaders: [
    'ETag'
  ],
  maxAge: 3000
});
```

**Best Practices:**
- ✅ Specify exact allowed origins
- ✅ Limit allowed methods
- ✅ Restrict allowed headers
- ✅ Set appropriate max age
- ❌ Never use wildcard origins in production
- ❌ Never allow all methods

---

## 11. Cognito Security Configuration

### 11.1 User Pool Security

**Advanced Security Features:**
```typescript
const userPool = new cognito.UserPool(this, 'UserPool', {
  // Advanced security
  advancedSecurityMode: cognito.AdvancedSecurityMode.ENFORCED,
  
  // Account takeover protection
  accountRecovery: cognito.AccountRecovery.EMAIL_ONLY,
  
  // Password policy
  passwordPolicy: {
    minLength: 8,
    requireLowercase: true,
    requireUppercase: true,
    requireDigits: true,
    requireSymbols: true,
    tempPasswordValidity: Duration.days(3)
  },
  
  // MFA
  mfa: cognito.Mfa.OPTIONAL,
  mfaSecondFactor: {
    sms: true,
    otp: true
  },
  
  // Email verification
  autoVerify: { email: true },
  
  // User invitation
  userInvitation: {
    emailSubject: 'Welcome to Travel AI',
    emailBody: 'Your temporary password is {####}'
  },
  
  // Device tracking
  deviceTracking: {
    challengeRequiredOnNewDevice: true,
    deviceOnlyRememberedOnUserPrompt: true
  },
  
  // Lambda triggers for custom logic
  lambdaTriggers: {
    preAuthentication: preAuthLambda,
    postAuthentication: postAuthLambda,
    preSignUp: preSignUpLambda,
    postConfirmation: postConfirmationLambda
  }
});
```

**Best Practices:**
- ✅ Enable advanced security mode
- ✅ Implement strong password policies
- ✅ Enable MFA (mandatory for admins)
- ✅ Use email verification
- ✅ Enable device tracking
- ✅ Use Lambda triggers for custom security logic
- ❌ Never disable security features to improve UX
- ❌ Never use weak password policies

### 11.2 Lambda Triggers for Security

**Pre-Authentication Trigger:**
```javascript
// Implement rate limiting and anomaly detection
exports.handler = async (event) => {
  const { userPoolId, userName, request } = event;
  
  // Check for suspicious activity
  const loginAttempts = await getRecentLoginAttempts(userName);
  if (loginAttempts > 5) {
    throw new Error('Too many login attempts. Account temporarily locked.');
  }
  
  // Check for unusual location
  const userLocation = request.userContextData?.sourceIp;
  const isUnusualLocation = await checkLocationAnomaly(userName, userLocation);
  if (isUnusualLocation) {
    // Trigger additional verification
    await sendSecurityAlert(userName, userLocation);
  }
  
  return event;
};
```

**Post-Authentication Trigger:**
```javascript
// Log successful authentication and update user metadata
exports.handler = async (event) => {
  const { userName, request } = event;
  
  // Log authentication event
  await logAuthEvent({
    userName,
    timestamp: new Date().toISOString(),
    ipAddress: request.userContextData?.sourceIp,
    userAgent: request.userContextData?.userAgent,
    success: true
  });
  
  // Update last login timestamp
  await updateUserMetadata(userName, {
    lastLogin: new Date().toISOString(),
    lastLoginIp: request.userContextData?.sourceIp
  });
  
  return event;
};
```

**Best Practices:**
- ✅ Implement rate limiting in pre-auth trigger
- ✅ Log all authentication events
- ✅ Detect and alert on anomalies
- ✅ Update user metadata on successful login
- ✅ Implement geo-blocking if needed
- ❌ Never block legitimate users
- ❌ Never log sensitive information

### 11.3 Token Management

**Secure Token Configuration:**
```typescript
const userPoolClient = userPool.addClient('WebClient', {
  // Token validity
  accessTokenValidity: Duration.hours(1),
  idTokenValidity: Duration.hours(1),
  refreshTokenValidity: Duration.days(30),
  
  // Token revocation
  enableTokenRevocation: true,
  
  // Prevent user existence errors
  preventUserExistenceErrors: true,
  
  // Auth flows
  authFlows: {
    userPassword: true,
    userSrp: true,
    custom: false,
    adminUserPassword: false
  },
  
  // OAuth settings
  oAuth: {
    flows: {
      authorizationCodeGrant: true,
      implicitCodeGrant: false // Disable implicit flow
    },
    scopes: [
      cognito.OAuthScope.EMAIL,
      cognito.OAuthScope.OPENID,
      cognito.OAuthScope.PROFILE
    ]
  }
});
```

**Best Practices:**
- ✅ Use short token expiration times
- ✅ Enable token revocation
- ✅ Use authorization code flow (not implicit)
- ✅ Prevent user existence errors
- ✅ Limit OAuth scopes
- ❌ Never use long-lived access tokens
- ❌ Never enable implicit flow in production

---

## 12. Logging and Monitoring for Security

### 12.1 CloudWatch Logs

**Comprehensive Logging:**
```javascript
// Structured logging with security context
const logger = {
  info: (message, context = {}) => {
    console.log(JSON.stringify({
      level: 'INFO',
      message,
      timestamp: new Date().toISOString(),
      requestId: context.requestId,
      userId: context.userId,
      action: context.action,
      resource: context.resource
    }));
  },
  
  security: (event, context = {}) => {
    console.log(JSON.stringify({
      level: 'SECURITY',
      event,
      timestamp: new Date().toISOString(),
      requestId: context.requestId,
      userId: context.userId,
      ipAddress: context.ipAddress,
      userAgent: context.userAgent,
      action: context.action,
      result: context.result
    }));
  },
  
  error: (error, context = {}) => {
    console.error(JSON.stringify({
      level: 'ERROR',
      message: error.message,
      errorType: error.name,
      timestamp: new Date().toISOString(),
      requestId: context.requestId,
      userId: context.userId,
      // Don't log sensitive data
      stack: process.env.LOG_LEVEL === 'DEBUG' ? error.stack : undefined
    }));
  }
};

// Usage
logger.security('USER_LOGIN', {
  requestId: event.requestContext.requestId,
  userId: user.id,
  ipAddress: event.requestContext.identity.sourceIp,
  result: 'SUCCESS'
});
```

**Best Practices:**
- ✅ Use structured JSON logging
- ✅ Include security-relevant context
- ✅ Log all authentication events
- ✅ Log authorization failures
- ✅ Log data access patterns
- ✅ Set appropriate log retention (90 days minimum)
- ❌ Never log passwords or tokens
- ❌ Never log credit card numbers or PII

### 12.2 CloudWatch Alarms

**Security Monitoring Alarms:**
```typescript
// Failed authentication alarm
new cloudwatch.Alarm(this, 'FailedAuthAlarm', {
  metric: new cloudwatch.Metric({
    namespace: 'TravelAI/Security',
    metricName: 'FailedAuthentications',
    statistic: 'Sum',
    period: Duration.minutes(5)
  }),
  threshold: 10,
  evaluationPeriods: 1,
  alarmDescription: 'Alert on multiple failed authentication attempts',
  actionsEnabled: true,
  alarmActions: [securityAlertTopic]
});

// Unauthorized access alarm
new cloudwatch.Alarm(this, 'UnauthorizedAccessAlarm', {
  metric: new cloudwatch.Metric({
    namespace: 'TravelAI/Security',
    metricName: 'UnauthorizedAccess',
    statistic: 'Sum',
    period: Duration.minutes(5)
  }),
  threshold: 5,
  evaluationPeriods: 1,
  alarmDescription: 'Alert on unauthorized access attempts',
  actionsEnabled: true,
  alarmActions: [securityAlertTopic]
});

// Anomalous API usage alarm
new cloudwatch.Alarm(this, 'AnomalousAPIUsageAlarm', {
  metric: apiGateway.metricCount({
    statistic: 'Sum',
    period: Duration.minutes(5)
  }),
  threshold: 10000,
  evaluationPeriods: 1,
  comparisonOperator: cloudwatch.ComparisonOperator.GREATER_THAN_THRESHOLD,
  alarmDescription: 'Alert on unusual API traffic spike',
  actionsEnabled: true,
  alarmActions: [securityAlertTopic]
});
```

**Best Practices:**
- ✅ Create alarms for security events
- ✅ Monitor failed authentication attempts
- ✅ Alert on unauthorized access
- ✅ Detect anomalous traffic patterns
- ✅ Set appropriate thresholds
- ✅ Test alarms regularly
- ❌ Never ignore security alarms
- ❌ Never set thresholds too high

### 12.3 AWS CloudTrail

**Audit Trail Configuration:**
```typescript
const trail = new cloudtrail.Trail(this, 'SecurityTrail', {
  trailName: `travel-ai-security-trail-${stage}`,
  
  // S3 bucket for logs
  bucket: auditLogBucket,
  
  // Enable log file validation
  enableFileValidation: true,
  
  // Include global service events
  includeGlobalServiceEvents: true,
  
  // Multi-region trail
  isMultiRegionTrail: true,
  
  // Management events
  managementEvents: cloudtrail.ReadWriteType.ALL,
  
  // Data events
  sendToCloudWatchLogs: true,
  cloudWatchLogsRetention: logs.RetentionDays.ONE_YEAR,
  
  // SNS notification
  snsTopic: auditAlertTopic
});

// Log S3 data events
trail.addS3EventSelector([{
  bucket: secureBucket,
  objectPrefix: 'sensitive/'
}], {
  readWriteType: cloudtrail.ReadWriteType.ALL
});

// Log Lambda invocations
trail.addLambdaEventSelector([lambdaFunction], {
  readWriteType: cloudtrail.ReadWriteType.ALL
});
```

**Best Practices:**
- ✅ Enable CloudTrail in all regions
- ✅ Enable log file validation
- ✅ Log management and data events
- ✅ Send logs to CloudWatch for analysis
- ✅ Enable SNS notifications for critical events
- ✅ Retain logs for at least 1 year
- ❌ Never disable CloudTrail
- ❌ Never delete audit logs

### 12.4 AWS X-Ray

**Distributed Tracing for Security:**
```javascript
const AWSXRay = require('aws-xray-sdk-core');
const AWS = AWSXRay.captureAWS(require('aws-sdk'));

// Add security annotations to traces
exports.handler = async (event) => {
  const segment = AWSXRay.getSegment();
  const subsegment = segment.addNewSubsegment('SecurityCheck');
  
  try {
    // Add security metadata
    subsegment.addAnnotation('userId', event.requestContext.authorizer.claims.sub);
    subsegment.addAnnotation('action', event.httpMethod);
    subsegment.addAnnotation('resource', event.path);
    subsegment.addMetadata('ipAddress', event.requestContext.identity.sourceIp);
    
    // Perform operation
    const result = await processRequest(event);
    
    subsegment.addAnnotation('result', 'SUCCESS');
    subsegment.close();
    
    return result;
  } catch (error) {
    subsegment.addAnnotation('result', 'FAILURE');
    subsegment.addAnnotation('errorType', error.name);
    subsegment.close(error);
    throw error;
  }
};
```

**Best Practices:**
- ✅ Enable X-Ray tracing for all Lambda functions
- ✅ Add security annotations to traces
- ✅ Track user actions across services
- ✅ Monitor for unusual patterns
- ✅ Use sampling rules to control costs
- ❌ Never log sensitive data in traces
- ❌ Never disable tracing in production


---

## 13. Incident Response Procedures

### 13.1 Incident Response Plan

**Incident Classification:**

| Severity | Description | Response Time | Examples |
|----------|-------------|---------------|----------|
| **P1 - Critical** | Active security breach, data exposure | Immediate (< 15 min) | Data breach, credential compromise, DDoS attack |
| **P2 - High** | Potential security issue, service degradation | < 1 hour | Failed authentication spike, unauthorized access attempts |
| **P3 - Medium** | Security concern, no immediate impact | < 4 hours | Vulnerability discovered, policy violation |
| **P4 - Low** | Minor security issue | < 24 hours | Configuration drift, outdated dependency |

**Incident Response Team:**
- **Incident Commander**: Coordinates response, makes decisions
- **Security Lead**: Investigates security aspects, contains threat
- **Engineering Lead**: Implements technical fixes
- **Communications Lead**: Handles internal/external communications
- **Legal/Compliance**: Ensures regulatory compliance

### 13.2 Response Procedures

**Phase 1: Detection and Analysis**
```bash
# 1. Identify the incident
# - Review CloudWatch alarms
# - Check GuardDuty findings
# - Analyze CloudTrail logs
# - Review application logs

# 2. Assess severity
# - Determine impact scope
# - Identify affected systems
# - Classify incident severity

# 3. Activate incident response team
# - Page on-call engineer
# - Notify security team
# - Create incident ticket
```

**Phase 2: Containment**
```bash
# Short-term containment
# 1. Isolate affected resources
aws ec2 modify-instance-attribute --instance-id i-xxx --no-source-dest-check
aws lambda update-function-configuration --function-name xxx --environment Variables={}

# 2. Revoke compromised credentials
aws iam delete-access-key --access-key-id AKIAIOSFODNN7EXAMPLE --user-name compromised-user
aws cognito-idp admin-user-global-sign-out --user-pool-id xxx --username compromised-user

# 3. Block malicious IPs in WAF
aws wafv2 update-ip-set --name BlockedIPs --id xxx --addresses 192.0.2.0/24

# 4. Enable additional logging
aws cloudtrail update-trail --name security-trail --include-global-service-events

# Long-term containment
# 1. Patch vulnerabilities
# 2. Update security groups
# 3. Rotate all potentially compromised secrets
```

**Phase 3: Eradication**
```bash
# 1. Remove malicious code or backdoors
# 2. Delete unauthorized resources
aws iam delete-user --user-name unauthorized-user
aws s3 rm s3://bucket/malicious-file

# 3. Update security configurations
# 4. Apply security patches
# 5. Rebuild compromised systems
```

**Phase 4: Recovery**
```bash
# 1. Restore from clean backups
aws dynamodb restore-table-from-backup --target-table-name xxx --backup-arn xxx

# 2. Verify system integrity
# 3. Gradually restore services
# 4. Monitor for recurring issues
# 5. Validate security controls
```

**Phase 5: Post-Incident**
```markdown
# Post-Incident Report Template

## Incident Summary
- **Incident ID**: INC-2024-001
- **Date/Time**: 2024-01-15 14:30 UTC
- **Severity**: P1 - Critical
- **Status**: Resolved

## Timeline
- 14:30 - Incident detected
- 14:35 - Team activated
- 14:45 - Containment complete
- 16:00 - Eradication complete
- 18:00 - Services restored
- 20:00 - Monitoring confirmed normal

## Root Cause
[Detailed analysis of what caused the incident]

## Impact Assessment
- **Users Affected**: 1,234
- **Data Exposed**: None
- **Downtime**: 3.5 hours
- **Financial Impact**: $X,XXX

## Actions Taken
1. [Action 1]
2. [Action 2]

## Lessons Learned
- What went well
- What could be improved
- Gaps identified

## Remediation Actions
- [ ] Action 1 (Owner: Name, Due: Date)
- [ ] Action 2 (Owner: Name, Due: Date)

## Compliance Notifications
- [ ] Notify affected users (GDPR requirement)
- [ ] Report to regulatory bodies (if required)
- [ ] Update security documentation
```

### 13.3 Communication Templates

**Internal Alert Template:**
```
SECURITY INCIDENT ALERT - [SEVERITY]

Incident ID: INC-2024-XXX
Time: [Timestamp]
Severity: [P1/P2/P3/P4]

Summary:
[Brief description of the incident]

Impact:
[Affected systems and users]

Status:
[Current status and actions being taken]

Next Update:
[Expected time for next update]

Incident Commander: [Name]
```

**Customer Notification Template (Data Breach):**
```
Subject: Important Security Notice - Travel AI

Dear [Customer Name],

We are writing to inform you of a security incident that may have affected your account.

What Happened:
[Clear, non-technical explanation]

What Information Was Involved:
[Specific data types affected]

What We're Doing:
[Actions taken to address the issue]

What You Should Do:
1. Change your password immediately
2. Enable multi-factor authentication
3. Monitor your account for suspicious activity
4. Review our security recommendations

We take the security of your information seriously and sincerely apologize for any concern this may cause.

For questions, contact: security@travelai.com

Sincerely,
Travel AI Security Team
```

### 13.4 Runbooks

**Compromised AWS Credentials Runbook:**
```bash
#!/bin/bash
# Runbook: Compromised AWS Credentials

# 1. Identify compromised credentials
COMPROMISED_KEY="AKIAIOSFODNN7EXAMPLE"
USER_NAME="compromised-user"

# 2. Disable the access key immediately
aws iam update-access-key \
  --access-key-id $COMPROMISED_KEY \
  --status Inactive \
  --user-name $USER_NAME

# 3. Review recent activity
aws cloudtrail lookup-events \
  --lookup-attributes AttributeKey=AccessKeyId,AttributeValue=$COMPROMISED_KEY \
  --max-results 50 \
  --output json > compromised_activity.json

# 4. Delete the access key
aws iam delete-access-key \
  --access-key-id $COMPROMISED_KEY \
  --user-name $USER_NAME

# 5. Create new access key
aws iam create-access-key --user-name $USER_NAME

# 6. Update Secrets Manager
aws secretsmanager update-secret \
  --secret-id travel-ai/api-credentials \
  --secret-string '{"accessKeyId":"NEW_KEY","secretAccessKey":"NEW_SECRET"}'

# 7. Rotate all related secrets
./scripts/rotate-secrets.sh

# 8. Review and update IAM policies
aws iam list-user-policies --user-name $USER_NAME

# 9. Enable MFA if not already enabled
aws iam enable-mfa-device --user-name $USER_NAME

# 10. Document incident
echo "Incident documented in INC-$(date +%Y%m%d-%H%M%S)"
```

**DDoS Attack Runbook:**
```bash
#!/bin/bash
# Runbook: DDoS Attack Response

# 1. Verify attack is occurring
aws cloudwatch get-metric-statistics \
  --namespace AWS/ApiGateway \
  --metric-name Count \
  --start-time $(date -u -d '10 minutes ago' +%Y-%m-%dT%H:%M:%S) \
  --end-time $(date -u +%Y-%m-%dT%H:%M:%S) \
  --period 60 \
  --statistics Sum

# 2. Enable AWS Shield Advanced (if not already enabled)
# Contact AWS Support for Shield Advanced activation

# 3. Update WAF rate limiting rules
aws wafv2 update-rule-group \
  --name RateLimitRules \
  --id xxx \
  --scope REGIONAL \
  --rules file://emergency-rate-limits.json

# 4. Block attacking IPs
# Extract top attacking IPs from logs
aws logs filter-log-events \
  --log-group-name /aws/apigateway/travel-ai \
  --filter-pattern '[ip, ...]' \
  --start-time $(date -u -d '10 minutes ago' +%s)000 \
  | jq -r '.events[].message' \
  | awk '{print $1}' \
  | sort | uniq -c | sort -rn | head -20 > attacking_ips.txt

# Add IPs to WAF block list
while read count ip; do
  aws wafv2 update-ip-set \
    --name BlockedIPs \
    --id xxx \
    --addresses $ip/32
done < attacking_ips.txt

# 5. Enable CloudFront caching more aggressively
aws cloudfront update-distribution \
  --id xxx \
  --distribution-config file://emergency-cache-config.json

# 6. Scale up resources if needed
aws application-autoscaling register-scalable-target \
  --service-namespace lambda \
  --resource-id function:travel-ai-api:provisioned \
  --scalable-dimension lambda:function:ProvisionedConcurrentExecutions \
  --min-capacity 100 \
  --max-capacity 500

# 7. Monitor and adjust
watch -n 10 'aws cloudwatch get-metric-statistics \
  --namespace AWS/ApiGateway \
  --metric-name Count \
  --start-time $(date -u -d "5 minutes ago" +%Y-%m-%dT%H:%M:%S) \
  --end-time $(date -u +%Y-%m-%dT%H:%M:%S) \
  --period 60 \
  --statistics Sum'
```

---

## 14. Compliance Considerations

### 14.1 GDPR (General Data Protection Regulation)

**Key Requirements:**

**1. Data Protection by Design**
```typescript
// Implement privacy by default
const userProfile = {
  userId: uuid(),
  email: encrypt(email),
  name: encrypt(name),
  preferences: {
    marketing: false, // Opt-in by default
    analytics: false,
    thirdParty: false
  },
  dataRetention: {
    createdAt: new Date(),
    retentionPeriod: '7 years',
    scheduledDeletion: calculateDeletionDate()
  }
};
```

**2. Right to Access (Data Portability)**
```javascript
// Export user data in machine-readable format
const exportUserData = async (userId) => {
  const userData = await getUserProfile(userId);
  const bookings = await getUserBookings(userId);
  const preferences = await getUserPreferences(userId);
  
  const exportData = {
    personal_information: userData,
    booking_history: bookings,
    preferences: preferences,
    exported_at: new Date().toISOString(),
    format: 'JSON'
  };
  
  // Generate download link
  const exportFile = await s3.putObject({
    Bucket: process.env.EXPORTS_BUCKET,
    Key: `exports/${userId}/${Date.now()}.json`,
    Body: JSON.stringify(exportData, null, 2),
    ServerSideEncryption: 'AES256'
  }).promise();
  
  return generatePresignedUrl(exportFile.Key);
};
```

**3. Right to Erasure (Right to be Forgotten)**
```javascript
// Delete user data across all systems
const deleteUserData = async (userId) => {
  // 1. Anonymize bookings (keep for financial records)
  await anonymizeBookings(userId);
  
  // 2. Delete user profile
  await dynamodb.delete({
    TableName: process.env.USERS_TABLE,
    Key: { userId }
  }).promise();
  
  // 3. Delete preferences
  await dynamodb.delete({
    TableName: process.env.PREFERENCES_TABLE,
    Key: { userId }
  }).promise();
  
  // 4. Delete S3 objects
  await deleteUserS3Objects(userId);
  
  // 5. Revoke Cognito account
  await cognito.adminDeleteUser({
    UserPoolId: process.env.USER_POOL_ID,
    Username: userId
  }).promise();
  
  // 6. Log deletion for audit
  await logDataDeletion(userId, 'USER_REQUEST');
};
```

**4. Consent Management**
```javascript
// Track and manage user consent
const consentManager = {
  recordConsent: async (userId, consentType, granted) => {
    await dynamodb.put({
      TableName: process.env.CONSENT_TABLE,
      Item: {
        userId,
        consentType, // 'marketing', 'analytics', 'third_party'
        granted,
        timestamp: new Date().toISOString(),
        ipAddress: context.ipAddress,
        userAgent: context.userAgent
      }
    }).promise();
  },
  
  checkConsent: async (userId, consentType) => {
    const result = await dynamodb.get({
      TableName: process.env.CONSENT_TABLE,
      Key: { userId, consentType }
    }).promise();
    
    return result.Item?.granted || false;
  },
  
  withdrawConsent: async (userId, consentType) => {
    await dynamodb.update({
      TableName: process.env.CONSENT_TABLE,
      Key: { userId, consentType },
      UpdateExpression: 'SET granted = :false, withdrawnAt = :timestamp',
      ExpressionAttributeValues: {
        ':false': false,
        ':timestamp': new Date().toISOString()
      }
    }).promise();
  }
};
```

**GDPR Compliance Checklist:**
- ✅ Obtain explicit consent for data processing
- ✅ Implement data minimization (collect only necessary data)
- ✅ Enable data portability (export user data)
- ✅ Implement right to erasure (delete user data)
- ✅ Maintain data processing records
- ✅ Conduct Data Protection Impact Assessments (DPIA)
- ✅ Appoint Data Protection Officer (if required)
- ✅ Report breaches within 72 hours
- ✅ Implement privacy by design and default
- ✅ Use data processing agreements with third parties

### 14.2 PCI DSS (Payment Card Industry Data Security Standard)

**Key Requirements:**

**1. Never Store Sensitive Authentication Data**
```javascript
// Use tokenization for payment processing
const processPayment = async (paymentDetails) => {
  // NEVER store: CVV, PIN, full magnetic stripe data
  
  // Use Stripe tokenization
  const token = await stripe.tokens.create({
    card: {
      number: paymentDetails.cardNumber,
      exp_month: paymentDetails.expMonth,
      exp_year: paymentDetails.expYear,
      cvc: paymentDetails.cvc
    }
  });
  
  // Store only the token, not card details
  await savePaymentMethod({
    userId: paymentDetails.userId,
    paymentToken: token.id,
    last4: token.card.last4,
    brand: token.card.brand,
    expMonth: token.card.exp_month,
    expYear: token.card.exp_year
    // CVV is NEVER stored
  });
  
  return token;
};
```

**2. Encrypt Cardholder Data**
```typescript
// All cardholder data must be encrypted
encryption: TableEncryption.CUSTOMER_MANAGED,
encryptionKey: pciKmsKey,

// Mask card numbers in logs
const maskCardNumber = (cardNumber) => {
  return cardNumber.replace(/\d{12}(\d{4})/, '************$1');
};
```

**3. Maintain Secure Network**
```typescript
// Isolate payment processing in separate VPC
const pciVpc = new ec2.Vpc(this, 'PCICompliantVPC', {
  ipAddresses: ec2.IpAddresses.cidr('10.1.0.0/16'),
  subnetConfiguration: [{
    name: 'Isolated',
    subnetType: ec2.SubnetType.PRIVATE_ISOLATED
  }]
});

// Strict security group rules
const paymentSG = new ec2.SecurityGroup(this, 'PaymentSG', {
  vpc: pciVpc,
  description: 'PCI DSS compliant security group',
  allowAllOutbound: false
});

// Only allow HTTPS to payment processor
paymentSG.addEgressRule(
  ec2.Peer.ipv4('payment-processor-ip/32'),
  ec2.Port.tcp(443),
  'HTTPS to payment processor only'
);
```

**4. Implement Strong Access Control**
```javascript
// Restrict access to cardholder data
const checkPCIAccess = async (userId, action) => {
  const user = await getUser(userId);
  
  // Only specific roles can access payment data
  const authorizedRoles = ['payment_processor', 'finance_admin'];
  if (!authorizedRoles.includes(user.role)) {
    await logSecurityEvent({
      event: 'UNAUTHORIZED_PCI_ACCESS_ATTEMPT',
      userId,
      action,
      timestamp: new Date().toISOString()
    });
    throw new Error('Unauthorized access to payment data');
  }
  
  // Require MFA for payment operations
  if (!user.mfaVerified) {
    throw new Error('MFA required for payment operations');
  }
  
  return true;
};
```

**5. Regular Security Testing**
```bash
# Quarterly vulnerability scans
# Annual penetration testing
# Regular code reviews for payment handling code

# Automated security scanning in CI/CD
npm audit
snyk test
./scripts/pci-compliance-check.sh
```

**PCI DSS Compliance Checklist:**
- ✅ Never store CVV/CVC codes
- ✅ Encrypt cardholder data at rest and in transit
- ✅ Use tokenization for payment processing
- ✅ Maintain secure network with firewalls
- ✅ Implement strong access controls
- ✅ Regularly test security systems
- ✅ Maintain information security policy
- ✅ Restrict physical access to cardholder data
- ✅ Monitor and log all access to cardholder data
- ✅ Conduct quarterly vulnerability scans
- ✅ Perform annual penetration testing
- ✅ Use approved payment processors (Stripe, PayPal)

### 14.3 SOC 2 (Service Organization Control 2)

**Trust Service Criteria:**

**1. Security**
- Implement access controls
- Encrypt data at rest and in transit
- Monitor for security threats
- Conduct regular security assessments

**2. Availability**
- Maintain 99.9% uptime SLA
- Implement redundancy and failover
- Monitor system performance
- Have disaster recovery plan

**3. Processing Integrity**
- Validate all inputs
- Implement error handling
- Monitor data processing
- Maintain audit trails

**4. Confidentiality**
- Classify data by sensitivity
- Implement access controls
- Use encryption
- Sign NDAs with employees

**5. Privacy**
- Implement privacy policy
- Obtain user consent
- Enable data deletion
- Conduct privacy assessments

---

## 15. Security Testing and Auditing

### 15.1 Automated Security Testing

**CI/CD Security Checks:**
```yaml
# .github/workflows/security.yml
name: Security Checks

on: [push, pull_request]

jobs:
  security-scan:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      
      # Dependency vulnerability scanning
      - name: Run npm audit
        run: npm audit --audit-level=moderate
      
      # SAST (Static Application Security Testing)
      - name: Run Snyk
        uses: snyk/actions/node@master
        env:
          SNYK_TOKEN: ${{ secrets.SNYK_TOKEN }}
      
      # Secret scanning
      - name: Run TruffleHog
        uses: trufflesecurity/trufflehog@main
        with:
          path: ./
          base: main
          head: HEAD
      
      # Infrastructure security
      - name: Run Checkov
        uses: bridgecrewio/checkov-action@master
        with:
          directory: infrastructure/
          framework: cloudformation
      
      # Container scanning (if using containers)
      - name: Run Trivy
        uses: aquasecurity/trivy-action@master
        with:
          scan-type: 'fs'
          scan-ref: '.'
```

**Best Practices:**
- ✅ Run security scans on every commit
- ✅ Block merges if critical vulnerabilities found
- ✅ Scan dependencies for known vulnerabilities
- ✅ Check for hardcoded secrets
- ✅ Validate infrastructure as code
- ❌ Never skip security checks to speed up deployment
- ❌ Never ignore security warnings

### 15.2 Penetration Testing

**Annual Penetration Testing Scope:**
```markdown
## Penetration Testing Scope

### In-Scope Systems
- Web application (travelai.com)
- API endpoints (api.travelai.com)
- Mobile applications (iOS, Android)
- AWS infrastructure

### Testing Types
1. **External Network Penetration Testing**
   - Port scanning
   - Vulnerability assessment
   - Exploitation attempts

2. **Web Application Testing**
   - OWASP Top 10 vulnerabilities
   - Authentication/authorization bypass
   - Injection attacks (SQL, NoSQL, XSS)
   - CSRF attacks
   - Business logic flaws

3. **API Security Testing**
   - Authentication mechanisms
   - Authorization controls
   - Input validation
   - Rate limiting
   - API abuse scenarios

4. **Cloud Infrastructure Testing**
   - IAM misconfigurations
   - S3 bucket permissions
   - Security group rules
   - Secrets management
   - Network segmentation

### Out-of-Scope
- Social engineering
- Physical security
- Denial of service attacks
- Third-party services

### Rules of Engagement
- Testing window: [Date range]
- Authorized testers: [Company name]
- Emergency contact: security@travelai.com
- Stop immediately if production impact detected
```

**Best Practices:**
- ✅ Conduct annual penetration tests
- ✅ Use reputable security firms
- ✅ Test in staging environment first
- ✅ Have clear rules of engagement
- ✅ Remediate findings promptly
- ✅ Retest after remediation
- ❌ Never test in production without approval
- ❌ Never ignore penetration test findings

### 15.3 Security Audits

**Quarterly Security Audit Checklist:**
```markdown
## Q[X] 2024 Security Audit

### Access Control Review
- [ ] Review IAM users and roles
- [ ] Audit access keys (rotate if > 90 days)
- [ ] Review security group rules
- [ ] Check for overly permissive policies
- [ ] Verify MFA enabled for all users
- [ ] Review Cognito user pool settings

### Data Protection Review
- [ ] Verify encryption enabled on all resources
- [ ] Check S3 bucket policies and ACLs
- [ ] Review DynamoDB table encryption
- [ ] Verify backup configurations
- [ ] Check data retention policies
- [ ] Review KMS key policies

### Network Security Review
- [ ] Review VPC configurations
- [ ] Audit security group rules
- [ ] Check NACL rules
- [ ] Verify VPC Flow Logs enabled
- [ ] Review WAF rules and metrics
- [ ] Check CloudFront configurations

### Monitoring and Logging Review
- [ ] Verify CloudTrail enabled in all regions
- [ ] Check CloudWatch alarm configurations
- [ ] Review log retention settings
- [ ] Verify GuardDuty enabled
- [ ] Check Security Hub findings
- [ ] Review X-Ray tracing coverage

### Secrets Management Review
- [ ] Audit Secrets Manager secrets
- [ ] Verify secret rotation enabled
- [ ] Check for hardcoded secrets in code
- [ ] Review environment variables
- [ ] Verify KMS key rotation enabled

### Compliance Review
- [ ] Review GDPR compliance
- [ ] Check PCI DSS requirements
- [ ] Verify SOC 2 controls
- [ ] Review data processing agreements
- [ ] Check incident response procedures

### Vulnerability Management
- [ ] Review dependency vulnerabilities
- [ ] Check for outdated packages
- [ ] Review security scan results
- [ ] Verify patches applied
- [ ] Check for misconfigurations

### Documentation Review
- [ ] Update security policies
- [ ] Review incident response procedures
- [ ] Update runbooks
- [ ] Review access control documentation
- [ ] Update architecture diagrams
```

**Best Practices:**
- ✅ Conduct quarterly security audits
- ✅ Document all findings
- ✅ Track remediation progress
- ✅ Involve multiple team members
- ✅ Use automated tools where possible
- ❌ Never skip audits due to time constraints
- ❌ Never ignore audit findings


---

## 16. Developer Security Guidelines

### 16.1 Secure Development Lifecycle

**Security in Development Process:**

```mermaid
graph LR
    A[Requirements] --> B[Threat Modeling]
    B --> C[Secure Design]
    C --> D[Secure Coding]
    D --> E[Code Review]
    E --> F[Security Testing]
    F --> G[Deployment]
    G --> H[Monitoring]
    H --> I[Incident Response]
```

**Phase-by-Phase Security Activities:**

**1. Requirements Phase**
- Identify security requirements
- Define data classification
- Determine compliance needs
- Document threat model

**2. Design Phase**
- Apply security design principles
- Review architecture for security flaws
- Plan authentication and authorization
- Design encryption strategy

**3. Development Phase**
- Follow secure coding guidelines
- Use security linters
- Implement input validation
- Handle errors securely

**4. Testing Phase**
- Run automated security scans
- Perform manual security testing
- Test authentication and authorization
- Validate input handling

**5. Deployment Phase**
- Review security configurations
- Verify secrets management
- Check access controls
- Enable monitoring

**6. Operations Phase**
- Monitor security events
- Respond to incidents
- Apply security patches
- Conduct security audits

### 16.2 Secure Coding Standards

**Input Validation:**
```javascript
// ✅ GOOD: Validate and sanitize all inputs
const validateBookingInput = (input) => {
  const schema = Joi.object({
    destination: Joi.string()
      .min(2)
      .max(100)
      .pattern(/^[a-zA-Z\s-]+$/)
      .required(),
    startDate: Joi.date()
      .iso()
      .min('now')
      .required(),
    travelers: Joi.number()
      .integer()
      .min(1)
      .max(10)
      .required(),
    email: Joi.string()
      .email()
      .required()
  });
  
  const { error, value } = schema.validate(input, {
    abortEarly: false,
    stripUnknown: true
  });
  
  if (error) {
    throw new ValidationError(error.details);
  }
  
  return value;
};

// ❌ BAD: No validation
const processBooking = (input) => {
  // Directly using user input without validation
  return dynamodb.put({ Item: input }).promise();
};
```

**Output Encoding:**
```javascript
// ✅ GOOD: Encode output to prevent XSS
const escapeHtml = (unsafe) => {
  return unsafe
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
};

const renderUserContent = (content) => {
  return `<div>${escapeHtml(content)}</div>`;
};

// ❌ BAD: Directly rendering user content
const renderUserContent = (content) => {
  return `<div>${content}</div>`; // XSS vulnerability
};
```

**Authentication:**
```javascript
// ✅ GOOD: Verify JWT token properly
const verifyToken = async (token) => {
  try {
    const decoded = jwt.verify(token, publicKey, {
      algorithms: ['RS256'],
      issuer: expectedIssuer,
      audience: expectedAudience
    });
    
    // Check token expiration
    if (decoded.exp < Date.now() / 1000) {
      throw new Error('Token expired');
    }
    
    // Check if token is revoked
    const isRevoked = await checkTokenRevocation(decoded.jti);
    if (isRevoked) {
      throw new Error('Token revoked');
    }
    
    return decoded;
  } catch (error) {
    logger.security('TOKEN_VERIFICATION_FAILED', { error: error.message });
    throw new UnauthorizedError('Invalid token');
  }
};

// ❌ BAD: Weak token verification
const verifyToken = (token) => {
  return jwt.decode(token); // No signature verification!
};
```

**Authorization:**
```javascript
// ✅ GOOD: Check permissions before allowing access
const getBooking = async (bookingId, userId) => {
  const booking = await dynamodb.get({
    TableName: process.env.BOOKINGS_TABLE,
    Key: { bookingId }
  }).promise();
  
  // Verify user owns the booking
  if (booking.Item.userId !== userId) {
    logger.security('UNAUTHORIZED_ACCESS_ATTEMPT', {
      userId,
      bookingId,
      ownerId: booking.Item.userId
    });
    throw new ForbiddenError('Access denied');
  }
  
  return booking.Item;
};

// ❌ BAD: No authorization check
const getBooking = async (bookingId) => {
  return dynamodb.get({
    TableName: process.env.BOOKINGS_TABLE,
    Key: { bookingId }
  }).promise();
};
```

**Error Handling:**
```javascript
// ✅ GOOD: Safe error handling
const handleError = (error, context) => {
  // Log full error details internally
  logger.error('Operation failed', {
    error: error.message,
    stack: error.stack,
    context
  });
  
  // Return sanitized error to client
  const statusCode = error.statusCode || 500;
  const message = error.userMessage || 'An error occurred';
  
  return {
    statusCode,
    body: JSON.stringify({
      error: error.name,
      message,
      requestId: context.requestId
      // Never include: stack traces, internal paths, database errors
    })
  };
};

// ❌ BAD: Exposing internal details
const handleError = (error) => {
  return {
    statusCode: 500,
    body: JSON.stringify({
      error: error.message,
      stack: error.stack, // Exposes internal details!
      query: error.sql    // Exposes database structure!
    })
  };
};
```

**Secrets Management:**
```javascript
// ✅ GOOD: Retrieve secrets from Secrets Manager
const getApiKey = async () => {
  const secretArn = process.env.API_SECRET_ARN;
  
  // Cache secret to reduce API calls
  if (secretCache.has(secretArn)) {
    return secretCache.get(secretArn);
  }
  
  const secret = await secretsManager.getSecretValue({
    SecretId: secretArn
  }).promise();
  
  const secretValue = JSON.parse(secret.SecretString);
  secretCache.set(secretArn, secretValue, 300); // Cache for 5 minutes
  
  return secretValue;
};

// ❌ BAD: Hardcoded secrets
const API_KEY = 'sk_live_abc123xyz'; // Never do this!
const processPayment = (amount) => {
  return stripe.charges.create({ amount, api_key: API_KEY });
};
```

**SQL/NoSQL Injection Prevention:**
```javascript
// ✅ GOOD: Use parameterized queries
const getUserByEmail = async (email) => {
  const params = {
    TableName: process.env.USERS_TABLE,
    IndexName: 'EmailIndex',
    KeyConditionExpression: 'email = :email',
    ExpressionAttributeValues: {
      ':email': email
    }
  };
  
  return dynamodb.query(params).promise();
};

// ❌ BAD: String concatenation (vulnerable to injection)
const getUserByEmail = async (email) => {
  // This is vulnerable if using a SQL database
  const query = `SELECT * FROM users WHERE email = '${email}'`;
  return db.query(query);
};
```

### 16.3 Code Review Checklist

**Security-Focused Code Review:**

```markdown
## Security Code Review Checklist

### Authentication & Authorization
- [ ] All endpoints require authentication (except public ones)
- [ ] JWT tokens are validated properly
- [ ] User permissions are checked before data access
- [ ] Session management is secure
- [ ] Password policies are enforced

### Input Validation
- [ ] All user inputs are validated
- [ ] Input validation uses allowlists, not denylists
- [ ] File uploads are validated (type, size, content)
- [ ] SQL/NoSQL injection is prevented
- [ ] XSS prevention is implemented

### Data Protection
- [ ] Sensitive data is encrypted at rest
- [ ] Data is encrypted in transit (HTTPS)
- [ ] PII is not logged
- [ ] Credit card data is not stored
- [ ] Secrets are not hardcoded

### Error Handling
- [ ] Errors don't expose sensitive information
- [ ] Stack traces are not returned to clients
- [ ] Error messages are user-friendly
- [ ] All errors are logged properly
- [ ] Failed operations are handled gracefully

### Logging & Monitoring
- [ ] Security events are logged
- [ ] Logs don't contain sensitive data
- [ ] Sufficient context is included in logs
- [ ] Logs are sent to centralized logging
- [ ] Monitoring alerts are configured

### Dependencies
- [ ] No known vulnerable dependencies
- [ ] Dependencies are up to date
- [ ] Dependency licenses are acceptable
- [ ] Unused dependencies are removed
- [ ] Lock files are committed

### Configuration
- [ ] No secrets in environment variables
- [ ] Secure defaults are used
- [ ] Debug mode is disabled in production
- [ ] CORS is configured properly
- [ ] Security headers are set

### API Security
- [ ] Rate limiting is implemented
- [ ] Request size limits are enforced
- [ ] CORS is configured correctly
- [ ] API versioning is used
- [ ] Deprecated endpoints are removed

### Business Logic
- [ ] Race conditions are handled
- [ ] Idempotency is implemented where needed
- [ ] Transaction boundaries are correct
- [ ] State transitions are validated
- [ ] Business rules are enforced server-side
```

### 16.4 Security Tools and Resources

**Recommended Tools:**

**Static Analysis:**
- ESLint with security plugins
- SonarQube
- Semgrep
- Bandit (Python)

**Dependency Scanning:**
- npm audit
- Snyk
- Dependabot
- OWASP Dependency-Check

**Secret Scanning:**
- TruffleHog
- git-secrets
- GitGuardian

**Infrastructure Security:**
- Checkov
- tfsec
- AWS Config
- CloudFormation Guard

**Dynamic Analysis:**
- OWASP ZAP
- Burp Suite
- Postman (API testing)

**Container Security:**
- Trivy
- Clair
- Anchore

**Security Resources:**
- OWASP Top 10
- OWASP API Security Top 10
- CWE Top 25
- SANS Top 25
- AWS Security Best Practices
- NIST Cybersecurity Framework

### 16.5 Security Training

**Required Training for Developers:**

**1. Secure Coding Fundamentals**
- OWASP Top 10 vulnerabilities
- Input validation and sanitization
- Authentication and authorization
- Cryptography basics
- Secure error handling

**2. Cloud Security**
- AWS security services
- IAM best practices
- Network security
- Data encryption
- Secrets management

**3. Application Security**
- API security
- Web application security
- Mobile application security
- Secure SDLC
- Threat modeling

**4. Compliance and Privacy**
- GDPR requirements
- PCI DSS standards
- Data protection principles
- Privacy by design
- Incident response

**Training Schedule:**
- New hire onboarding: Security fundamentals (4 hours)
- Quarterly: Security updates and new threats (1 hour)
- Annual: Comprehensive security training (8 hours)
- Ad-hoc: Training after security incidents

---

## 17. Production Security Checklist

### 17.1 Pre-Deployment Security Checklist

**Infrastructure Security:**
```markdown
## Infrastructure Security Checklist

### AWS Account Security
- [ ] Root account MFA enabled
- [ ] Root account access keys deleted
- [ ] CloudTrail enabled in all regions
- [ ] AWS Config enabled
- [ ] GuardDuty enabled
- [ ] Security Hub enabled
- [ ] IAM password policy configured
- [ ] IAM access analyzer enabled

### Network Security
- [ ] VPC configured with public and private subnets
- [ ] Security groups follow least privilege
- [ ] NACLs configured appropriately
- [ ] VPC Flow Logs enabled
- [ ] VPC endpoints configured for AWS services
- [ ] NAT Gateways in multiple AZs (production)
- [ ] No resources in default VPC

### Compute Security
- [ ] Lambda functions in VPC
- [ ] Lambda execution roles follow least privilege
- [ ] Lambda environment variables encrypted
- [ ] Lambda reserved concurrency configured
- [ ] Lambda X-Ray tracing enabled
- [ ] Lambda dead letter queues configured

### Data Security
- [ ] DynamoDB encryption enabled
- [ ] DynamoDB point-in-time recovery enabled
- [ ] DynamoDB deletion protection enabled (production)
- [ ] S3 buckets block public access
- [ ] S3 bucket encryption enabled
- [ ] S3 bucket versioning enabled
- [ ] S3 access logging enabled
- [ ] Secrets Manager secrets configured
- [ ] KMS key rotation enabled

### API Security
- [ ] API Gateway authentication configured
- [ ] API Gateway rate limiting enabled
- [ ] API Gateway request validation enabled
- [ ] API Gateway CloudWatch logging enabled
- [ ] API Gateway X-Ray tracing enabled
- [ ] WAF rules configured
- [ ] CORS configured properly

### Monitoring & Logging
- [ ] CloudWatch alarms configured
- [ ] CloudWatch log retention set
- [ ] CloudWatch dashboards created
- [ ] SNS topics for alerts configured
- [ ] Log aggregation configured
- [ ] Security event monitoring enabled
```

**Application Security:**
```markdown
## Application Security Checklist

### Authentication & Authorization
- [ ] Cognito user pool configured
- [ ] Strong password policy enforced
- [ ] MFA enabled
- [ ] JWT token validation implemented
- [ ] Token expiration configured
- [ ] Authorization checks on all endpoints
- [ ] Session management secure

### Input Validation
- [ ] All inputs validated server-side
- [ ] Input sanitization implemented
- [ ] File upload validation configured
- [ ] Request size limits enforced
- [ ] SQL/NoSQL injection prevention implemented
- [ ] XSS prevention implemented

### Data Protection
- [ ] Sensitive data encrypted
- [ ] PII not logged
- [ ] Credit card data not stored
- [ ] Data retention policies implemented
- [ ] Secure data deletion implemented

### Error Handling
- [ ] Errors don't expose sensitive info
- [ ] Stack traces not returned to clients
- [ ] Error logging configured
- [ ] User-friendly error messages

### Dependencies
- [ ] No known vulnerabilities
- [ ] Dependencies up to date
- [ ] Unused dependencies removed
- [ ] License compliance verified

### Code Quality
- [ ] Code review completed
- [ ] Security scan passed
- [ ] Unit tests passing
- [ ] Integration tests passing
- [ ] E2E tests passing (if applicable)
```

### 17.2 Post-Deployment Security Checklist

**Verification Steps:**
```markdown
## Post-Deployment Verification

### Deployment Verification
- [ ] All resources deployed successfully
- [ ] Health checks passing
- [ ] Smoke tests passing
- [ ] No errors in CloudWatch Logs
- [ ] Metrics reporting correctly

### Security Verification
- [ ] Authentication working
- [ ] Authorization enforced
- [ ] HTTPS enforced
- [ ] Rate limiting active
- [ ] WAF rules active
- [ ] Encryption verified
- [ ] Secrets accessible
- [ ] Monitoring alerts active

### Compliance Verification
- [ ] CloudTrail logging
- [ ] Access logs enabled
- [ ] Audit trail complete
- [ ] Data retention policies active
- [ ] Backup configured

### Performance Verification
- [ ] API response times acceptable
- [ ] No throttling errors
- [ ] Caching working
- [ ] Database performance acceptable
- [ ] No memory/timeout issues
```

### 17.3 Ongoing Security Maintenance

**Daily Tasks:**
- Monitor CloudWatch alarms
- Review GuardDuty findings
- Check Security Hub score
- Review failed authentication attempts
- Monitor API error rates

**Weekly Tasks:**
- Review CloudWatch Logs Insights queries
- Analyze security metrics
- Review access patterns
- Check for unusual activity
- Update security documentation

**Monthly Tasks:**
- Review IAM users and roles
- Audit access keys
- Review security group rules
- Check for unused resources
- Update dependencies
- Review incident response procedures

**Quarterly Tasks:**
- Conduct security audit
- Review and update security policies
- Test incident response procedures
- Rotate long-term credentials
- Review compliance status
- Conduct security training

**Annual Tasks:**
- Penetration testing
- Comprehensive security review
- Update threat model
- Review and update security architecture
- Compliance audits (SOC 2, PCI DSS)
- Security training for all staff

---

## 18. Summary and Quick Reference

### 18.1 Security Principles

**Core Principles:**
1. **Defense in Depth**: Multiple layers of security
2. **Least Privilege**: Minimal necessary permissions
3. **Zero Trust**: Verify everything, trust nothing
4. **Encryption Everywhere**: Protect data at rest and in transit
5. **Audit Everything**: Comprehensive logging and monitoring
6. **Fail Securely**: Secure defaults and safe failure modes

### 18.2 Quick Reference Commands

**Emergency Response:**
```bash
# Disable compromised access key
aws iam update-access-key --access-key-id AKIAIOSFODNN7EXAMPLE --status Inactive

# Revoke user sessions
aws cognito-idp admin-user-global-sign-out --user-pool-id xxx --username user@example.com

# Block IP in WAF
aws wafv2 update-ip-set --name BlockedIPs --id xxx --addresses 192.0.2.0/24

# Review recent CloudTrail events
aws cloudtrail lookup-events --max-results 50 --output json

# Check GuardDuty findings
aws guardduty list-findings --detector-id xxx --finding-criteria '{"Criterion":{"severity":{"Gte":7}}}'
```

**Security Audit:**
```bash
# List IAM users without MFA
aws iam get-credential-report
aws iam list-users | jq -r '.Users[].UserName' | while read user; do
  aws iam list-mfa-devices --user-name $user
done

# Find public S3 buckets
aws s3api list-buckets --query 'Buckets[].Name' | while read bucket; do
  aws s3api get-bucket-acl --bucket $bucket
done

# Check security group rules
aws ec2 describe-security-groups --query 'SecurityGroups[?IpPermissions[?FromPort==`22` && IpRanges[?CidrIp==`0.0.0.0/0`]]]'

# Review CloudTrail status
aws cloudtrail describe-trails
aws cloudtrail get-trail-status --name security-trail
```

### 18.3 Security Contacts

**Internal Contacts:**
- Security Team: security@travelai.com
- Incident Response: incidents@travelai.com
- On-Call Engineer: +1-XXX-XXX-XXXX
- Security Lead: security-lead@travelai.com

**External Contacts:**
- AWS Support: AWS Console → Support
- Stripe Support: support@stripe.com
- Security Researcher Reports: security@travelai.com

### 18.4 Additional Resources

**Documentation:**
- [AWS Security Best Practices](https://aws.amazon.com/security/best-practices/)
- [OWASP Top 10](https://owasp.org/www-project-top-ten/)
- [OWASP API Security Top 10](https://owasp.org/www-project-api-security/)
- [CWE Top 25](https://cwe.mitre.org/top25/)
- [NIST Cybersecurity Framework](https://www.nist.gov/cyberframework)

**Internal Documentation:**
- [Architecture Diagrams](./ARCHITECTURE_DIAGRAMS.md)
- [API Documentation](./API_DOCUMENTATION.md)
- [Deployment Runbook](./DEPLOYMENT_RUNBOOK.md)
- [Environment Variables](./ENVIRONMENT_VARIABLES.md)

---

## Document Information

**Version**: 1.0  
**Last Updated**: 2024-01-15  
**Owner**: Security Team  
**Review Cycle**: Quarterly  
**Next Review**: 2024-04-15

**Change Log:**
- 2024-01-15: Initial version created
- [Future updates will be logged here]

**Approval:**
- Security Lead: [Name]
- Engineering Lead: [Name]
- Compliance Officer: [Name]

---

*This document contains security-sensitive information. Distribution should be limited to authorized personnel only.*
