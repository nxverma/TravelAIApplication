# Configuration Module

This directory contains configuration modules for the Travel AI Application.

## Files

### `env.ts`

Centralized environment configuration module that loads, validates, and provides type-safe access to environment variables.

**Key Features:**

- Type-safe environment variable access
- Automatic validation at startup
- Default values for optional variables
- Environment-specific validation rules
- Feature flag management

**Usage:**

```typescript
import { getEnvConfig, isFeatureEnabled, isProduction } from './config/env';

// Get full configuration
const config = getEnvConfig();
console.log(config.API_BASE_URL);

// Check feature flags
if (isFeatureEnabled('FEATURE_AI_CHAT')) {
  // Enable AI chat feature
}

// Check environment
if (isProduction()) {
  // Production-specific logic
}
```

**Available Functions:**

- `getEnvConfig()`: Get the complete environment configuration
- `isFeatureEnabled(feature)`: Check if a feature flag is enabled
- `isProduction()`: Check if running in production
- `isDevelopment()`: Check if running in development
- `isTest()`: Check if running in test environment

### `amplify.ts`

AWS Amplify configuration for Cognito authentication.

**Usage:**

```typescript
import { configureAmplify, getAmplifyConfig } from './config/amplify';

// Initialize Amplify (call once at app startup)
configureAmplify();

// Get Amplify configuration
const config = getAmplifyConfig();
```

**Key Features:**

- Automatic configuration from environment variables
- Cognito User Pool integration
- MFA support configuration
- Password policy settings

## Environment Variables

All environment variables must be prefixed with `VITE_` to be accessible in the frontend.

### Required Variables

```bash
VITE_AWS_REGION=us-east-1
VITE_USER_POOL_ID=us-east-1_XXXXXXXXX
VITE_USER_POOL_CLIENT_ID=xxxxxxxxxxxxxxxxxxxxxxxxxx
VITE_API_BASE_URL=https://api.example.com
```

### Optional Variables

See [ENVIRONMENT_SETUP.md](../../ENVIRONMENT_SETUP.md) for a complete list of optional variables.

## Validation

The `env.ts` module validates all environment variables at startup:

### Validation Rules

1. **Required variables**: Must be present and non-empty
2. **AWS Region**: Must match format `xx-xxxx-#` (e.g., `us-east-1`)
3. **User Pool ID**: Must match format `xx-xxxx-#_XXXXX`
4. **API URL**: Must be a valid URL
5. **Production**: Must use HTTPS for API URLs
6. **Numbers**: Must be valid integers within acceptable ranges

### Validation Errors

If validation fails, the application will throw an `EnvValidationError` with details:

```typescript
try {
  const config = getEnvConfig();
} catch (error) {
  if (error instanceof EnvValidationError) {
    console.error('Configuration error:', error.message);
  }
}
```

## Testing

Unit tests are provided in `env.test.ts`:

```bash
npm test src/config/env.test.ts
```

**Test Coverage:**

- Loading valid configuration
- Default values for optional variables
- Boolean and number parsing
- Missing required variables
- Invalid formats (region, User Pool ID, URL)
- Production-specific validations
- Feature flag checks
- Environment detection

## Adding New Variables

To add a new environment variable:

1. **Update the schema** in `env.ts`:

   ```typescript
   interface EnvSchema {
     // ... existing variables
     NEW_VARIABLE: string;
   }
   ```

2. **Add loading logic** in `loadEnv()`:

   ```typescript
   function loadEnv(): EnvSchema {
     return {
       // ... existing variables
       NEW_VARIABLE: getEnvVar('NEW_VARIABLE', 'default-value'),
     };
   }
   ```

3. **Add validation** in `validateEnv()` (if needed):

   ```typescript
   function validateEnv(env: EnvSchema): void {
     // ... existing validations
     if (!env.NEW_VARIABLE) {
       errors.push('NEW_VARIABLE is required');
     }
   }
   ```

4. **Update `.env.example`**:

   ```bash
   # Description of the new variable
   VITE_NEW_VARIABLE=default-value
   ```

5. **Update documentation**:
   - Add to [ENVIRONMENT_SETUP.md](../../ENVIRONMENT_SETUP.md)
   - Update this README if needed

6. **Add tests** in `env.test.ts`:
   ```typescript
   it('should load NEW_VARIABLE', () => {
     // Test implementation
   });
   ```

## Best Practices

### 1. Always Use the Config Module

❌ **Don't:**

```typescript
const apiUrl = import.meta.env.VITE_API_BASE_URL;
```

✅ **Do:**

```typescript
import { getEnvConfig } from './config/env';
const config = getEnvConfig();
const apiUrl = config.API_BASE_URL;
```

### 2. Check Feature Flags

❌ **Don't:**

```typescript
if (import.meta.env.VITE_FEATURE_AI_CHAT === 'true') {
  // ...
}
```

✅ **Do:**

```typescript
import { isFeatureEnabled } from './config/env';
if (isFeatureEnabled('FEATURE_AI_CHAT')) {
  // ...
}
```

### 3. Environment-Specific Logic

❌ **Don't:**

```typescript
if (import.meta.env.MODE === 'production') {
  // ...
}
```

✅ **Do:**

```typescript
import { isProduction } from './config/env';
if (isProduction()) {
  // ...
}
```

### 4. Validate Early

Initialize configuration at app startup to catch errors early:

```typescript
// main.tsx
import { getEnvConfig } from './config/env';

try {
  // Validate configuration before rendering
  getEnvConfig();

  // Render app
  ReactDOM.createRoot(document.getElementById('root')!).render(
    <App />
  );
} catch (error) {
  console.error('Configuration error:', error);
  // Show error UI
}
```

## Troubleshooting

### Configuration Not Loading

**Problem:** Environment variables are undefined.

**Solutions:**

1. Ensure variables are prefixed with `VITE_`
2. Restart dev server after changing `.env` files
3. Check file is named correctly (`.env.development`)
4. Verify file is in `frontend/` directory

### Validation Errors

**Problem:** Application throws `EnvValidationError`.

**Solutions:**

1. Check error message for specific validation failure
2. Verify variable format matches requirements
3. Ensure all required variables are set
4. Check production-specific rules (HTTPS, etc.)

### Type Errors

**Problem:** TypeScript errors when accessing config.

**Solutions:**

1. Ensure `EnvSchema` interface is up to date
2. Check that variable is added to `loadEnv()` function
3. Verify type annotations are correct

## Related Documentation

- [Environment Setup Guide](../../ENVIRONMENT_SETUP.md) - Complete guide to environment variables
- [Amplify Configuration](../../AMPLIFY_CONFIGURATION.md) - AWS Amplify setup details
- [API Client Setup](../../AXIOS_SETUP.md) - API client configuration

## Support

For issues or questions about configuration:

1. Check this README
2. Review [ENVIRONMENT_SETUP.md](../../ENVIRONMENT_SETUP.md)
3. Check error messages in console
4. Contact the development team
