# Travel AI Application - Documentation

Welcome to the Travel AI Application documentation. This directory contains comprehensive documentation for developers, API consumers, and system administrators.

## Documentation Index

### API Documentation

- **[API Documentation](./API_DOCUMENTATION.md)** - Complete API reference with detailed endpoint descriptions, request/response formats, authentication, and error handling
- **[API Quick Reference](./API_QUICK_REFERENCE.md)** - Quick reference guide with endpoint summaries, common examples, and error codes
- **[Postman Collection Guide](./POSTMAN_COLLECTION.md)** - Guide for testing the API using Postman, including collection setup and testing workflows

### Infrastructure Documentation

Located in `infrastructure/docs/`:

- **[Auth Stack](../infrastructure/docs/auth-stack.md)** - AWS Cognito authentication and authorization setup
- **[Data Stack](../infrastructure/docs/data-stack.md)** - DynamoDB tables and S3 buckets configuration
- **[AI Stack](../infrastructure/docs/ai-stack.md)** - Amazon Bedrock and AI services setup
- **[Notification Stack](../infrastructure/docs/notification-stack.md)** - SNS, SES, and Pinpoint configuration
- **[Monitoring Stack](../infrastructure/docs/monitoring-stack.md)** - CloudWatch and X-Ray observability
- **[Lambda Layers Stack](../infrastructure/docs/lambda-layers-stack.md)** - Shared Lambda layers
- **[Lambda Roles Stack](../infrastructure/docs/lambda-roles-stack.md)** - IAM roles and permissions
- **[Secrets Stack](../infrastructure/docs/secrets-stack.md)** - AWS Secrets Manager configuration
- **[Search Service Guide](../infrastructure/docs/search-service-guide.md)** - Vector search implementation
- **[Bedrock Setup](../infrastructure/docs/bedrock-setup.md)** - Amazon Bedrock configuration guide

### Service Documentation

#### Authentication Service
- **[Auth README](../lambda/functions/auth/README.md)** - Authentication Lambda functions documentation
- **[Integration Tests](../lambda/functions/auth/INTEGRATION_TESTS.md)** - Auth service integration testing

#### Search Service
- **[Implementation Summary](../lambda/functions/search/IMPLEMENTATION_SUMMARY.md)** - Search service overview
- **[Caching](../lambda/functions/search/CACHING.md)** - Search caching strategy
- **[Integration Tests](../lambda/functions/search/INTEGRATION_TESTS.md)** - Search service testing

#### Recommendation Service
- **[Recommendations README](../lambda/functions/recommendations/README.md)** - AI recommendation engine documentation
- **[Prompt Templates](../lambda/functions/recommendations/PROMPT_TEMPLATES.md)** - AI prompt engineering guide
- **[Personalization](../lambda/functions/recommendations/PERSONALIZATION.md)** - Personalization engine details
- **[User Preference Analysis](../lambda/functions/recommendations/USER_PREFERENCE_ANALYSIS.md)** - Preference analysis system
- **[Caching](../lambda/functions/recommendations/CACHING.md)** - Recommendation caching

#### Booking Service
- **[Integration Tests](../lambda/functions/booking/INTEGRATION_TESTS.md)** - Booking service testing
- **[Test Documentation](../lambda/functions/booking/TEST_DOCUMENTATION.md)** - Unit test documentation
- **[Rail Booking Integration](../lambda/functions/booking/RAIL_BOOKING_INTEGRATION.md)** - Rail API integration

#### Notification Service
- **[Notifications README](../lambda/functions/notifications/README.md)** - Multi-channel notification system
- **[SMS Implementation](../lambda/functions/notifications/SMS_IMPLEMENTATION.md)** - SMS notification setup
- **[Email Templates](../lambda/functions/notifications/templates/README.md)** - Email template management

### Frontend Documentation

Located in `frontend/`:

- **[Environment Setup](../frontend/ENVIRONMENT_SETUP.md)** - Frontend environment configuration
- **[Amplify Configuration](../frontend/AMPLIFY_CONFIGURATION.md)** - AWS Amplify setup
- **[Axios Setup](../frontend/AXIOS_SETUP.md)** - API client configuration
- **[Zustand Configuration](../frontend/ZUSTAND_CONFIGURATION.md)** - State management setup
- **[Router Setup](../frontend/ROUTER_SETUP.md)** - React Router configuration
- **[Tailwind Configuration](../frontend/TAILWIND_CONFIGURATION.md)** - Styling setup
- **[API Client](../frontend/src/services/API_CLIENT.md)** - API service documentation
- **[Error Handling](../frontend/src/services/ERROR_HANDLING.md)** - Error handling patterns
- **[API Interceptors](../frontend/src/services/API_INTERCEPTORS.md)** - Request/response interceptors

## Getting Started

