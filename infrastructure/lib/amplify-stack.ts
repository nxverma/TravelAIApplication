import * as cdk from 'aws-cdk-lib';
import * as amplify from 'aws-cdk-lib/aws-amplify';
import * as iam from 'aws-cdk-lib/aws-iam';
import { Construct } from 'constructs';
import { EnvironmentConfig } from './config';

export interface AmplifyStackProps {
  config: EnvironmentConfig;
  buildNotificationEmail?: string; // Optional email for build notifications
}

/**
 * AWS Amplify Hosting Stack
 * 
 * Creates and configures AWS Amplify app for hosting the React frontend.
 * Supports multiple environments (dev, staging, production) with custom domains.
 */
export class AmplifyStack extends cdk.NestedStack {
  public readonly amplifyApp: amplify.CfnApp;
  public readonly amplifyAppId: string;
  public readonly domain?: amplify.CfnDomain;

  constructor(scope: Construct, id: string, props: AmplifyStackProps) {
    super(scope, id);

    const { config } = props;

    // Create IAM role for Amplify
    const amplifyRole = new iam.Role(this, 'AmplifyRole', {
      assumedBy: new iam.ServicePrincipal('amplify.amazonaws.com'),
      description: `Amplify service role for ${config.environment} environment`,
      roleName: `${config.resourcePrefix}-amplify-role-${config.environment}`,
    });

    // Add permissions for Amplify to access necessary AWS services
    amplifyRole.addToPolicy(
      new iam.PolicyStatement({
        effect: iam.Effect.ALLOW,
        actions: [
          'logs:CreateLogGroup',
          'logs:CreateLogStream',
          'logs:PutLogEvents',
        ],
        resources: ['*'],
      })
    );

    // Create Amplify App
    this.amplifyApp = new amplify.CfnApp(this, 'TravelAIApp', {
      name: `${config.resourcePrefix}-frontend-${config.environment}`,
      description: `Travel AI Application Frontend - ${config.environment} environment`,
      
      // Repository configuration (to be connected manually or via GitHub Actions)
      // Note: Repository connection requires manual setup in Amplify Console
      // or can be automated via GitHub Actions with access tokens
      
      // Platform configuration
      platform: 'WEB',
      
      // IAM service role
      iamServiceRole: amplifyRole.roleArn,
      
      // Build settings
      buildSpec: this.getBuildSpec(config),
      
      // Environment variables for the build process
      environmentVariables: this.getEnvironmentVariables(config),
      
      // Custom rules for SPA routing
      customRules: [
        {
          source: '</^[^.]+$|\\.(?!(css|gif|ico|jpg|js|png|txt|svg|woff|woff2|ttf|map|json)$)([^.]+$)/>',
          target: '/index.html',
          status: '200',
        },
      ],
      
      // Enable auto branch creation for feature branches (optional)
      // Note: This is configured per-branch, not at app level
      
      // Tags
      tags: [
        { key: 'Environment', value: config.environment },
        { key: 'Project', value: 'TravelAI' },
        { key: 'ManagedBy', value: 'CDK' },
      ],
    });

    this.amplifyAppId = this.amplifyApp.attrAppId;

    // Create branch for the environment
    const branch = new amplify.CfnBranch(this, 'Branch', {
      appId: this.amplifyApp.attrAppId,
      branchName: this.getBranchName(config.environment),
      description: `${config.environment} environment branch`,
      enableAutoBuild: true,
      enablePullRequestPreview: config.environment === 'dev',
      stage: this.getAmplifyStage(config.environment),
      
      // Environment variables specific to this branch
      environmentVariables: this.getBranchEnvironmentVariables(config),
      
      // Framework for better build optimization
      framework: 'React',
    });

    // Configure custom domain
    // Note: Domain must be registered and DNS must be configured before this works
    // See documentation for DNS configuration requirements
    if (config.domainName) {
      this.domain = new amplify.CfnDomain(this, 'CustomDomain', {
        appId: this.amplifyApp.attrAppId,
        domainName: this.getRootDomain(config.domainName),
        
        // Enable auto subdomain creation for branch deployments
        enableAutoSubDomain: false,
        
        // Configure subdomain settings for the branch
        subDomainSettings: [
          {
            branchName: branch.branchName,
            prefix: this.getSubdomainPrefix(config.domainName),
          },
        ],
        
        // Auto subdomain creation pattern (disabled by default)
        // autoSubDomainCreationPatterns: ['*', 'pr*'],
        // autoSubDomainIAMRole: amplifyRole.roleArn,
      });

      // Domain depends on branch being created first
      this.domain.addDependency(branch);

      // Output domain information
      new cdk.CfnOutput(this, 'CustomDomainName', {
        value: config.domainName,
        description: 'Custom domain name',
        exportName: `${config.resourcePrefix}-custom-domain-${config.environment}`,
      });

      new cdk.CfnOutput(this, 'DomainStatus', {
        value: this.domain.attrStatusReason,
        description: 'Domain configuration status',
      });

      new cdk.CfnOutput(this, 'CertificateVerificationDNSRecord', {
        value: this.domain.attrCertificateRecord,
        description: 'DNS record for certificate verification (CNAME)',
      });
    }

    // Outputs
    new cdk.CfnOutput(this, 'AmplifyAppId', {
      value: this.amplifyApp.attrAppId,
      description: 'Amplify App ID',
      exportName: `${config.resourcePrefix}-amplify-app-id-${config.environment}`,
    });

    new cdk.CfnOutput(this, 'AmplifyAppName', {
      value: this.amplifyApp.name!,
      description: 'Amplify App Name',
      exportName: `${config.resourcePrefix}-amplify-app-name-${config.environment}`,
    });

    new cdk.CfnOutput(this, 'AmplifyDefaultDomain', {
      value: this.amplifyApp.attrDefaultDomain,
      description: 'Amplify Default Domain',
      exportName: `${config.resourcePrefix}-amplify-domain-${config.environment}`,
    });

    new cdk.CfnOutput(this, 'AmplifyBranchName', {
      value: branch.branchName,
      description: 'Amplify Branch Name',
      exportName: `${config.resourcePrefix}-amplify-branch-${config.environment}`,
    });

    // Optional: Set up build notifications
    if (props.buildNotificationEmail) {
      // Note: Build notifications are configured via Amplify Console or CLI
      // This is a placeholder for documentation purposes
      new cdk.CfnOutput(this, 'BuildNotificationEmail', {
        value: props.buildNotificationEmail,
        description: 'Email for build notifications',
      });
    }
  }

