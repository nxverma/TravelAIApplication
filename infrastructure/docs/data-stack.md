# Data Stack Documentation

## Overview

The Data Stack creates and manages DynamoDB tables and S3 buckets for the Travel AI application. It provides persistent storage for user data, bookings, travel content, static assets, and backups.

## Tables

### 1. Users Table

**Purpose**: Store user profiles, preferences, and travel history.

**Configuration**:
- **Table Name**: `travel-ai-users-{stage}`
- **Partition Key**: `userId` (String)
- **Billing Mode**: Pay-per-request (on-demand)
- **Encryption**: AWS-managed encryption at rest
- **Streams**: Enabled (NEW_AND_OLD_IMAGES)
- **Point-in-Time Recovery**: Enabled in production

**Global Secondary Indexes**:
- **EmailIndex**: Allows querying users by email address
  - Partition Key: `email` (String)
  - Projection: ALL

**Data Model**:
```typescript
interface User {
  userId: string;           // PK
  email: string;            // GSI
  name: string;
  preferences: {
    budget: string;
    interests: string[];
    travelStyle: string;
  };
  travelHistory: string[];
  createdAt: string;
  updatedAt: string;
}
```

### 2. Bookings Table

**Purpose**: Store travel bookings and reservations.

**Configuration**:
- **Table Name**: `travel-ai-bookings-{stage}`
- **Partition Key**: `bookingId` (String)
- **Sort Key**: `userId` (String)
- **Billing Mode**: Pay-per-request (on-demand)
- **Encryption**: AWS-managed encryption at rest
- **Streams**: Enabled (NEW_AND_OLD_IMAGES)
- **Point-in-Time Recovery**: Enabled in production

**Global Secondary Indexes**:
- **UserIdIndex**: Query all bookings for a specific user
  - Partition Key: `userId` (String)
  - Sort Key: `createdAt` (String)
  - Projection: ALL

- **StatusIndex**: Query bookings by status
  - Partition Key: `status` (String)
  - Sort Key: `createdAt` (String)
  - Projection: ALL

**Data Model**:
```typescript
interface Booking {
  bookingId: string;        // PK
  userId: string;           // SK, GSI
  type: 'flight' | 'hotel' | 'package';
  status: 'pending' | 'confirmed' | 'cancelled';  // GSI
  details: {
    destination: string;
    startDate: string;
    endDate: string;
    travelers: number;
    totalCost: number;
  };
  providerInfo: {
    provider: string;
    confirmationCode: string;
  };
  createdAt: string;        // GSI SK
  updatedAt: string;
}
```

### 3. TravelData Table

**Purpose**: Store destination information, activities, and travel content.

**Configuration**:
- **Table Name**: `travel-ai-travel-data-{stage}`
- **Partition Key**: `locationId` (String)
- **Sort Key**: `category` (String)
- **Billing Mode**: Pay-per-request (on-demand)
- **Encryption**: AWS-managed encryption at rest
- **Point-in-Time Recovery**: Enabled in production

**Global Secondary Indexes**:
- **CategoryIndex**: Query travel data by category and rating
  - Partition Key: `category` (String)
  - Sort Key: `ratings` (Number)
  - Projection: ALL

**Data Model**:
```typescript
interface TravelData {
  locationId: string;       // PK
  category: string;         // SK, GSI (food|sightseeing|activity)
  name: string;
  description: string;
  ratings: number;          // GSI SK
  images: string[];
  vectorEmbedding: number[];
  metadata: Record<string, any>;
}
```

## Access Patterns

### Users Table
1. Get user by userId (primary key)
2. Find user by email (EmailIndex)
3. Update user preferences
4. Add to travel history

### Bookings Table
1. Get booking by bookingId (primary key)
2. List all bookings for a user (UserIdIndex)
3. Query bookings by status (StatusIndex)
4. Update booking status
5. Cancel booking

### TravelData Table
1. Get location details (primary key)
2. List all categories for a location (query on PK)
3. Find top-rated items by category (CategoryIndex)
4. Search by vector embedding (for AI recommendations)

## DynamoDB Streams

Both Users and Bookings tables have DynamoDB Streams enabled. These streams can be used for:

- **Real-time notifications**: Trigger Lambda functions when bookings are created/updated
- **Data synchronization**: Keep search indexes updated
- **Analytics**: Track user behavior and booking patterns
- **Audit logging**: Maintain a history of changes

## S3 Buckets

### 1. Static Assets Bucket

**Purpose**: Store static assets such as destination images, user-uploaded photos, documents, and media files.

**Configuration**:
- **Bucket Name**: `travel-ai-static-assets-{stage}-{account-id}`
- **Encryption**: S3-managed encryption (SSE-S3)
- **Public Access**: Blocked (all public access blocked)
- **Versioning**: Disabled
- **CORS**: Enabled for frontend access
  - Allowed Methods: GET, PUT, POST
  - Allowed Origins: * (should be restricted to frontend domain in production)
  - Max Age: 3000 seconds

**Lifecycle Rules**:
- Delete old versions after 30 days (if versioning is enabled)

**Removal Policy**:
- Development: DESTROY (bucket deleted with stack)
- Production: RETAIN (bucket preserved when stack is destroyed)

**Use Cases**:
- Destination images and photos
- User profile pictures
- Travel itinerary documents
- Marketing materials
- Frontend assets (if not using CloudFront)

### 2. Backups Bucket

**Purpose**: Store DynamoDB exports, application backups, and archived data.

**Configuration**:
- **Bucket Name**: `travel-ai-backups-{stage}-{account-id}`
- **Encryption**: S3-managed encryption (SSE-S3)
- **Public Access**: Blocked (all public access blocked)
- **Versioning**: Enabled
- **CORS**: Not configured (internal use only)

