import * as cdk from 'aws-cdk-lib';
import { Template } from 'aws-cdk-lib/assertions';
import { AmplifyStack } from '../lib/amplify-stack';
import { EnvironmentConfig } from '../lib/config';

describe('AmplifyStack', () => {
  let app: cdk.App;
  let parentStack: cdk.Stack;
  let config: EnvironmentConfig;

  beforeEach(() => {
    app = new cdk.App();
    parentStack = new cdk.Stack(app, 'ParentStack');
    
    // Mock configuration
    config = {
      environment: 'dev',
      stage: 'dev',
      awsAccount: '123456789012',
      awsRegion: 'us-east-1',
      resourcePrefix: 'travel-ai',
      resourceSuffix: '',
      domainName: 'dev.travelai.com',
      apiDomainName: 'api-dev.travelai.com',
      lambda: {
        defaultMemory: 256,
        defaultTimeout: 30,
        architecture: 'arm64',
        runtime: 'nodejs18.x',
        reservedConcurrency: null,
        provisionedConcurrency: 0,
      },
      dynamodb: {
        billingMode: 'PAY_PER_REQUEST',
        pointInTimeRecovery: false,
        deletionProtection: false,
        streamEnabled: true,
      },
      apiGateway: {
        throttling: {
          rateLimit: 100,
          burstLimit: 200,
        },
        caching: {
          enabled: false,
          ttl: 300,
        },
        logging: {
          level: 'INFO',
          dataTrace: true,
          metricsEnabled: true,
        },
      },
      monitoring: {
        enableDetailedMetrics: true,
        enableXRayTracing: true,
        logRetentionDays: 7,
        alarmActions: [],
        dashboardEnabled: true,
      },
      security: {
        enableWAF: false,
        enableGuardDuty: false,
        enableCloudTrail: false,
        corsAllowedOrigins: ['http://localhost:5173'],
        corsAllowedMethods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
        corsAllowedHeaders: ['Content-Type', 'Authorization'],
      },
      cognito: {
        passwordPolicy: {
          minLength: 8,
          requireLowercase: true,
          requireUppercase: true,
          requireNumbers: true,
          requireSymbols: true,
        },
        mfaConfiguration: 'OPTIONAL',
        emailVerificationRequired: true,
        selfSignUpEnabled: true,
      },
      s3: {
        versioning: false,
        lifecycleRules: [],
      },
      costOptimization: {
        enableAutoScaling: false,
        enableScheduledScaling: false,
        enableSpotInstances: false,
      },
      tags: {
        Project: 'TravelAI',
        Environment: 'dev',
      },
      logRetentionDays: 7,
      enableBackup: false,
      dynamoDbBillingMode: 'PAY_PER_REQUEST',
      enableXRay: true,
    };
  });

  test('creates Amplify app with correct configuration', () => {
    // Create the nested stack
    const amplifyStack = new AmplifyStack(parentStack, 'AmplifyStack', { config });

    // Get the CloudFormation template from the nested stack
    const template = Template.fromStack(amplifyStack);

    // Verify Amplify app is created
    template.resourceCountIs('AWS::Amplify::App', 1);

    // Verify app configuration
    template.hasResourceProperties('AWS::Amplify::App', {
      Name: 'travel-ai-frontend-dev',
      Description: 'Travel AI Application Frontend - dev environment',
      Platform: 'WEB',
    });
  });

  test('creates IAM role for Amplify', () => {
    const amplifyStack = new AmplifyStack(parentStack, 'AmplifyStack', { config });

    const template = Template.fromStack(amplifyStack);

    // Verify IAM role is created
    template.resourceCountIs('AWS::IAM::Role', 1);

    // Verify role has correct trust policy
    template.hasResourceProperties('AWS::IAM::Role', {
      AssumeRolePolicyDocument: {
        Statement: [
          {
            Action: 'sts:AssumeRole',
            Effect: 'Allow',
            Principal: {
              Service: 'amplify.amazonaws.com',
            },
          },
        ],
      },
    });
  });

  test('creates branch with correct configuration', () => {
    const amplifyStack = new AmplifyStack(parentStack, 'AmplifyStack', { config });

    const template = Template.fromStack(amplifyStack);

    // Verify branch is created
    template.resourceCountIs('AWS::Amplify::Branch', 1);

    // Verify branch configuration
    template.hasResourceProperties('AWS::Amplify::Branch', {
      BranchName: 'develop',
      EnableAutoBuild: true,
      EnablePullRequestPreview: true,
      Stage: 'DEVELOPMENT',
      Framework: 'React',
    });
  });

  test('configures custom rules for SPA routing', () => {
    const amplifyStack = new AmplifyStack(parentStack, 'AmplifyStack', { config });

    const template = Template.fromStack(amplifyStack);

    // Verify custom rules are configured
    template.hasResourceProperties('AWS::Amplify::App', {
      CustomRules: [
        {
          Source: '</^[^.]+$|\\.(?!(css|gif|ico|jpg|js|png|txt|svg|woff|woff2|ttf|map|json)$)([^.]+$)/>',
          Target: '/index.html',
          Status: '200',
        },
      ],
    });
  });

  test('creates outputs for Amplify resources', () => {
    const amplifyStack = new AmplifyStack(parentStack, 'AmplifyStack', { config });

    const template = Template.fromStack(amplifyStack);

    // Verify outputs are created
    template.hasOutput('AmplifyAppId', {});
    template.hasOutput('AmplifyAppName', {});
    template.hasOutput('AmplifyDefaultDomain', {});
    template.hasOutput('AmplifyBranchName', {});
  });

  test('configures environment variables for build', () => {
    const amplifyStack = new AmplifyStack(parentStack, 'AmplifyStack', { config });

    const template = Template.fromStack(amplifyStack);

    // Verify core environment variables are set
    template.hasResourceProperties('AWS::Amplify::App', {
      EnvironmentVariables: [
        {
          Name: 'AMPLIFY_MONOREPO_APP_ROOT',
          Value: 'frontend',
        },
        {
          Name: 'NODE_ENV',
          Value: 'development',
        },
        {
          Name: '_LIVE_UPDATES',
        },
        {
          Name: 'AMPLIFY_DIFF_DEPLOY',
          Value: 'true',
        },
        {
          Name: 'AMPLIFY_DIFF_DEPLOY_ROOT',
          Value: 'frontend',
        },
        {
          Name: 'NODE_OPTIONS',
          Value: '--max-old-space-size=4096',
        },
        {
          Name: 'AMPLIFY_CACHE_NODE_MODULES',
          Value: 'true',
        },
      ],
    });
  });

  test('configures branch environment variables', () => {
    const amplifyStack = new AmplifyStack(parentStack, 'AmplifyStack', { config });

    const template = Template.fromStack(amplifyStack);

    // Verify branch environment variables
    template.hasResourceProperties('AWS::Amplify::Branch', {
      EnvironmentVariables: [
        {
          Name: 'VITE_ENVIRONMENT',
          Value: 'dev',
        },
        {
          Name: 'VITE_API_URL',
          Value: 'https://api-dev.travelai.com',
        },
        {
          Name: 'VITE_AWS_REGION',
          Value: 'us-east-1',
        },
      ],
    });
  });

  test('uses correct branch name for production', () => {
    const prodConfig = { ...config, environment: 'production' };
    const amplifyStack = new AmplifyStack(parentStack, 'AmplifyStack', { config: prodConfig });

    const template = Template.fromStack(amplifyStack);

    template.hasResourceProperties('AWS::Amplify::Branch', {
      BranchName: 'main',
      Stage: 'PRODUCTION',
    });
  });

  test('uses correct branch name for staging', () => {
    const stagingConfig = { ...config, environment: 'staging' };
    const amplifyStack = new AmplifyStack(parentStack, 'AmplifyStack', { config: stagingConfig });

    const template = Template.fromStack(amplifyStack);

    template.hasResourceProperties('AWS::Amplify::Branch', {
      BranchName: 'staging',
      Stage: 'BETA',
    });
  });

  test('disables pull request preview for non-dev environments', () => {
    const prodConfig = { ...config, environment: 'production' };
    const amplifyStack = new AmplifyStack(parentStack, 'AmplifyStack', { config: prodConfig });

    const template = Template.fromStack(amplifyStack);

    template.hasResourceProperties('AWS::Amplify::Branch', {
      EnablePullRequestPreview: false,
    });
  });

  test('includes build spec with correct configuration', () => {
    const amplifyStack = new AmplifyStack(parentStack, 'AmplifyStack', { config });

    const template = Template.fromStack(amplifyStack);

    // Get the template as JSON and verify build spec content
    const templateJson = template.toJSON();
    const amplifyApp = Object.values(templateJson.Resources).find(
      (resource: any) => resource.Type === 'AWS::Amplify::App'
    ) as any;
    
    expect(amplifyApp).toBeDefined();
    expect(amplifyApp.Properties.BuildSpec).toContain('version: 1');
    expect(amplifyApp.Properties.BuildSpec).toContain('cd frontend');
    expect(amplifyApp.Properties.BuildSpec).toContain('npm run build');
    expect(amplifyApp.Properties.BuildSpec).toContain('frontend/dist');
  });

  test('includes optimized build spec with caching', () => {
    const amplifyStack = new AmplifyStack(parentStack, 'AmplifyStack', { config });

    const template = Template.fromStack(amplifyStack);

    const templateJson = template.toJSON();
    const amplifyApp = Object.values(templateJson.Resources).find(
      (resource: any) => resource.Type === 'AWS::Amplify::App'
    ) as any;
    
    // Verify cache paths
    expect(amplifyApp.Properties.BuildSpec).toContain('cache:');
    expect(amplifyApp.Properties.BuildSpec).toContain('frontend/node_modules/**/*');
    expect(amplifyApp.Properties.BuildSpec).toContain('~/.npm/**/*');
    expect(amplifyApp.Properties.BuildSpec).toContain('frontend/node_modules/.vite/**/*');
  });

  test('includes build verification steps', () => {
    const amplifyStack = new AmplifyStack(parentStack, 'AmplifyStack', { config });

    const template = Template.fromStack(amplifyStack);

    const templateJson = template.toJSON();
    const amplifyApp = Object.values(templateJson.Resources).find(
      (resource: any) => resource.Type === 'AWS::Amplify::App'
    ) as any;
    
    // Verify postBuild verification
    expect(amplifyApp.Properties.BuildSpec).toContain('postBuild:');
    expect(amplifyApp.Properties.BuildSpec).toContain('test -f dist/index.html');
  });

  test('includes linting for production builds', () => {
    const prodConfig = { ...config, environment: 'production' };
    const amplifyStack = new AmplifyStack(parentStack, 'AmplifyStack', { config: prodConfig });

    const template = Template.fromStack(amplifyStack);

    const templateJson = template.toJSON();
    const amplifyApp = Object.values(templateJson.Resources).find(
      (resource: any) => resource.Type === 'AWS::Amplify::App'
    ) as any;
    
    // Verify linting is included for production
    expect(amplifyApp.Properties.BuildSpec).toContain('npm run lint');
  });

  test('excludes linting for development builds', () => {
    const amplifyStack = new AmplifyStack(parentStack, 'AmplifyStack', { config });

    const template = Template.fromStack(amplifyStack);

    const templateJson = template.toJSON();
    const amplifyApp = Object.values(templateJson.Resources).find(
      (resource: any) => resource.Type === 'AWS::Amplify::App'
    ) as any;
    
    // Verify linting is not included for development
    expect(amplifyApp.Properties.BuildSpec).not.toContain('npm run lint');
  });

  test('creates build notification output when email provided', () => {
    const amplifyStack = new AmplifyStack(parentStack, 'AmplifyStack', {
      config,
      buildNotificationEmail: 'team@example.com',
    });

    const template = Template.fromStack(amplifyStack);

    // Verify notification output is created
    template.hasOutput('BuildNotificationEmail', {
      Value: 'team@example.com',
    });
  });

  test('does not create notification output when email not provided', () => {
    const amplifyStack = new AmplifyStack(parentStack, 'AmplifyStack', { config });

    const template = Template.fromStack(amplifyStack);

    // Verify notification output is not created
    const templateJson = template.toJSON();
    expect(templateJson.Outputs?.BuildNotificationEmail).toBeUndefined();
  });

  describe('Custom Domain Configuration', () => {
    test('creates custom domain when domainName is provided', () => {
      const amplifyStack = new AmplifyStack(parentStack, 'AmplifyStack', { config });

      const template = Template.fromStack(amplifyStack);

      // Verify domain is created
      template.resourceCountIs('AWS::Amplify::Domain', 1);
    });

    test('configures domain with correct root domain for subdomain', () => {
      const amplifyStack = new AmplifyStack(parentStack, 'AmplifyStack', { config });

      const template = Template.fromStack(amplifyStack);

      // Verify domain configuration
      template.hasResourceProperties('AWS::Amplify::Domain', {
        DomainName: 'travelai.com', // Root domain extracted from dev.travelai.com
        EnableAutoSubDomain: false,
      });
    });

    test('configures subdomain settings for dev environment', () => {
      const amplifyStack = new AmplifyStack(parentStack, 'AmplifyStack', { config });

      const template = Template.fromStack(amplifyStack);

      // Verify subdomain settings
      template.hasResourceProperties('AWS::Amplify::Domain', {
        SubDomainSettings: [
          {
            BranchName: 'develop',
            Prefix: 'dev',
          },
        ],
      });
    });

    test('configures subdomain settings for staging environment', () => {
      const stagingConfig = { ...config, environment: 'staging', domainName: 'staging.travelai.com' };
      const amplifyStack = new AmplifyStack(parentStack, 'AmplifyStack', { config: stagingConfig });

      const template = Template.fromStack(amplifyStack);

      // Verify subdomain settings
      template.hasResourceProperties('AWS::Amplify::Domain', {
        DomainName: 'travelai.com',
        SubDomainSettings: [
          {
            BranchName: 'staging',
            Prefix: 'staging',
          },
        ],
      });
    });

    test('configures root domain for production environment', () => {
      const prodConfig = { ...config, environment: 'production', domainName: 'travelai.com' };
      const amplifyStack = new AmplifyStack(parentStack, 'AmplifyStack', { config: prodConfig });

      const template = Template.fromStack(amplifyStack);

      // Verify root domain configuration
      template.hasResourceProperties('AWS::Amplify::Domain', {
        DomainName: 'travelai.com',
        SubDomainSettings: [
          {
            BranchName: 'main',
            Prefix: '', // Empty prefix for root domain
          },
        ],
      });
    });

    test('creates domain outputs when domain is configured', () => {
      const amplifyStack = new AmplifyStack(parentStack, 'AmplifyStack', { config });

      const template = Template.fromStack(amplifyStack);

      // Verify domain outputs
      template.hasOutput('CustomDomainName', {
        Value: 'dev.travelai.com',
      });
      template.hasOutput('DomainStatus', {});
      template.hasOutput('CertificateVerificationDNSRecord', {});
    });

    test('does not create domain when domainName is not provided', () => {
      const configWithoutDomain = { ...config, domainName: '' };
      const amplifyStack = new AmplifyStack(parentStack, 'AmplifyStack', { config: configWithoutDomain });

      const template = Template.fromStack(amplifyStack);

      // Verify domain is not created
      template.resourceCountIs('AWS::Amplify::Domain', 0);
    });

    test('domain depends on branch being created', () => {
      const amplifyStack = new AmplifyStack(parentStack, 'AmplifyStack', { config });

      const template = Template.fromStack(amplifyStack);

      // Get the template as JSON to check dependencies
      const templateJson = template.toJSON();
      const domain = Object.values(templateJson.Resources).find(
        (resource: any) => resource.Type === 'AWS::Amplify::Domain'
      ) as any;

      expect(domain).toBeDefined();
      expect(domain.DependsOn).toBeDefined();
      expect(Array.isArray(domain.DependsOn)).toBe(true);
    });

    test('extracts root domain correctly from multi-level subdomain', () => {
      const configWithDeepSubdomain = { ...config, domainName: 'api.dev.travelai.com' };
      const amplifyStack = new AmplifyStack(parentStack, 'AmplifyStack', { config: configWithDeepSubdomain });

      const template = Template.fromStack(amplifyStack);

      // Should still extract travelai.com as root
      template.hasResourceProperties('AWS::Amplify::Domain', {
        DomainName: 'travelai.com',
      });
    });

    test('handles root domain without subdomain', () => {
      const configWithRootDomain = { ...config, domainName: 'travelai.com' };
      const amplifyStack = new AmplifyStack(parentStack, 'AmplifyStack', { config: configWithRootDomain });

      const template = Template.fromStack(amplifyStack);

      // Should use same domain and empty prefix
      template.hasResourceProperties('AWS::Amplify::Domain', {
        DomainName: 'travelai.com',
        SubDomainSettings: [
          {
            BranchName: 'develop',
            Prefix: '',
          },
        ],
      });
    });
  });
});
