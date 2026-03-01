import { describe, it, expect, beforeEach } from 'vitest';
import { EnvValidationError } from './env';

/**
 * Environment Configuration Tests
 *
 * Note: These tests run against the actual .env.test file configuration.
 * The env module uses a singleton pattern, so we test the loaded configuration
 * rather than mocking individual variables.
 */

describe('Environment Configuration', () => {
  describe('getEnvConfig', () => {
    it('should load environment configuration from .env.test', async () => {
      // Dynamically import to get fresh config
      const { getEnvConfig } = await import('./env');
      const config = getEnvConfig();

      // Verify required fields are present
      expect(config.AWS_REGION).toBeDefined();
      expect(config.USER_POOL_ID).toBeDefined();
      expect(config.USER_POOL_CLIENT_ID).toBeDefined();
      expect(config.API_BASE_URL).toBeDefined();
      expect(config.APP_ENV).toBe('test');
    });

    it('should have valid AWS region format', async () => {
      const { getEnvConfig } = await import('./env');
      const config = getEnvConfig();

      // AWS region format: xx-xxxx-#
      expect(config.AWS_REGION).toMatch(/^[a-z]{2}-[a-z]+-\d+$/);
    });

    it('should have valid API URL', async () => {
      const { getEnvConfig } = await import('./env');
      const config = getEnvConfig();

      // Should be a valid URL
      expect(() => new URL(config.API_BASE_URL)).not.toThrow();
    });

    it('should parse boolean environment variables correctly', async () => {
      const { getEnvConfig } = await import('./env');
      const config = getEnvConfig();

      // Feature flags should be booleans
      expect(typeof config.FEATURE_AI_CHAT).toBe('boolean');
      expect(typeof config.FEATURE_VOICE_SEARCH).toBe('boolean');
      expect(typeof config.ENABLE_DEBUG_LOGS).toBe('boolean');
    });

    it('should parse number environment variables correctly', async () => {
      const { getEnvConfig } = await import('./env');
      const config = getEnvConfig();

      // Numeric configs should be numbers
      expect(typeof config.API_TIMEOUT).toBe('number');
      expect(typeof config.API_MAX_RETRIES).toBe('number');
      expect(typeof config.MAX_SEARCH_RESULTS).toBe('number');

      // Should be positive numbers
      expect(config.API_TIMEOUT).toBeGreaterThan(0);
      expect(config.API_MAX_RETRIES).toBeGreaterThan(0);
      expect(config.MAX_SEARCH_RESULTS).toBeGreaterThan(0);
    });

    it('should have all required configuration fields', async () => {
      const { getEnvConfig } = await import('./env');
      const config = getEnvConfig();

      // Required AWS fields
      expect(config.AWS_REGION).toBeTruthy();
      expect(config.USER_POOL_ID).toBeTruthy();
      expect(config.USER_POOL_CLIENT_ID).toBeTruthy();

      // Required API fields
      expect(config.API_BASE_URL).toBeTruthy();
      expect(config.API_TIMEOUT).toBeTruthy();

      // Required app fields
      expect(config.APP_NAME).toBeTruthy();
      expect(config.APP_VERSION).toBeTruthy();
      expect(config.APP_ENV).toBeTruthy();
    });

    it('should validate API timeout is within acceptable range', async () => {
      const { getEnvConfig } = await import('./env');
      const config = getEnvConfig();

      // API timeout should be reasonable (between 1s and 60s)
      expect(config.API_TIMEOUT).toBeGreaterThanOrEqual(1000);
      expect(config.API_TIMEOUT).toBeLessThanOrEqual(60000);
    });
  });

  describe('Feature Flags', () => {
    it('should check if feature is enabled', async () => {
      const { isFeatureEnabled } = await import('./env');

      // Should return boolean values
      const aiChatEnabled = isFeatureEnabled('FEATURE_AI_CHAT');
      const voiceSearchEnabled = isFeatureEnabled('FEATURE_VOICE_SEARCH');

      expect(typeof aiChatEnabled).toBe('boolean');
      expect(typeof voiceSearchEnabled).toBe('boolean');
    });

    it('should have all feature flags defined', async () => {
      const { getEnvConfig } = await import('./env');
      const config = getEnvConfig();

      expect(typeof config.FEATURE_AI_CHAT).toBe('boolean');
      expect(typeof config.FEATURE_VOICE_SEARCH).toBe('boolean');
      expect(typeof config.FEATURE_SOCIAL_SHARING).toBe('boolean');
      expect(typeof config.FEATURE_OFFLINE_MODE).toBe('boolean');
      expect(typeof config.FEATURE_PUSH_NOTIFICATIONS).toBe('boolean');
    });
  });

  describe('Environment Checks', () => {
    it('should detect test environment', async () => {
      const { isTest, isProduction, isDevelopment } = await import('./env');

      expect(isTest()).toBe(true);
      expect(isProduction()).toBe(false);
      expect(isDevelopment()).toBe(false);
    });

    it('should have correct environment value', async () => {
      const { getEnvConfig } = await import('./env');
      const config = getEnvConfig();

      expect(config.APP_ENV).toBe('test');
    });
  });

  describe('EnvValidationError', () => {
    it('should be an instance of Error', () => {
      const error = new EnvValidationError('Test error');

      expect(error).toBeInstanceOf(Error);
      expect(error.name).toBe('EnvValidationError');
      expect(error.message).toBe('Test error');
    });
  });

  describe('Configuration Immutability', () => {
    it('should return the same config instance on multiple calls', async () => {
      const { getEnvConfig } = await import('./env');

      const config1 = getEnvConfig();
      const config2 = getEnvConfig();

      // Should be the same object (singleton pattern)
      expect(config1).toBe(config2);
    });
  });

  describe('Optional Configuration', () => {
    it('should handle optional fields gracefully', async () => {
      const { getEnvConfig } = await import('./env');
      const config = getEnvConfig();

      // Optional fields may be undefined
      // Just verify they don't cause errors when accessed
      expect(() => config.IDENTITY_POOL_ID).not.toThrow();
      expect(() => config.GA_MEASUREMENT_ID).not.toThrow();
      expect(() => config.MAPBOX_API_KEY).not.toThrow();
      expect(() => config.STRIPE_PUBLISHABLE_KEY).not.toThrow();
    });
  });
});