  /**
   * Get build specification for Amplify
   */
  private getBuildSpec(config: EnvironmentConfig): string {
    const isProduction = config.environment === 'production';
    
    return `
version: 1
frontend:
  phases:
    preBuild:
      commands:
        # Navigate to frontend directory
        - cd frontend
        # Display Node.js and npm versions for debugging
        - node --version
        - npm --version
        # Clean install dependencies (uses package-lock.json for reproducibility)
        - npm ci
        # Optional: Run linting in production builds
        ${isProduction ? '- npm run lint' : ''}
    build:
      commands:
        # Set NODE_ENV for optimizations
        - export NODE_ENV=${isProduction ? 'production' : 'development'}
        # Run TypeScript compilation and Vite build
        - npm run build
        # Display build output size for monitoring
        - du -sh dist
        # Optional: Generate build report
        - |
          if [ -f "scripts/build-report.sh" ]; then
            bash scripts/build-report.sh
          fi
    postBuild:
      commands:
        # Verify critical files exist
        - test -f dist/index.html || (echo "Error: index.html not found" && exit 1)
        # Display build artifacts
        - ls -lah dist/
        # Optional: Run post-build optimizations
        - echo "Build completed successfully"
  artifacts:
    baseDirectory: frontend/dist
    files:
      - '**/*'
  cache:
    paths:
      # Cache node_modules for faster builds
      - frontend/node_modules/**/*
      # Cache npm cache
      - ~/.npm/**/*
      # Cache Vite cache for faster rebuilds
      - frontend/node_modules/.vite/**/*
`.trim();
  }

  /**
   * Get environment variables for Amplify build
   */
  private getEnvironmentVariables(config: EnvironmentConfig): amplify.CfnApp.EnvironmentVariableProperty[] {
    const isProduction = config.environment === 'production';
    
    return [
      {
        name: 'AMPLIFY_MONOREPO_APP_ROOT',
        value: 'frontend',
      },
      {
        name: 'NODE_ENV',
        value: isProduction ? 'production' : 'development',
      },
      {
        name: '_LIVE_UPDATES',
        value: '[{"name":"Node.js version","pkg":"node","type":"nvm","version":"18"}]',
      },
      // Build optimization settings
      {
        name: 'AMPLIFY_DIFF_DEPLOY',
        value: 'true', // Only deploy changed files
      },
      {
        name: 'AMPLIFY_DIFF_DEPLOY_ROOT',
        value: 'frontend',
      },
      // Performance optimizations
      {
        name: 'NODE_OPTIONS',
        value: '--max-old-space-size=4096', // Increase memory for large builds
      },
      // Build caching
      {
        name: 'AMPLIFY_CACHE_NODE_MODULES',
        value: 'true',
      },
    ];
  }

  /**
   * Get branch-specific environment variables
   */
  private getBranchEnvironmentVariables(config: EnvironmentConfig): amplify.CfnBranch.EnvironmentVariableProperty[] {
    return [
      {
        name: 'VITE_ENVIRONMENT',
        value: config.environment,
      },
      {
        name: 'VITE_API_URL',
        value: `https://${config.apiDomainName}`,
      },
      {
        name: 'VITE_AWS_REGION',
        value: config.awsRegion,
      },
    ];
  }

  /**
   * Get branch name based on environment
   */
  private getBranchName(environment: string): string {
    switch (environment) {
      case 'production':
        return 'main';
      case 'staging':
        return 'staging';
      case 'dev':
      default:
        return 'develop';
    }
  }

  /**
   * Get Amplify stage based on environment
   */
  private getAmplifyStage(environment: string): string {
    switch (environment) {
      case 'production':
        return 'PRODUCTION';
      case 'staging':
        return 'BETA';
      case 'dev':
      default:
        return 'DEVELOPMENT';
    }
  }

  /**
   * Extract root domain from full domain name
   * Examples:
   * - dev.travelai.com -> travelai.com
   * - staging.travelai.com -> travelai.com
   * - travelai.com -> travelai.com
   */
  private getRootDomain(domainName: string): string {
    const parts = domainName.split('.');
    
    // If already a root domain (2 parts), return as-is
    if (parts.length === 2) {
      return domainName;
    }
    
    // Return last two parts (root domain)
    return parts.slice(-2).join('.');
  }

  /**
   * Extract subdomain prefix from full domain name
   * Examples:
   * - dev.travelai.com -> dev
   * - staging.travelai.com -> staging
   * - travelai.com -> '' (empty string for root)
   */
  private getSubdomainPrefix(domainName: string): string {
    const parts = domainName.split('.');
    
    // If root domain (2 parts), return empty string
    if (parts.length === 2) {
      return '';
    }
    
    // Return first part (subdomain)
    return parts[0];
  }
}
