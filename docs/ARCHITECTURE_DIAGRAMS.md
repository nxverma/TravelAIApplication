# Travel AI Application - Architecture Diagrams

This document contains comprehensive architecture diagrams for the Travel AI Application using Mermaid syntax. These diagrams can be rendered in any markdown viewer that supports Mermaid.

## Table of Contents

1. [High-Level System Architecture](#1-high-level-system-architecture)
2. [AWS Infrastructure Architecture](#2-aws-infrastructure-architecture)
3. [API Gateway and Lambda Architecture](#3-api-gateway-and-lambda-architecture)
4. [Data Flow Diagrams](#4-data-flow-diagrams)
5. [Authentication Flow](#5-authentication-flow)
6. [Search and Recommendation Flow](#6-search-and-recommendation-flow)
7. [Booking Flow](#7-booking-flow)
8. [Notification Flow](#8-notification-flow)
9. [CI/CD Pipeline Architecture](#9-cicd-pipeline-architecture)
10. [Network Architecture](#10-network-architecture)
11. [Monitoring and Observability Architecture](#11-monitoring-and-observability-architecture)

---

## 1. High-Level System Architecture

This diagram shows the three main layers of the application: Frontend, Backend, and Data Layer.

```mermaid
graph TB
    subgraph "Frontend Layer"
        A[React SPA]
        B[AWS Amplify Hosting]
        C[CloudFront CDN]
    end
    
    subgraph "Backend Layer"
        D[API Gateway]
        E[Lambda Functions]
        F[Cognito Auth]
    end
    
    subgraph "Data Layer"
        G[DynamoDB]
        H[Amazon Bedrock]
        I[Kendra/Pinecone]
        J[S3 Storage]
    end
    
    subgraph "External Services"
        K[Rail APIs]
        L[Bus APIs]
        M[Hotel APIs]
        N[Payment APIs]
    end
    
    A --> C
    C --> B
    A --> D
    D --> F
    F --> E
    E --> G
    E --> H
    E --> I
    E --> J
    E --> K
    E --> L
    E --> M
    E --> N
```


## 2. AWS Infrastructure Architecture

Complete AWS service architecture showing all services and their connections.

```mermaid
graph TB
    subgraph "Content Delivery"
        R53[Route 53<br/>DNS]
        CF[CloudFront<br/>CDN]
        AMP[AWS Amplify<br/>Web Hosting]
    end
    
    subgraph "Security & API"
        WAF[AWS WAF<br/>Firewall]
        APIGW[API Gateway<br/>REST APIs]
        COG[Cognito<br/>User Auth]
    end
    
    subgraph "Compute"
        AUTH[Auth Lambda]
        SEARCH[Search Lambda]
        REC[Recommendation Lambda]
        BOOK[Booking Lambda]
        NOTIF[Notification Lambda]
    end
    
    subgraph "AI & ML"
        BED[Amazon Bedrock<br/>Foundation Models]
        KEN[Amazon Kendra<br/>Search]
        PIN[Pinecone<br/>Vector DB]
    end
    
    subgraph "Data Storage"
        DDB[DynamoDB<br/>NoSQL DB]
        S3[S3<br/>Object Storage]
        CACHE[ElastiCache<br/>Redis]
    end
    
    subgraph "Messaging"
        SNS[SNS<br/>Notifications]
        SES[SES<br/>Email]
        PINP[Pinpoint<br/>Push]
    end
    
    subgraph "Monitoring"
        CW[CloudWatch<br/>Logs & Metrics]
        XRAY[X-Ray<br/>Tracing]
        CT[CloudTrail<br/>Audit]
    end
    
    subgraph "Security Services"
        SM[Secrets Manager]
        KMS[KMS<br/>Encryption]
    end
    
    R53 --> CF
    CF --> AMP
    CF --> WAF
    WAF --> APIGW
    APIGW --> COG
    COG --> AUTH
    COG --> SEARCH
    COG --> REC
    COG --> BOOK
    COG --> NOTIF
    
    AUTH --> DDB
    SEARCH --> KEN
    SEARCH --> PIN
    SEARCH --> DDB
    SEARCH --> CACHE
    REC --> BED
    REC --> DDB
    BOOK --> DDB
    BOOK --> S3
    NOTIF --> SNS
    NOTIF --> SES
    NOTIF --> PINP
    
    AUTH --> CW
    SEARCH --> CW
    REC --> CW
    BOOK --> CW
    NOTIF --> CW
    
    AUTH --> XRAY
    SEARCH --> XRAY
    REC --> XRAY
    BOOK --> XRAY
    NOTIF --> XRAY
    
    AUTH --> SM
    BOOK --> SM
    
    DDB --> KMS
    S3 --> KMS
```


## 3. API Gateway and Lambda Architecture

Detailed view of API Gateway endpoints and Lambda function integrations.

```mermaid
graph LR
    subgraph "API Gateway"
        API[API Gateway<br/>REST API]
        AUTH_EP[/auth/*]
        SEARCH_EP[/search/*]
        REC_EP[/recommendations/*]
        BOOK_EP[/bookings/*]
        NOTIF_EP[/notifications/*]
    end
    
    subgraph "Lambda Functions"
        subgraph "Auth Service"
            REG[register.js]
            LOGIN[login.js]
            REFRESH[refresh.js]
            RESET[password-reset.js]
            JWT[jwt-middleware.js]
        end
        
        subgraph "Search Service"
            ORCH[search-orchestrator.js]
            EMB[generate-embedding.js]
            SUGG[search-suggestions.js]
            SCACHE[search-cache.js]
        end
        
        subgraph "Recommendation Service"
            RENG[recommendation-engine.js]
            PERS[personalization-engine.js]
            PREF[user-preference-analyzer.js]
            RCACHE[recommendation-cache.js]
        end
        
        subgraph "Booking Service"
            RAIL[rail-booking-handler.js]
            BUS[bus-booking-integration.js]
            HOTEL[hotel-booking-integration.js]
            PAY[payment-processor.js]
            STATUS[get-booking-status.js]
        end
        
        subgraph "Notification Service"
            NMGR[notification-manager.js]
            SMS[sms-handler.js]
            EMAIL[email templates]
        end
    end
    
    subgraph "Lambda Layers"
        COMMON[Common Utils Layer]
        AWS_SDK[AWS SDK Clients Layer]
        EXT_API[External API Clients Layer]
    end
    
    API --> AUTH_EP
    API --> SEARCH_EP
    API --> REC_EP
    API --> BOOK_EP
    API --> NOTIF_EP
    
    AUTH_EP --> REG
    AUTH_EP --> LOGIN
    AUTH_EP --> REFRESH
    AUTH_EP --> RESET
    
    SEARCH_EP --> ORCH
    ORCH --> EMB
    ORCH --> SUGG
    ORCH --> SCACHE
    
    REC_EP --> RENG
    RENG --> PERS
    RENG --> PREF
    RENG --> RCACHE
    
    BOOK_EP --> RAIL
    BOOK_EP --> BUS
    BOOK_EP --> HOTEL
    BOOK_EP --> PAY
    BOOK_EP --> STATUS
    
    NOTIF_EP --> NMGR
    NMGR --> SMS
    NMGR --> EMAIL
    
    REG -.-> COMMON
    LOGIN -.-> COMMON
    ORCH -.-> COMMON
    RENG -.-> COMMON
    RAIL -.-> COMMON
    
    REG -.-> AWS_SDK
    ORCH -.-> AWS_SDK
    RENG -.-> AWS_SDK
    
    RAIL -.-> EXT_API
    BUS -.-> EXT_API
    HOTEL -.-> EXT_API
```


## 4. Data Flow Diagrams

### 4.1 User Request Flow

```mermaid
sequenceDiagram
    participant User
    participant CloudFront
    participant Amplify
    participant WAF
    participant APIGateway
    participant Cognito
    participant Lambda
    participant DynamoDB
    
    User->>CloudFront: HTTPS Request
    CloudFront->>Amplify: Route to Origin
    Amplify-->>CloudFront: Static Content
    CloudFront-->>User: Cached Response
    
    User->>CloudFront: API Request
    CloudFront->>WAF: Security Check
    WAF->>APIGateway: Validated Request
    APIGateway->>Cognito: Validate JWT Token
    Cognito-->>APIGateway: Token Valid
    APIGateway->>Lambda: Invoke Function
    Lambda->>DynamoDB: Query Data
    DynamoDB-->>Lambda: Return Data
    Lambda-->>APIGateway: Response
    APIGateway-->>CloudFront: JSON Response
    CloudFront-->>User: Final Response
```

### 4.2 Data Write Flow

```mermaid
sequenceDiagram
    participant Client
    participant APIGateway
    participant Lambda
    participant DynamoDB
    participant S3
    participant CloudWatch
    participant SNS
    
    Client->>APIGateway: POST /bookings
    APIGateway->>Lambda: Invoke Booking Handler
    Lambda->>Lambda: Validate Input
    Lambda->>DynamoDB: Write Booking Record
    DynamoDB-->>Lambda: Write Confirmed
    Lambda->>S3: Store Booking Details
    S3-->>Lambda: Storage Confirmed
    Lambda->>CloudWatch: Log Transaction
    Lambda->>SNS: Trigger Notification
    SNS-->>Client: Email Confirmation
    Lambda-->>APIGateway: Success Response
    APIGateway-->>Client: 201 Created
```


## 5. Authentication Flow

Complete authentication flow including registration, login, and token refresh.

```mermaid
sequenceDiagram
    participant User
    participant Frontend
    participant APIGateway
    participant AuthLambda
    participant Cognito
    participant DynamoDB
    participant SES
    
    Note over User,SES: Registration Flow
    User->>Frontend: Enter Registration Details
    Frontend->>APIGateway: POST /auth/register
    APIGateway->>AuthLambda: Invoke register.js
    AuthLambda->>Cognito: Create User
    Cognito-->>AuthLambda: User Created
    AuthLambda->>DynamoDB: Store User Profile
    DynamoDB-->>AuthLambda: Profile Stored
    AuthLambda->>SES: Send Verification Email
    SES-->>User: Verification Email
    AuthLambda-->>APIGateway: Success Response
    APIGateway-->>Frontend: 201 Created
    Frontend-->>User: Registration Success
    
    Note over User,SES: Login Flow
    User->>Frontend: Enter Credentials
    Frontend->>APIGateway: POST /auth/login
    APIGateway->>AuthLambda: Invoke login.js
    AuthLambda->>Cognito: Authenticate User
    Cognito-->>AuthLambda: JWT Tokens (Access + Refresh)
    AuthLambda->>DynamoDB: Update Last Login
    AuthLambda-->>APIGateway: Return Tokens
    APIGateway-->>Frontend: 200 OK + Tokens
    Frontend->>Frontend: Store Tokens in Memory
    Frontend-->>User: Login Success
    
    Note over User,SES: Token Refresh Flow
    Frontend->>APIGateway: POST /auth/refresh
    APIGateway->>AuthLambda: Invoke refresh.js
    AuthLambda->>Cognito: Validate Refresh Token
    Cognito-->>AuthLambda: New Access Token
    AuthLambda-->>APIGateway: Return New Token
    APIGateway-->>Frontend: 200 OK + New Token
    Frontend->>Frontend: Update Stored Token
    
    Note over User,SES: Password Reset Flow
    User->>Frontend: Request Password Reset
    Frontend->>APIGateway: POST /auth/password-reset
    APIGateway->>AuthLambda: Invoke password-reset.js
    AuthLambda->>Cognito: Generate Reset Code
    Cognito-->>AuthLambda: Reset Code
    AuthLambda->>SES: Send Reset Email
    SES-->>User: Reset Email with Code
    User->>Frontend: Enter Code + New Password
    Frontend->>APIGateway: POST /auth/password-reset/confirm
    APIGateway->>AuthLambda: Confirm Reset
    AuthLambda->>Cognito: Update Password
    Cognito-->>AuthLambda: Password Updated
    AuthLambda-->>APIGateway: Success
    APIGateway-->>Frontend: 200 OK
    Frontend-->>User: Password Reset Success
```


## 6. Search and Recommendation Flow

### 6.1 Search Flow

```mermaid
sequenceDiagram
    participant User
    participant Frontend
    participant APIGateway
    participant SearchLambda
    participant EmbeddingLambda
    participant Kendra
    participant Pinecone
    participant DynamoDB
    participant ElastiCache
    participant Bedrock
    
    User->>Frontend: Enter Search Query
    Frontend->>APIGateway: GET /search?q=beach vacation
    APIGateway->>SearchLambda: Invoke search-orchestrator.js
    
    SearchLambda->>ElastiCache: Check Cache
    alt Cache Hit
        ElastiCache-->>SearchLambda: Cached Results
        SearchLambda-->>APIGateway: Return Results
    else Cache Miss
        SearchLambda->>EmbeddingLambda: Generate Embedding
        EmbeddingLambda->>Bedrock: Create Vector Embedding
        Bedrock-->>EmbeddingLambda: Embedding Vector
        EmbeddingLambda-->>SearchLambda: Return Embedding
        
        par Parallel Search
            SearchLambda->>Kendra: Semantic Search
            Kendra-->>SearchLambda: Ranked Results
        and
            SearchLambda->>Pinecone: Vector Similarity Search
            Pinecone-->>SearchLambda: Similar Items
        end
        
        SearchLambda->>DynamoDB: Enrich with Details
        DynamoDB-->>SearchLambda: Full Item Data
        SearchLambda->>SearchLambda: Merge & Rank Results
        SearchLambda->>ElastiCache: Cache Results (5 min TTL)
        SearchLambda-->>APIGateway: Return Results
    end
    
    APIGateway-->>Frontend: Search Results
    Frontend-->>User: Display Results
```

### 6.2 AI Recommendation Flow

```mermaid
sequenceDiagram
    participant User
    participant Frontend
    participant APIGateway
    participant RecLambda
    participant PrefAnalyzer
    participant PersonEngine
    participant DynamoDB
    participant Bedrock
    participant ElastiCache
    
    User->>Frontend: Request Recommendations
    Frontend->>APIGateway: GET /recommendations
    APIGateway->>RecLambda: Invoke recommendation-engine.js
    
    RecLambda->>ElastiCache: Check Cache
    alt Cache Hit
        ElastiCache-->>RecLambda: Cached Recommendations
    else Cache Miss
        RecLambda->>DynamoDB: Fetch User Profile
        DynamoDB-->>RecLambda: User Preferences & History
        
        RecLambda->>PrefAnalyzer: Analyze Preferences
        PrefAnalyzer->>DynamoDB: Get Travel History
        DynamoDB-->>PrefAnalyzer: Past Bookings
        PrefAnalyzer-->>RecLambda: Preference Insights
        
        RecLambda->>PersonEngine: Generate Recommendations
        PersonEngine->>Bedrock: AI Prompt with Context
        Note over PersonEngine,Bedrock: Prompt includes:<br/>- User preferences<br/>- Travel history<br/>- Budget constraints<br/>- Interests
        Bedrock-->>PersonEngine: AI-Generated Recommendations
        PersonEngine-->>RecLambda: Personalized Results
        
        RecLambda->>DynamoDB: Fetch Destination Details
        DynamoDB-->>RecLambda: Full Destination Data
        
        RecLambda->>RecLambda: Rank & Filter Results
        RecLambda->>ElastiCache: Cache (15 min TTL)
        RecLambda->>DynamoDB: Log Recommendation Event
    end
    
    RecLambda-->>APIGateway: Recommendations
    APIGateway-->>Frontend: JSON Response
    Frontend-->>User: Display Personalized Trips
```


## 7. Booking Flow

Complete booking flow including payment processing and confirmation.

```mermaid
sequenceDiagram
    participant User
    participant Frontend
    participant APIGateway
    participant BookingLambda
    participant RailAPI
    participant BusAPI
    participant HotelAPI
    participant PaymentLambda
    participant Stripe
    participant DynamoDB
    participant S3
    participant NotificationLambda
    participant SES
    participant SNS
    
    User->>Frontend: Select Trip & Enter Details
    Frontend->>Frontend: Validate Input
    Frontend->>APIGateway: POST /bookings
    APIGateway->>BookingLambda: Invoke Booking Handler
    
    BookingLambda->>BookingLambda: Validate Request
    
    alt Rail Booking
        BookingLambda->>RailAPI: Check Availability
        RailAPI-->>BookingLambda: Available Seats
        BookingLambda->>RailAPI: Reserve Seats
        RailAPI-->>BookingLambda: Reservation ID
    else Bus Booking
        BookingLambda->>BusAPI: Check Availability
        BusAPI-->>BookingLambda: Available Seats
        BookingLambda->>BusAPI: Reserve Seats
        BusAPI-->>BookingLambda: Reservation ID
    else Hotel Booking
        BookingLambda->>HotelAPI: Check Availability
        HotelAPI-->>BookingLambda: Available Rooms
        BookingLambda->>HotelAPI: Reserve Room
        HotelAPI-->>BookingLambda: Reservation ID
    end
    
    BookingLambda->>PaymentLambda: Process Payment
    PaymentLambda->>Stripe: Create Payment Intent
    Stripe-->>PaymentLambda: Payment Intent ID
    PaymentLambda-->>BookingLambda: Payment Pending
    
    BookingLambda->>DynamoDB: Create Booking Record (PENDING)
    DynamoDB-->>BookingLambda: Booking ID
    
    BookingLambda-->>APIGateway: Return Booking ID + Payment Intent
    APIGateway-->>Frontend: 201 Created
    
    Frontend->>Frontend: Show Payment Form
    User->>Frontend: Enter Payment Details
    Frontend->>Stripe: Confirm Payment
    Stripe-->>Frontend: Payment Success
    
    Stripe->>APIGateway: Webhook: payment_intent.succeeded
    APIGateway->>PaymentLambda: Process Webhook
    PaymentLambda->>DynamoDB: Update Booking Status (CONFIRMED)
    
    alt Rail Booking
        PaymentLambda->>RailAPI: Confirm Booking
        RailAPI-->>PaymentLambda: Confirmation Code
    else Bus Booking
        PaymentLambda->>BusAPI: Confirm Booking
        BusAPI-->>PaymentLambda: Confirmation Code
    else Hotel Booking
        PaymentLambda->>HotelAPI: Confirm Booking
        HotelAPI-->>PaymentLambda: Confirmation Code
    end
    
    PaymentLambda->>S3: Store Booking Details
    S3-->>PaymentLambda: Stored
    
    PaymentLambda->>NotificationLambda: Trigger Notification
    
    par Send Notifications
        NotificationLambda->>SES: Send Confirmation Email
        SES-->>User: Email Confirmation
    and
        NotificationLambda->>SNS: Send SMS Alert
        SNS-->>User: SMS Confirmation
    end
    
    PaymentLambda-->>APIGateway: Webhook Processed
    
    Frontend->>APIGateway: GET /bookings/{id}
    APIGateway->>BookingLambda: Get Booking Status
    BookingLambda->>DynamoDB: Query Booking
    DynamoDB-->>BookingLambda: Booking Details
    BookingLambda-->>APIGateway: Booking Data
    APIGateway-->>Frontend: 200 OK
    Frontend-->>User: Show Confirmation Page
```


## 8. Notification Flow

Multi-channel notification system for emails, SMS, and push notifications.

```mermaid
sequenceDiagram
    participant Event
    participant NotificationLambda
    participant DynamoDB
    participant SES
    participant SNS
    participant Pinpoint
    participant User
    
    Note over Event,User: Booking Confirmation Notification
    Event->>NotificationLambda: Trigger (Booking Confirmed)
    NotificationLambda->>DynamoDB: Get User Preferences
    DynamoDB-->>NotificationLambda: Notification Settings
    
    NotificationLambda->>NotificationLambda: Load Email Template
    NotificationLambda->>NotificationLambda: Populate Template Data
    
    alt Email Enabled
        NotificationLambda->>SES: Send Email
        SES->>SES: Apply Template
        SES-->>User: Booking Confirmation Email
        SES-->>NotificationLambda: Email Sent
    end
    
    alt SMS Enabled
        NotificationLambda->>SNS: Publish SMS
        SNS-->>User: SMS Alert
        SNS-->>NotificationLambda: SMS Sent
    end
    
    alt Push Enabled
        NotificationLambda->>Pinpoint: Send Push Notification
        Pinpoint-->>User: Mobile Push
        Pinpoint-->>NotificationLambda: Push Sent
    end
    
    NotificationLambda->>DynamoDB: Log Notification Event
    DynamoDB-->>NotificationLambda: Logged
    
    Note over Event,User: Travel Reminder Notification
    Event->>NotificationLambda: Scheduled Event (24h before)
    NotificationLambda->>DynamoDB: Get Upcoming Bookings
    DynamoDB-->>NotificationLambda: Booking Details
    
    NotificationLambda->>NotificationLambda: Generate Reminder Content
    
    par Send Multi-Channel Reminder
        NotificationLambda->>SES: Send Reminder Email
        SES-->>User: Travel Reminder Email
    and
        NotificationLambda->>SNS: Send Reminder SMS
        SNS-->>User: Travel Reminder SMS
    and
        NotificationLambda->>Pinpoint: Send Push Reminder
        Pinpoint-->>User: Travel Reminder Push
    end
    
    NotificationLambda->>DynamoDB: Update Notification Status
```

### 8.1 Notification Preference Management

```mermaid
graph TB
    subgraph "User Preferences"
        A[User Dashboard]
        B[Notification Settings]
    end
    
    subgraph "Preference Storage"
        C[DynamoDB User Table]
        D[Notification Preferences Object]
    end
    
    subgraph "Notification Channels"
        E[Email via SES]
        F[SMS via SNS]
        G[Push via Pinpoint]
    end
    
    subgraph "Notification Types"
        H[Booking Confirmations]
        I[Travel Reminders]
        J[Price Alerts]
        K[Promotional]
    end
    
    A --> B
    B --> C
    C --> D
    
    D --> E
    D --> F
    D --> G
    
    E --> H
    E --> I
    E --> J
    E --> K
    
    F --> H
    F --> I
    
    G --> H
    G --> I
    G --> J
```


## 9. CI/CD Pipeline Architecture

Complete CI/CD pipeline from code commit to production deployment.

```mermaid
graph TB
    subgraph "Source Control"
        A[GitHub Repository]
        B[Feature Branch]
        C[Main Branch]
    end
    
    subgraph "CI Pipeline - GitHub Actions"
        D[Checkout Code]
        E[Install Dependencies]
        F[Run Linters]
        G[Run Unit Tests]
        H[Run Integration Tests]
        I[Build Artifacts]
        J[Security Scan]
    end
    
    subgraph "Build & Package"
        K[Build Frontend]
        L[Build Lambda Functions]
        M[Synthesize CDK]
        N[Create Deployment Package]
    end
    
    subgraph "Dev Environment"
        O[Deploy to Dev]
        P[Run E2E Tests]
        Q[Smoke Tests]
    end
    
    subgraph "Staging Environment"
        R[Manual Approval]
        S[Deploy to Staging]
        T[Integration Tests]
        U[Performance Tests]
    end
    
    subgraph "Production Environment"
        V[Manual Approval]
        W[Deploy to Production]
        X[Health Checks]
        Y[Monitoring]
    end
    
    subgraph "Rollback"
        Z[Detect Failure]
        AA[Automatic Rollback]
        AB[Notify Team]
    end
    
    B --> A
    A --> C
    C --> D
    D --> E
    E --> F
    F --> G
    G --> H
    H --> I
    I --> J
    J --> K
    J --> L
    J --> M
    K --> N
    L --> N
    M --> N
    N --> O
    O --> P
    P --> Q
    Q --> R
    R --> S
    S --> T
    T --> U
    U --> V
    V --> W
    W --> X
    X --> Y
    
    X --> Z
    Y --> Z
    Z --> AA
    AA --> AB
```

### 9.1 Detailed CI/CD Workflow

```mermaid
sequenceDiagram
    participant Dev as Developer
    participant GH as GitHub
    participant GHA as GitHub Actions
    participant Test as Test Suite
    participant CDK as AWS CDK
    participant DevEnv as Dev Environment
    participant StgEnv as Staging Environment
    participant ProdEnv as Production Environment
    participant Monitor as CloudWatch
    
    Dev->>GH: Push to Feature Branch
    GH->>GHA: Trigger CI Workflow
    
    GHA->>GHA: Checkout Code
    GHA->>GHA: Install Dependencies
    GHA->>GHA: Run ESLint
    GHA->>Test: Run Unit Tests
    Test-->>GHA: Tests Pass
    GHA->>Test: Run Integration Tests
    Test-->>GHA: Tests Pass
    GHA->>GHA: Build Frontend
    GHA->>GHA: Build Lambda Functions
    GHA-->>Dev: CI Success
    
    Dev->>GH: Create Pull Request
    GH->>GHA: Trigger PR Checks
    GHA->>Test: Run Full Test Suite
    Test-->>GHA: All Tests Pass
    GHA-->>GH: PR Checks Pass
    
    Dev->>GH: Merge to Main
    GH->>GHA: Trigger CD Workflow
    
    GHA->>CDK: Synthesize CloudFormation
    CDK-->>GHA: Templates Generated
    
    GHA->>DevEnv: Deploy Infrastructure
    DevEnv-->>GHA: Deployment Success
    GHA->>DevEnv: Deploy Lambda Functions
    DevEnv-->>GHA: Functions Deployed
    GHA->>DevEnv: Deploy Frontend
    DevEnv-->>GHA: Frontend Deployed
    
    GHA->>Test: Run E2E Tests on Dev
    Test-->>GHA: E2E Tests Pass
    
    GHA->>GHA: Wait for Manual Approval
    Dev->>GHA: Approve Staging Deployment
    
    GHA->>StgEnv: Deploy to Staging
    StgEnv-->>GHA: Deployment Success
    GHA->>Test: Run Integration Tests
    Test-->>GHA: Tests Pass
    GHA->>Test: Run Performance Tests
    Test-->>GHA: Performance OK
    
    GHA->>GHA: Wait for Manual Approval
    Dev->>GHA: Approve Production Deployment
    
    GHA->>ProdEnv: Deploy to Production
    ProdEnv-->>GHA: Deployment Success
    GHA->>ProdEnv: Run Health Checks
    ProdEnv-->>GHA: Health OK
    
    GHA->>Monitor: Enable Monitoring
    Monitor->>Monitor: Track Metrics
    
    alt Deployment Failure
        Monitor->>GHA: Error Rate Spike
        GHA->>ProdEnv: Automatic Rollback
        ProdEnv-->>GHA: Rollback Complete
        GHA->>Dev: Send Alert
    end
```


## 10. Network Architecture

VPC, subnets, security groups, and network flow.

```mermaid
graph TB
    subgraph "AWS Cloud"
        subgraph "VPC - 10.0.0.0/16"
            subgraph "Public Subnet - 10.0.1.0/24 - AZ-1a"
                A[NAT Gateway]
                B[Application Load Balancer]
            end
            
            subgraph "Public Subnet - 10.0.2.0/24 - AZ-1b"
                C[NAT Gateway]
                D[Application Load Balancer]
            end
            
            subgraph "Private Subnet - 10.0.10.0/24 - AZ-1a"
                E[Lambda Functions]
                F[ElastiCache]
            end
            
            subgraph "Private Subnet - 10.0.11.0/24 - AZ-1b"
                G[Lambda Functions]
                H[ElastiCache]
            end
            
            subgraph "Data Subnet - 10.0.20.0/24 - AZ-1a"
                I[DynamoDB VPC Endpoint]
                J[S3 VPC Endpoint]
            end
            
            subgraph "Data Subnet - 10.0.21.0/24 - AZ-1b"
                K[DynamoDB VPC Endpoint]
                L[S3 VPC Endpoint]
            end
        end
        
        subgraph "Security Groups"
            M[ALB Security Group<br/>Inbound: 443 from Internet]
            N[Lambda Security Group<br/>Outbound: 443 to AWS Services]
            O[Cache Security Group<br/>Inbound: 6379 from Lambda SG]
        end
        
        subgraph "Network ACLs"
            P[Public Subnet NACL<br/>Allow HTTP/HTTPS]
            Q[Private Subnet NACL<br/>Allow Internal Traffic]
        end
    end
    
    subgraph "Internet"
        R[Users]
        S[External APIs]
    end
    
    R --> B
    R --> D
    B --> E
    D --> G
    E --> F
    G --> H
    E --> I
    E --> J
    G --> K
    G --> L
    E --> A
    G --> C
    A --> S
    C --> S
    
    M -.-> B
    M -.-> D
    N -.-> E
    N -.-> G
    O -.-> F
    O -.-> H
    P -.-> A
    P -.-> C
    Q -.-> E
    Q -.-> G
```

### 10.1 Security Group Rules

```mermaid
graph LR
    subgraph "Internet Gateway"
        A[0.0.0.0/0]
    end
    
    subgraph "ALB Security Group"
        B[Port 443 HTTPS]
        C[Port 80 HTTP]
    end
    
    subgraph "Lambda Security Group"
        D[Outbound 443 to AWS Services]
        E[Outbound 443 to External APIs]
        F[Outbound 6379 to ElastiCache]
    end
    
    subgraph "ElastiCache Security Group"
        G[Inbound 6379 from Lambda SG]
    end
    
    subgraph "VPC Endpoints Security Group"
        H[Inbound 443 from Lambda SG]
    end
    
    A -->|HTTPS| B
    A -->|HTTP Redirect| C
    B -->|Forward| D
    D -->|Query| F
    D -->|API Calls| E
    D -->|VPC Endpoint| H
    F -->|Cache Access| G
```

### 10.2 Network Flow

```mermaid
flowchart TB
    A[Internet] -->|HTTPS| B[CloudFront]
    B -->|Origin Request| C[ALB]
    C -->|Route| D{Request Type}
    
    D -->|Static Content| E[S3 via VPC Endpoint]
    D -->|API Request| F[Lambda in Private Subnet]
    
    F -->|Data Access| G[DynamoDB via VPC Endpoint]
    F -->|Cache Access| H[ElastiCache in Private Subnet]
    F -->|External API| I[NAT Gateway]
    I -->|Internet| J[External Services]
    
    F -->|AI Request| K[Bedrock via VPC Endpoint]
    F -->|Search| L[Kendra via VPC Endpoint]
    
    E -->|Response| C
    G -->|Response| F
    H -->|Response| F
    J -->|Response| I
    I -->|Response| F
    K -->|Response| F
    L -->|Response| F
    
    F -->|Response| C
    C -->|Response| B
    B -->|Response| A
```


## 11. Monitoring and Observability Architecture

Complete monitoring, logging, and alerting infrastructure.

```mermaid
graph TB
    subgraph "Application Layer"
        A[Frontend - Amplify]
        B[API Gateway]
        C[Lambda Functions]
        D[DynamoDB]
        E[External APIs]
    end
    
    subgraph "Logging"
        F[CloudWatch Logs]
        G[Log Groups]
        H[Log Streams]
        I[Logs Insights]
    end
    
    subgraph "Metrics"
        J[CloudWatch Metrics]
        K[Custom Metrics]
        L[Lambda Metrics]
        M[API Gateway Metrics]
        N[DynamoDB Metrics]
    end
    
    subgraph "Tracing"
        O[AWS X-Ray]
        P[Service Map]
        Q[Trace Analysis]
        R[Performance Insights]
    end
    
    subgraph "Dashboards"
        S[CloudWatch Dashboards]
        T[API Performance Dashboard]
        U[Lambda Performance Dashboard]
        V[Business Metrics Dashboard]
        W[Cost Dashboard]
    end
    
    subgraph "Alerting"
        X[CloudWatch Alarms]
        Y[SNS Topics]
        Z[Email Notifications]
        AA[Slack Integration]
        AB[PagerDuty]
    end
    
    subgraph "Audit & Compliance"
        AC[CloudTrail]
        AD[AWS Config]
        AE[Security Hub]
    end
    
    A --> F
    B --> F
    C --> F
    D --> F
    
    A --> J
    B --> M
    C --> L
    D --> N
    
    B --> O
    C --> O
    E --> O
    
    F --> G
    G --> H
    H --> I
    
    J --> K
    M --> J
    L --> J
    N --> J
    
    O --> P
    O --> Q
    O --> R
    
    J --> S
    K --> S
    S --> T
    S --> U
    S --> V
    S --> W
    
    J --> X
    K --> X
    X --> Y
    Y --> Z
    Y --> AA
    Y --> AB
    
    A --> AC
    B --> AC
    C --> AC
    D --> AC
    
    AC --> AD
    AD --> AE
```

### 11.1 Monitoring Data Flow

```mermaid
sequenceDiagram
    participant App as Application
    participant CWL as CloudWatch Logs
    participant CWM as CloudWatch Metrics
    participant XRay as AWS X-Ray
    participant Alarm as CloudWatch Alarms
    participant SNS as SNS Topic
    participant Team as Operations Team
    
    Note over App,Team: Normal Operation
    App->>CWL: Write Logs
    App->>CWM: Publish Metrics
    App->>XRay: Send Trace Data
    
    CWL->>CWL: Aggregate Logs
    CWM->>CWM: Aggregate Metrics
    XRay->>XRay: Build Service Map
    
    CWM->>Alarm: Evaluate Metrics
    Alarm->>Alarm: Check Thresholds
    
    Note over App,Team: Error Condition
    App->>CWM: High Error Rate
    CWM->>Alarm: Metric Exceeds Threshold
    Alarm->>Alarm: Alarm State: ALARM
    Alarm->>SNS: Publish Alert
    
    par Notify Team
        SNS->>Team: Email Alert
        SNS->>Team: Slack Message
        SNS->>Team: PagerDuty Incident
    end
    
    Team->>CWL: Query Logs
    CWL-->>Team: Error Details
    Team->>XRay: Analyze Traces
    XRay-->>Team: Request Flow
    
    Team->>App: Deploy Fix
    App->>CWM: Normal Error Rate
    CWM->>Alarm: Metric Below Threshold
    Alarm->>Alarm: Alarm State: OK
    Alarm->>SNS: Publish Recovery
    SNS->>Team: Recovery Notification
```

### 11.2 CloudWatch Dashboard Layout

```mermaid
graph TB
    subgraph "API Performance Dashboard"
        A1[Request Count Widget]
        A2[Latency Widget p50/p95/p99]
        A3[Error Rate Widget]
        A4[Throttle Count Widget]
    end
    
    subgraph "Lambda Performance Dashboard"
        B1[Invocation Count Widget]
        B2[Duration Widget]
        B3[Error Count Widget]
        B4[Concurrent Executions Widget]
        B5[Throttles Widget]
    end
    
    subgraph "Database Performance Dashboard"
        C1[Read Capacity Widget]
        C2[Write Capacity Widget]
        C3[Throttled Requests Widget]
        C4[Query Latency Widget]
    end
    
    subgraph "Business Metrics Dashboard"
        D1[Active Users Widget]
        D2[Bookings Count Widget]
        D3[Revenue Widget]
        D4[Conversion Rate Widget]
    end
    
    subgraph "Cost Dashboard"
        E1[Daily Cost Widget]
        E2[Service Cost Breakdown Widget]
        E3[Budget vs Actual Widget]
        E4[Cost Forecast Widget]
    end
```

### 11.3 Alarm Configuration

```mermaid
graph LR
    subgraph "Critical Alarms - P1"
        A1[API Error Rate > 5%]
        A2[Lambda Errors > 10/min]
        A3[DynamoDB Throttling]
        A4[Payment Processing Failure]
    end
    
    subgraph "Warning Alarms - P2"
        B1[API Latency > 2s]
        B2[Lambda Duration > 10s]
        B3[Cache Hit Rate < 70%]
        B4[Cost Anomaly Detected]
    end
    
    subgraph "Info Alarms - P3"
        C1[High Traffic Alert]
        C2[Low Disk Space]
        C3[Certificate Expiry Warning]
    end
    
    subgraph "Notification Channels"
        D1[PagerDuty - P1]
        D2[Slack - P1, P2]
        D3[Email - All]
    end
    
    A1 --> D1
    A2 --> D1
    A3 --> D1
    A4 --> D1
    
    A1 --> D2
    A2 --> D2
    A3 --> D2
    A4 --> D2
    B1 --> D2
    B2 --> D2
    B3 --> D2
    B4 --> D2
    
    A1 --> D3
    A2 --> D3
    A3 --> D3
    A4 --> D3
    B1 --> D3
    B2 --> D3
    B3 --> D3
    B4 --> D3
    C1 --> D3
    C2 --> D3
    C3 --> D3
```


## 12. Data Model Architecture

DynamoDB table structures and relationships.

```mermaid
erDiagram
    USERS ||--o{ BOOKINGS : creates
    USERS ||--o{ PREFERENCES : has
    USERS ||--o{ TRAVEL_HISTORY : has
    BOOKINGS ||--o{ NOTIFICATIONS : triggers
    BOOKINGS }o--|| TRAVEL_DATA : references
    
    USERS {
        string userId PK
        string email
        string name
        string passwordHash
        object preferences
        array travelHistory
        timestamp createdAt
        timestamp updatedAt
        timestamp lastLogin
    }
    
    BOOKINGS {
        string bookingId PK
        string userId SK
        string type
        string status
        object details
        object providerInfo
        number totalCost
        timestamp bookingDate
        timestamp travelDate
        timestamp createdAt
        timestamp updatedAt
    }
    
    TRAVEL_DATA {
        string locationId PK
        string category SK
        string name
        string description
        number rating
        array images
        array vectorEmbedding
        object metadata
        timestamp updatedAt
    }
    
    PREFERENCES {
        string userId PK
        string preferenceType SK
        object settings
        timestamp updatedAt
    }
    
    TRAVEL_HISTORY {
        string userId PK
        timestamp travelDate SK
        string destination
        string bookingId
        number rating
        string review
    }
    
    NOTIFICATIONS {
        string notificationId PK
        string userId SK
        string type
        string channel
        string status
        object content
        timestamp sentAt
        timestamp readAt
    }
```

### 12.1 DynamoDB Access Patterns

```mermaid
graph TB
    subgraph "User Access Patterns"
        A1[Get User by ID]
        A2[Get User by Email - GSI]
        A3[Update User Preferences]
        A4[Get User Travel History]
    end
    
    subgraph "Booking Access Patterns"
        B1[Create Booking]
        B2[Get Booking by ID]
        B3[Get User Bookings - Query by userId]
        B4[Get Bookings by Status - GSI]
        B5[Update Booking Status]
        B6[Cancel Booking]
    end
    
    subgraph "Search Access Patterns"
        C1[Search by Location - GSI]
        C2[Search by Category]
        C3[Vector Similarity Search]
        C4[Get Popular Destinations - GSI]
    end
    
    subgraph "Notification Access Patterns"
        D1[Create Notification]
        D2[Get User Notifications]
        D3[Mark as Read]
        D4[Get Unread Count]
    end
    
    subgraph "DynamoDB Tables"
        E1[Users Table]
        E2[Bookings Table]
        E3[TravelData Table]
        E4[Notifications Table]
    end
    
    A1 --> E1
    A2 --> E1
    A3 --> E1
    A4 --> E1
    
    B1 --> E2
    B2 --> E2
    B3 --> E2
    B4 --> E2
    B5 --> E2
    B6 --> E2
    
    C1 --> E3
    C2 --> E3
    C3 --> E3
    C4 --> E3
    
    D1 --> E4
    D2 --> E4
    D3 --> E4
    D4 --> E4
```


## 13. Frontend Architecture

React application structure and state management.

```mermaid
graph TB
    subgraph "React Application"
        A[App.tsx - Root Component]
        B[React Router]
        C[Route Components]
    end
    
    subgraph "Pages"
        D[LandingPage]
        E[LoginPage]
        F[RegisterPage]
        G[SearchResultsPage]
        H[TripDetailsPage]
        I[BookingPage]
        J[DashboardPage]
        K[UserProfilePage]
    end
    
    subgraph "Components"
        L[SearchInput]
        M[TripCard]
        N[FilterSidebar]
        O[BookingSummary]
        P[PaymentForm]
        Q[ChatWidget]
        R[LoadingSpinner]
        S[ErrorBoundary]
    end
    
    subgraph "State Management - Zustand"
        T[authStore]
        U[searchStore]
        V[bookingStore]
        W[chatStore]
        X[uiStore]
    end
    
    subgraph "Services"
        Y[api.ts - Axios Client]
        Z[authService.ts]
        AA[chatService.ts]
        AB[errorHandler.ts]
    end
    
    subgraph "Hooks"
        AC[useAuth]
        AD[useSearch]
        AE[useBooking]
        AF[useLoading]
    end
    
    A --> B
    B --> C
    C --> D
    C --> E
    C --> F
    C --> G
    C --> H
    C --> I
    C --> J
    C --> K
    
    G --> L
    G --> M
    G --> N
    I --> O
    I --> P
    J --> Q
    
    D --> R
    E --> R
    A --> S
    
    L --> T
    L --> U
    M --> U
    O --> V
    P --> V
    Q --> W
    
    AC --> T
    AD --> U
    AE --> V
    AF --> X
    
    Y --> Z
    Y --> AA
    Y --> AB
    
    Z --> T
    AA --> W
```

### 13.1 State Management Flow

```mermaid
sequenceDiagram
    participant Component
    participant Store
    participant Service
    participant API
    participant Backend
    
    Note over Component,Backend: User Action Flow
    Component->>Store: Dispatch Action
    Store->>Store: Update State (Optimistic)
    Store-->>Component: Re-render with New State
    
    Store->>Service: Call Service Method
    Service->>API: HTTP Request
    API->>Backend: API Call
    Backend-->>API: Response
    API-->>Service: Parsed Data
    
    alt Success
        Service-->>Store: Update with Server Data
        Store-->>Component: Re-render with Confirmed State
    else Error
        Service-->>Store: Revert Optimistic Update
        Store-->>Component: Show Error State
        Component->>Component: Display Error Message
    end
```

### 13.2 Component Hierarchy

```mermaid
graph TB
    A[App]
    B[ErrorBoundary]
    C[Router]
    D[Layout]
    E[Header]
    F[Navigation]
    G[Main Content]
    H[Footer]
    
    I[SearchResultsPage]
    J[SearchInput]
    K[FilterSidebar]
    L[Results Grid]
    M[TripCard]
    N[Pagination]
    
    O[BookingPage]
    P[BookingSummary]
    Q[TravelerDetailsForm]
    R[PaymentForm]
    S[BookingConfirmation]
    
    A --> B
    B --> C
    C --> D
    D --> E
    D --> G
    D --> H
    E --> F
    
    G --> I
    I --> J
    I --> K
    I --> L
    L --> M
    I --> N
    
    G --> O
    O --> P
    O --> Q
    O --> R
    O --> S
```


## 14. Deployment Architecture

Multi-environment deployment strategy.

```mermaid
graph TB
    subgraph "Development Environment"
        A1[dev.travelai.com]
        A2[API Gateway - Dev]
        A3[Lambda Functions - Dev]
        A4[DynamoDB - Dev Tables]
        A5[Cognito - Dev User Pool]
    end
    
    subgraph "Staging Environment"
        B1[staging.travelai.com]
        B2[API Gateway - Staging]
        B3[Lambda Functions - Staging]
        B4[DynamoDB - Staging Tables]
        B5[Cognito - Staging User Pool]
    end
    
    subgraph "Production Environment"
        C1[travelai.com]
        C2[API Gateway - Production]
        C3[Lambda Functions - Production]
        C4[DynamoDB - Production Tables]
        C5[Cognito - Production User Pool]
        C6[Multi-AZ Deployment]
        C7[Auto Scaling]
    end
    
    subgraph "Shared Services"
        D1[CloudFront Distribution]
        D2[Route 53 DNS]
        D3[ACM Certificates]
        D4[CloudWatch Monitoring]
        D5[X-Ray Tracing]
    end
    
    A1 --> A2
    A2 --> A3
    A3 --> A4
    A3 --> A5
    
    B1 --> B2
    B2 --> B3
    B3 --> B4
    B3 --> B5
    
    C1 --> C2
    C2 --> C3
    C3 --> C4
    C3 --> C5
    C3 --> C6
    C3 --> C7
    
    D2 --> A1
    D2 --> B1
    D2 --> C1
    D1 --> A1
    D1 --> B1
    D1 --> C1
    D3 --> A1
    D3 --> B1
    D3 --> C1
    
    A3 --> D4
    B3 --> D4
    C3 --> D4
    A3 --> D5
    B3 --> D5
    C3 --> D5
```

### 14.1 Blue-Green Deployment

```mermaid
sequenceDiagram
    participant LB as Load Balancer
    participant Blue as Blue Environment<br/>(Current Production)
    participant Green as Green Environment<br/>(New Version)
    participant Monitor as Monitoring
    participant DNS as Route 53
    
    Note over Blue,Green: Initial State - Blue is Live
    LB->>Blue: 100% Traffic
    
    Note over Blue,Green: Deploy New Version to Green
    Green->>Green: Deploy Application
    Green->>Green: Run Health Checks
    Green-->>Monitor: Health Status OK
    
    Note over Blue,Green: Gradual Traffic Shift
    LB->>Blue: 90% Traffic
    LB->>Green: 10% Traffic
    Monitor->>Monitor: Monitor Metrics
    
    alt Metrics OK
        LB->>Blue: 50% Traffic
        LB->>Green: 50% Traffic
        Monitor->>Monitor: Continue Monitoring
        
        LB->>Blue: 10% Traffic
        LB->>Green: 90% Traffic
        Monitor->>Monitor: Final Check
        
        LB->>Green: 100% Traffic
        DNS->>DNS: Update Alias to Green
        Note over Blue,Green: Green is Now Production
        
        Blue->>Blue: Keep as Rollback Option
    else Metrics Degraded
        LB->>Blue: 100% Traffic
        LB->>Green: 0% Traffic
        Note over Blue,Green: Rollback to Blue
        Green->>Green: Investigate Issues
    end
```

### 14.2 CDK Stack Dependencies

```mermaid
graph TB
    A[TravelAIStack - Main]
    B[NetworkStack]
    C[SecretsStack]
    D[AuthStack]
    E[DataStack]
    F[LambdaLayersStack]
    G[LambdaRolesStack]
    H[ApiStack]
    I[AIStack]
    J[NotificationStack]
    K[MonitoringStack]
    L[BudgetStack]
    M[AmplifyStack]
    
    A --> B
    A --> C
    B --> D
    B --> E
    C --> D
    B --> F
    C --> G
    D --> H
    E --> H
    F --> H
    G --> H
    E --> I
    C --> I
    E --> J
    C --> J
    H --> K
    I --> K
    J --> K
    K --> L
    H --> M
    D --> M
    
    style A fill:#e1f5ff
    style B fill:#fff4e1
    style C fill:#ffe1e1
    style D fill:#e1ffe1
    style H fill:#f0e1ff
```


## 15. Security Architecture

Comprehensive security layers and controls.

```mermaid
graph TB
    subgraph "Perimeter Security"
        A[AWS WAF]
        B[DDoS Protection]
        C[Rate Limiting]
        D[Geo-blocking]
    end
    
    subgraph "Network Security"
        E[VPC]
        F[Security Groups]
        G[Network ACLs]
        H[Private Subnets]
        I[VPC Endpoints]
    end
    
    subgraph "Application Security"
        J[API Gateway]
        K[Cognito Authorizer]
        L[JWT Validation]
        M[Input Validation]
        N[CORS Configuration]
    end
    
    subgraph "Data Security"
        O[Encryption at Rest]
        P[Encryption in Transit]
        Q[KMS Keys]
        R[Secrets Manager]
        S[IAM Roles]
    end
    
    subgraph "Monitoring & Compliance"
        T[CloudTrail]
        U[AWS Config]
        V[Security Hub]
        W[GuardDuty]
        X[Access Analyzer]
    end
    
    A --> J
    B --> A
    C --> A
    D --> A
    
    J --> E
    E --> F
    E --> G
    E --> H
    E --> I
    
    J --> K
    K --> L
    J --> M
    J --> N
    
    H --> O
    J --> P
    O --> Q
    L --> R
    K --> S
    
    A --> T
    J --> T
    E --> U
    F --> U
    T --> V
    U --> V
    E --> W
    S --> X
```

### 15.1 Authentication & Authorization Flow

```mermaid
sequenceDiagram
    participant User
    participant Frontend
    participant CloudFront
    participant WAF
    participant APIGateway
    participant Authorizer
    participant Cognito
    participant Lambda
    participant DynamoDB
    
    User->>Frontend: Access Protected Resource
    Frontend->>Frontend: Check JWT Token
    
    alt Token Expired
        Frontend->>APIGateway: POST /auth/refresh
        APIGateway->>Lambda: Refresh Token
        Lambda->>Cognito: Validate Refresh Token
        Cognito-->>Lambda: New Access Token
        Lambda-->>Frontend: New Token
        Frontend->>Frontend: Store New Token
    end
    
    Frontend->>CloudFront: API Request + JWT
    CloudFront->>WAF: Security Check
    WAF->>WAF: Check Rate Limits
    WAF->>WAF: Validate Request Pattern
    WAF-->>APIGateway: Request Allowed
    
    APIGateway->>Authorizer: Validate JWT
    Authorizer->>Cognito: Verify Token Signature
    Cognito-->>Authorizer: Token Valid + Claims
    Authorizer->>Authorizer: Check Permissions
    
    alt Authorized
        Authorizer-->>APIGateway: Allow + User Context
        APIGateway->>Lambda: Invoke with Context
        Lambda->>DynamoDB: Query with User ID
        DynamoDB-->>Lambda: User Data
        Lambda-->>APIGateway: Response
        APIGateway-->>Frontend: 200 OK
    else Unauthorized
        Authorizer-->>APIGateway: Deny
        APIGateway-->>Frontend: 403 Forbidden
    end
```

### 15.2 Data Encryption Flow

```mermaid
graph LR
    subgraph "Data at Rest"
        A[DynamoDB Tables]
        B[S3 Buckets]
        C[EBS Volumes]
    end
    
    subgraph "KMS Encryption"
        D[Customer Master Key]
        E[Data Encryption Keys]
        F[Key Rotation]
    end
    
    subgraph "Data in Transit"
        G[TLS 1.2+]
        H[ACM Certificates]
        I[HTTPS Only]
    end
    
    subgraph "Secrets Management"
        J[API Keys]
        K[Database Credentials]
        L[JWT Secrets]
    end
    
    subgraph "Secrets Manager"
        M[Encrypted Storage]
        N[Automatic Rotation]
        O[Access Logging]
    end
    
    A --> D
    B --> D
    C --> D
    D --> E
    D --> F
    
    G --> H
    H --> I
    
    J --> M
    K --> M
    L --> M
    M --> N
    M --> O
```


## 16. Cost Optimization Architecture

Cost monitoring and optimization strategies.

```mermaid
graph TB
    subgraph "Cost Monitoring"
        A[AWS Cost Explorer]
        B[Cost Allocation Tags]
        C[Budget Alerts]
        D[Cost Anomaly Detection]
    end
    
    subgraph "Serverless Optimization"
        E[Lambda Right-sizing]
        F[Provisioned Concurrency]
        G[Reserved Capacity]
        H[On-Demand Scaling]
    end
    
    subgraph "Storage Optimization"
        I[S3 Lifecycle Policies]
        J[Intelligent Tiering]
        K[DynamoDB On-Demand]
        L[CloudFront Caching]
    end
    
    subgraph "Compute Optimization"
        M[Lambda Memory Tuning]
        N[Cold Start Reduction]
        O[Connection Pooling]
        P[Batch Processing]
    end
    
    subgraph "Monitoring Costs"
        Q[CloudWatch Logs Retention]
        R[Metrics Filtering]
        S[X-Ray Sampling]
        T[Log Aggregation]
    end
    
    A --> B
    A --> C
    A --> D
    
    E --> F
    E --> G
    E --> H
    
    I --> J
    K --> L
    
    M --> N
    O --> P
    
    Q --> R
    S --> T
    
    B --> E
    B --> I
    B --> M
    B --> Q
```

### 16.1 Cost Breakdown by Service

```mermaid
pie title Monthly AWS Cost Distribution
    "Lambda Compute" : 25
    "DynamoDB" : 20
    "API Gateway" : 15
    "CloudFront CDN" : 12
    "Bedrock AI" : 10
    "S3 Storage" : 8
    "CloudWatch" : 5
    "Cognito" : 3
    "Other Services" : 2
```

### 16.2 Budget Alert Flow

```mermaid
sequenceDiagram
    participant Service as AWS Services
    participant CE as Cost Explorer
    participant Budget as AWS Budgets
    participant SNS as SNS Topic
    participant Team as DevOps Team
    participant Lambda as Cost Optimizer Lambda
    
    Service->>CE: Usage Data
    CE->>CE: Aggregate Costs
    CE->>Budget: Update Actual Spend
    
    Budget->>Budget: Compare to Threshold
    
    alt 80% of Budget
        Budget->>SNS: Warning Alert
        SNS->>Team: Email Warning
        Team->>Team: Review Usage
    end
    
    alt 100% of Budget
        Budget->>SNS: Critical Alert
        SNS->>Team: Email + Slack Alert
        SNS->>Lambda: Trigger Optimization
        Lambda->>Lambda: Analyze High-Cost Resources
        Lambda->>Team: Optimization Recommendations
    end
    
    alt Cost Anomaly Detected
        CE->>Budget: Unusual Spending Pattern
        Budget->>SNS: Anomaly Alert
        SNS->>Team: Immediate Investigation
        Team->>CE: Analyze Cost Spike
        CE-->>Team: Service Breakdown
    end
```


## 17. Disaster Recovery Architecture

Backup, recovery, and business continuity planning.

```mermaid
graph TB
    subgraph "Backup Strategy"
        A[DynamoDB PITR]
        B[S3 Versioning]
        C[Lambda Versions]
        D[CloudFormation Templates]
    end
    
    subgraph "Multi-Region Setup"
        E[Primary Region<br/>US-East-1]
        F[Secondary Region<br/>EU-West-1]
        G[DynamoDB Global Tables]
        H[S3 Cross-Region Replication]
    end
    
    subgraph "Failover Mechanisms"
        I[Route 53 Health Checks]
        J[Automatic Failover]
        K[Manual Failover]
        L[Traffic Routing Policy]
    end
    
    subgraph "Recovery Procedures"
        M[Automated Recovery]
        N[Manual Recovery]
        O[Data Restoration]
        P[Service Validation]
    end
    
    subgraph "Monitoring & Alerts"
        Q[Health Check Monitoring]
        R[Failover Alerts]
        S[Recovery Validation]
        T[Incident Response]
    end
    
    A --> E
    B --> E
    C --> E
    D --> E
    
    E --> G
    E --> H
    G --> F
    H --> F
    
    I --> J
    I --> K
    J --> L
    K --> L
    
    L --> M
    L --> N
    M --> O
    N --> O
    O --> P
    
    I --> Q
    J --> R
    P --> S
    R --> T
```

### 17.1 Disaster Recovery Flow

```mermaid
sequenceDiagram
    participant Primary as Primary Region
    participant Monitor as Health Monitor
    participant Route53 as Route 53
    participant Secondary as Secondary Region
    participant Team as Operations Team
    participant Users as End Users
    
    Note over Primary,Users: Normal Operation
    Users->>Route53: Request
    Route53->>Primary: Route Traffic
    Primary-->>Users: Response
    
    Primary->>Monitor: Health Check
    Monitor-->>Primary: Healthy
    
    Note over Primary,Users: Disaster Scenario
    Primary->>Primary: Service Degradation
    Primary->>Monitor: Health Check Failed
    Monitor->>Monitor: Retry Health Check (3 attempts)
    Monitor->>Route53: Mark Primary Unhealthy
    
    Route53->>Route53: Evaluate Failover Policy
    Route53->>Secondary: Route Traffic
    Route53->>Team: Send Failover Alert
    
    Users->>Route53: Request
    Route53->>Secondary: Route to Secondary
    Secondary-->>Users: Response
    
    Team->>Primary: Investigate Issue
    Team->>Primary: Apply Fix
    Primary->>Monitor: Health Check
    Monitor-->>Primary: Healthy
    
    Monitor->>Route53: Mark Primary Healthy
    Route53->>Route53: Gradual Traffic Shift
    Route53->>Primary: Resume Primary Traffic
    Route53->>Team: Failback Complete
```

### 17.2 RTO and RPO Targets

```mermaid
graph LR
    subgraph "Recovery Objectives"
        A[RTO: 15 minutes<br/>Recovery Time Objective]
        B[RPO: 5 minutes<br/>Recovery Point Objective]
    end
    
    subgraph "Critical Services"
        C[Authentication: RTO 5min]
        D[Booking: RTO 10min]
        E[Search: RTO 15min]
        F[Notifications: RTO 30min]
    end
    
    subgraph "Data Recovery"
        G[DynamoDB: RPO 5min<br/>Point-in-Time Recovery]
        H[S3: RPO 0min<br/>Cross-Region Replication]
        I[Lambda: RPO 0min<br/>Version Control]
    end
    
    A --> C
    A --> D
    A --> E
    A --> F
    
    B --> G
    B --> H
    B --> I
```


## 18. System Integration Overview

Complete system integration showing all components working together.

```mermaid
graph TB
    subgraph "User Layer"
        U1[Web Browser]
        U2[Mobile App]
    end
    
    subgraph "CDN & Security"
        C1[Route 53]
        C2[CloudFront]
        C3[AWS WAF]
    end
    
    subgraph "Application Layer"
        A1[Amplify Hosting]
        A2[API Gateway]
        A3[Cognito]
    end
    
    subgraph "Business Logic"
        L1[Auth Lambda]
        L2[Search Lambda]
        L3[Recommendation Lambda]
        L4[Booking Lambda]
        L5[Notification Lambda]
    end
    
    subgraph "AI & Search"
        AI1[Amazon Bedrock]
        AI2[Amazon Kendra]
        AI3[Pinecone Vector DB]
    end
    
    subgraph "Data Layer"
        D1[DynamoDB]
        D2[S3]
        D3[ElastiCache]
    end
    
    subgraph "External Services"
        E1[Rail APIs]
        E2[Bus APIs]
        E3[Hotel APIs]
        E4[Payment APIs]
    end
    
    subgraph "Messaging"
        M1[SNS]
        M2[SES]
        M3[Pinpoint]
    end
    
    subgraph "Observability"
        O1[CloudWatch]
        O2[X-Ray]
        O3[CloudTrail]
    end
    
    U1 --> C1
    U2 --> C1
    C1 --> C2
    C2 --> C3
    C3 --> A1
    C3 --> A2
    
    A2 --> A3
    A3 --> L1
    A3 --> L2
    A3 --> L3
    A3 --> L4
    A3 --> L5
    
    L2 --> AI1
    L2 --> AI2
    L2 --> AI3
    L3 --> AI1
    
    L1 --> D1
    L2 --> D1
    L3 --> D1
    L4 --> D1
    L5 --> D1
    
    L2 --> D3
    L3 --> D3
    
    L4 --> D2
    
    L4 --> E1
    L4 --> E2
    L4 --> E3
    L4 --> E4
    
    L5 --> M1
    L5 --> M2
    L5 --> M3
    
    L1 --> O1
    L2 --> O1
    L3 --> O1
    L4 --> O1
    L5 --> O1
    
    L1 --> O2
    L2 --> O2
    L3 --> O2
    L4 --> O2
    L5 --> O2
    
    A2 --> O3
    A3 --> O3
```

---

## Diagram Usage Guide

### Viewing Diagrams

These Mermaid diagrams can be viewed in:

1. **GitHub**: Automatically rendered in markdown files
2. **VS Code**: Install "Markdown Preview Mermaid Support" extension
3. **Online Editors**: 
   - [Mermaid Live Editor](https://mermaid.live/)
   - [Mermaid Chart](https://www.mermaidchart.com/)
4. **Documentation Sites**: GitBook, Docusaurus, MkDocs with Mermaid plugin

### Diagram Types Used

- **Graph TB/LR**: Top-to-bottom or left-to-right flowcharts
- **Sequence Diagrams**: Show interactions over time
- **Entity Relationship Diagrams**: Database schema relationships
- **Pie Charts**: Cost distribution visualization
- **Flowcharts**: Process flows and decision trees

### Customization

To customize these diagrams:

1. Copy the Mermaid code block
2. Paste into [Mermaid Live Editor](https://mermaid.live/)
3. Modify as needed
4. Export as PNG/SVG or copy updated code back

### Key Diagram Sections

| Section | Purpose | Audience |
|---------|---------|----------|
| High-Level Architecture | System overview | All stakeholders |
| AWS Infrastructure | Cloud resources | DevOps, Architects |
| API & Lambda | Service details | Backend developers |
| Data Flows | Request/response patterns | Developers, QA |
| Authentication | Security flows | Security team, Developers |
| Search & AI | ML integration | Data scientists, Developers |
| Booking | Business logic | Product, Developers |
| Notifications | Messaging system | Developers, Product |
| CI/CD | Deployment pipeline | DevOps, Release managers |
| Network | VPC and security | Network engineers, Security |
| Monitoring | Observability | Operations, SRE |
| Data Models | Database schema | Database admins, Developers |
| Frontend | React architecture | Frontend developers |
| Deployment | Environment strategy | DevOps, Release managers |
| Security | Security controls | Security team, Compliance |
| Cost Optimization | Cost management | Finance, DevOps |
| Disaster Recovery | Business continuity | Operations, Management |

### Maintenance

Update these diagrams when:

- Adding new AWS services
- Changing API endpoints
- Modifying data models
- Updating deployment strategies
- Adding new features
- Changing security policies

### Related Documentation

- [Design Document](../.kiro/specs/travel-ai-application/design.md)
- [Requirements Document](../.kiro/specs/travel-ai-application/requirements.md)
- [AWS Architecture](../aws-architecture.md)
- [API Documentation](./API_DOCUMENTATION.md)
- [Deployment Runbook](./DEPLOYMENT_RUNBOOK.md)

---

**Document Version**: 1.0  
**Last Updated**: 2024  
**Maintained By**: Development Team