**Lifecycle Rules**:
- Transition to Infrequent Access (IA) after 30 days
- Transition to Glacier after 90 days
- Delete objects after 365 days

**Removal Policy**:
- All environments: RETAIN (bucket always preserved)

**Use Cases**:
- DynamoDB table exports
- Application configuration backups
- Log archives
- Disaster recovery data
- Compliance and audit records

## Cost Optimization

### DynamoDB
- **On-Demand Billing**: Tables use pay-per-request billing mode, which is cost-effective for unpredictable workloads
- **No Provisioned Capacity**: No need to manage read/write capacity units
- **Efficient Indexes**: GSIs are designed to support specific query patterns without over-indexing

### S3 Buckets
- **Lifecycle Policies**: Automatic transition to cheaper storage classes (IA, Glacier)
- **Intelligent Tiering**: Consider enabling for unpredictable access patterns
- **Object Expiration**: Automatic deletion of old backups after 365 days
- **No Versioning on Static Assets**: Reduces storage costs for frequently updated files

## Security

### DynamoDB
- **Encryption at Rest**: All tables use AWS-managed encryption
- **Encryption in Transit**: All API calls use TLS 1.2+
- **IAM Policies**: Access controlled through IAM roles and policies
- **VPC Endpoints**: Traffic stays within AWS network via VPC endpoints

### S3 Buckets
- **Encryption at Rest**: All buckets use S3-managed encryption (SSE-S3)
- **Block Public Access**: All public access is blocked by default
- **Bucket Policies**: Access controlled through IAM roles and bucket policies
- **Versioning**: Enabled on backups bucket for data protection
- **CORS Configuration**: Restricted to specific origins (should be tightened in production)

## Backup and Recovery

### DynamoDB Tables

#### Development Environment
- Point-in-time recovery: Disabled
- Removal policy: DESTROY (tables deleted when stack is destroyed)

#### Production Environment
- Point-in-time recovery: Enabled (35-day retention)
- Removal policy: RETAIN (tables preserved when stack is destroyed)

### S3 Buckets

#### Static Assets Bucket
- Development: Auto-delete on stack removal
- Production: Retained on stack removal
- Versioning: Disabled (use CloudFront for caching)

#### Backups Bucket
- All environments: Always retained
- Versioning: Enabled for data protection
- Lifecycle policies: Automatic archival to Glacier

## Monitoring

The following CloudWatch metrics are automatically available:

- **ConsumedReadCapacityUnits**: Read capacity consumed
- **ConsumedWriteCapacityUnits**: Write capacity consumed
- **UserErrors**: Client-side errors (4xx)
- **SystemErrors**: Server-side errors (5xx)
- **ThrottledRequests**: Requests throttled due to capacity limits

## Outputs

The stack exports the following values:

### DynamoDB Tables
- `TravelAI-UsersTableName-{stage}`: Users table name
- `TravelAI-UsersTableArn-{stage}`: Users table ARN
- `TravelAI-BookingsTableName-{stage}`: Bookings table name
- `TravelAI-BookingsTableArn-{stage}`: Bookings table ARN
- `TravelAI-TravelDataTableName-{stage}`: TravelData table name
- `TravelAI-TravelDataTableArn-{stage}`: TravelData table ARN

### S3 Buckets
- `TravelAI-StaticAssetsBucketName-{stage}`: Static assets bucket name
- `TravelAI-StaticAssetsBucketArn-{stage}`: Static assets bucket ARN
- `TravelAI-BackupsBucketName-{stage}`: Backups bucket name
- `TravelAI-BackupsBucketArn-{stage}`: Backups bucket ARN

These outputs can be imported by other stacks (e.g., Lambda functions) to access the tables and buckets.

## Usage Example

```typescript
import { TravelAIStack } from './lib/travel-ai-stack';

const app = new cdk.App();
const stack = new TravelAIStack(app, 'TravelAIStack', {
  stage: 'dev',
});

// Access tables
const usersTable = stack.dataStack.usersTable;
const bookingsTable = stack.dataStack.bookingsTable;
const travelDataTable = stack.dataStack.travelDataTable;

// Access buckets
const staticAssetsBucket = stack.dataStack.staticAssetsBucket;
const backupsBucket = stack.dataStack.backupsBucket;

// Grant Lambda function read/write access
usersTable.grantReadWriteData(myLambdaFunction);
staticAssetsBucket.grantReadWrite(myLambdaFunction);
backupsBucket.grantWrite(myBackupLambdaFunction);
```

## S3 Access Patterns

### Static Assets Bucket
1. Upload destination images from admin panel
2. Serve images to frontend via CloudFront
3. Store user-uploaded profile pictures
4. Host travel itinerary PDFs

### Backups Bucket
1. Export DynamoDB tables for disaster recovery
2. Archive CloudWatch logs
3. Store application configuration snapshots
4. Maintain audit trail for compliance

## Future Enhancements

### DynamoDB
- **Global Tables**: Multi-region replication for disaster recovery
- **DAX**: DynamoDB Accelerator for caching hot data
- **Time-to-Live (TTL)**: Automatic expiration of old data
- **Backup Plans**: Automated backup schedules with AWS Backup

### S3 Buckets
- **CloudFront Integration**: CDN for static assets with edge caching
- **S3 Transfer Acceleration**: Faster uploads for global users
- **Object Lock**: Compliance mode for immutable backups
- **Intelligent Tiering**: Automatic cost optimization based on access patterns
- **Cross-Region Replication**: Disaster recovery for critical assets