### For API Consumers

1. Start with the **[API Quick Reference](./API_QUICK_REFERENCE.md)** for a high-level overview
2. Review the **[API Documentation](./API_DOCUMENTATION.md)** for detailed endpoint information
3. Use the **[Postman Collection Guide](./POSTMAN_COLLECTION.md)** to test the API
4. Check authentication requirements and obtain API credentials

### For Developers

1. Review the **[Infrastructure README](../infrastructure/README.md)** for deployment setup
2. Read service-specific documentation in `lambda/functions/` directories
3. Check the **[Frontend README](../frontend/README.md)** for UI development
4. Review test documentation for each service

### For System Administrators

1. Review infrastructure documentation in `infrastructure/docs/`
2. Check monitoring and observability setup
3. Review security and IAM configuration
4. Understand backup and disaster recovery procedures

## API Overview

### Base URLs

- **Development**: `https://api-dev.travelai.com/v1`
- **Staging**: `https://api-staging.travelai.com/v1`
- **Production**: `https://api.travelai.com/v1`

### Authentication

All API endpoints require JWT authentication via the `Authorization` header:

```http
Authorization: Bearer <access_token>
```

Obtain tokens via the `/auth/login` endpoint.

### Rate Limits

- **Per User**: 100 requests/minute
- **Per IP**: 200 requests/minute
- **Burst**: 20 requests/second

### Service Endpoints

- **Authentication**: `/auth/*` - User registration, login, token management
- **Search**: `/search/*` - Destination search and suggestions
- **Recommendations**: `/recommendations/*` - AI-powered travel recommendations
- **Bookings**: `/bookings/*` - Travel booking management
- **Notifications**: `/notifications/*` - Multi-channel notifications

## Architecture Overview

```
┌─────────────────┐
│  Frontend (React)│
│  AWS Amplify    │
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│  API Gateway    │
│  + Cognito Auth │
└────────┬────────┘
         │
         ├──────────────┬──────────────┬──────────────┬──────────────┐
         ▼              ▼              ▼              ▼              ▼
    ┌────────┐    ┌────────┐    ┌────────┐    ┌────────┐    ┌────────┐
    │  Auth  │    │ Search │    │Recomm- │    │Booking │    │Notifi- │
    │Lambda  │    │Lambda  │    │endation│    │Lambda  │    │cation  │
    │        │    │        │    │Lambda  │    │        │    │Lambda  │
    └────┬───┘    └───┬────┘    └───┬────┘    └───┬────┘    └───┬────┘
         │            │              │             │             │
         ▼            ▼              ▼             ▼             ▼
    ┌────────────────────────────────────────────────────────────────┐
    │                        DynamoDB Tables                          │
    │  Users  │  Bookings  │  TravelData  │  NotificationPreferences │
    └────────────────────────────────────────────────────────────────┘
                           │
                           ▼
                    ┌──────────────┐
                    │ Amazon Bedrock│
                    │ (AI Models)   │
                    └──────────────┘
```

## Key Features

### AI-Powered Recommendations
- Personalized travel suggestions using Amazon Bedrock (Claude 3)
- Context-aware recommendations based on user preferences and history
- Multiple recommendation categories (destinations, hotels, activities)

### Vector Search
- Semantic search using vector embeddings
- Natural language query support
- Relevance-based ranking

### Multi-Channel Notifications
- Email notifications via Amazon SES
- SMS notifications via Amazon SNS
- Push notifications via Amazon Pinpoint
- User preference management

### Secure Authentication
- AWS Cognito user management
- JWT token-based authentication
- Refresh token support
- Password reset functionality

### Booking Management
- Integration with external booking APIs (rail, bus, hotel)
- Booking status tracking
- Cancellation and refund processing

## Support and Resources

### Documentation
- API Documentation: This directory
- Infrastructure Docs: `infrastructure/docs/`
- Service Docs: `lambda/functions/*/README.md`
- Frontend Docs: `frontend/` directory

### Support Channels
- **Email**: api-support@travelai.com
- **Documentation**: https://docs.travelai.com
- **Status Page**: https://status.travelai.com

### Development Resources
- **GitHub Repository**: [Link to repository]
- **CI/CD Pipeline**: GitHub Actions
- **Monitoring**: CloudWatch Dashboards
- **Logs**: CloudWatch Logs

## Contributing

For information on contributing to the Travel AI Application:

1. Review the architecture and design documentation
2. Check service-specific README files for implementation details
3. Follow the testing guidelines in each service directory
4. Ensure all tests pass before submitting changes
5. Update documentation for any API or functionality changes

## Version Information

- **API Version**: 1.0
- **Documentation Version**: 1.0.0
- **Last Updated**: 2024-01-15

## License

Copyright © 2024 Travel AI Application. All rights reserved.

