import * as cdk from 'aws-cdk-lib';
import * as cognito from 'aws-cdk-lib/aws-cognito';
import * as iam from 'aws-cdk-lib/aws-iam';
import { Construct } from 'constructs';
import { EnvironmentConfig } from './config';

export interface AuthStackProps extends cdk.StackProps {
  config: EnvironmentConfig;
}

/**
 * Auth Stack - Cognito User Pool and Identity Pool
 * 
 * Creates authentication infrastructure for the Travel AI application:
 * - User Pool for user registration, login, and management
 * - User Pool Client for frontend application
 * - Identity Pool for AWS credentials and federated access
 * - IAM roles for authenticated and unauthenticated users
 */
export class AuthStack extends cdk.NestedStack {
  public readonly userPool: cognito.UserPool;
  public readonly userPoolClient: cognito.UserPoolClient;
  public readonly identityPool: cognito.CfnIdentityPool;
  public readonly authenticatedRole: iam.Role;
  public readonly unauthenticatedRole: iam.Role;

  constructor(scope: Construct, id: string, props: AuthStackProps) {
    super(scope, id, props);

    const { config } = props;

    // Create Cognito User Pool
    this.userPool = new cognito.UserPool(this, 'UserPool', {
      userPoolName: `travel-ai-users-${config.stage}`,
      
      // Sign-in configuration
      signInAliases: {
        email: true,
        username: false,
      },
      
      // Self sign-up configuration
      selfSignUpEnabled: true,
      
      // User attributes
      standardAttributes: {
        email: {
          required: true,
          mutable: true,
        },
        givenName: {
          required: false,
          mutable: true,
        },
        familyName: {
          required: false,
          mutable: true,
        },
      },
      
      // Custom attributes for travel preferences
      customAttributes: {
        'travelStyle': new cognito.StringAttribute({ mutable: true }),
        'budget': new cognito.StringAttribute({ mutable: true }),
      },
      
      // Password policy
      passwordPolicy: {
        minLength: 8,
        requireLowercase: true,
        requireUppercase: true,
        requireDigits: true,
        requireSymbols: true,
        tempPasswordValidity: cdk.Duration.days(3),
      },
      
      // Account recovery
      accountRecovery: cognito.AccountRecovery.EMAIL_ONLY,
      
      // Email configuration
      email: cognito.UserPoolEmail.withCognito(),
      
      // MFA configuration
      mfa: cognito.Mfa.OPTIONAL,
      mfaSecondFactor: {
        sms: true,
        otp: true,
      },
      
      // User verification
      userVerification: {
        emailSubject: 'Verify your email for Travel AI',
        emailBody: 'Thank you for signing up to Travel AI! Your verification code is {####}',
        emailStyle: cognito.VerificationEmailStyle.CODE,
      },
      
      // User invitation (for admin-created users)
      userInvitation: {
        emailSubject: 'Welcome to Travel AI',
        emailBody: 'Hello {username}, you have been invited to join Travel AI. Your temporary password is {####}',
      },
      
      // Auto-verify email
      autoVerify: {
        email: true,
      },
      
      // Keep original attributes on sign-in
      keepOriginal: {
        email: true,
      },
      
      // Deletion protection for production
      deletionProtection: config.stage === 'prod',
      
      // Removal policy
      removalPolicy: config.stage === 'prod' 
        ? cdk.RemovalPolicy.RETAIN 
        : cdk.RemovalPolicy.DESTROY,
    });

    // Create User Pool Client for frontend application
    this.userPoolClient = this.userPool.addClient('WebClient', {
      userPoolClientName: `travel-ai-web-client-${config.stage}`,
      
      // Auth flows
      authFlows: {
        userPassword: true,
        userSrp: true,
        custom: false,
        adminUserPassword: false,
      },
      
      // OAuth configuration
      oAuth: {
        flows: {
          authorizationCodeGrant: true,
          implicitCodeGrant: false,
        },
        scopes: [
          cognito.OAuthScope.EMAIL,
          cognito.OAuthScope.OPENID,
          cognito.OAuthScope.PROFILE,
        ],
        callbackUrls: this.getCallbackUrls(config),
        logoutUrls: this.getLogoutUrls(config),
      },
      
      // Token validity
      accessTokenValidity: cdk.Duration.hours(1),
      idTokenValidity: cdk.Duration.hours(1),
      refreshTokenValidity: cdk.Duration.days(30),
      
      // Prevent user existence errors
      preventUserExistenceErrors: true,
      
      // Enable token revocation
      enableTokenRevocation: true,
      
      // Read and write attributes
      readAttributes: new cognito.ClientAttributes()
        .withStandardAttributes({
          email: true,
          emailVerified: true,
          givenName: true,
          familyName: true,
        })
        .withCustomAttributes('travelStyle', 'budget'),
      
      writeAttributes: new cognito.ClientAttributes()
        .withStandardAttributes({
          email: true,
          givenName: true,
          familyName: true,
        })
        .withCustomAttributes('travelStyle', 'budget'),
    });

    // Create Identity Pool for AWS credentials
    this.identityPool = new cognito.CfnIdentityPool(this, 'IdentityPool', {
      identityPoolName: `travel_ai_identity_pool_${config.stage}`,
      allowUnauthenticatedIdentities: false,
      cognitoIdentityProviders: [
        {
          clientId: this.userPoolClient.userPoolClientId,
          providerName: this.userPool.userPoolProviderName,
        },
      ],
    });

    // Create IAM role for authenticated users
    this.authenticatedRole = new iam.Role(this, 'AuthenticatedRole', {
      roleName: `travel-ai-authenticated-role-${config.stage}`,
      description: 'IAM role for authenticated users',
      assumedBy: new iam.FederatedPrincipal(
        'cognito-identity.amazonaws.com',
        {
          StringEquals: {
            'cognito-identity.amazonaws.com:aud': this.identityPool.ref,
          },
          'ForAnyValue:StringLike': {
            'cognito-identity.amazonaws.com:amr': 'authenticated',
          },
        },
        'sts:AssumeRoleWithWebIdentity'
      ),
    });

    // Add permissions for authenticated users
    this.authenticatedRole.addToPolicy(
      new iam.PolicyStatement({
        effect: iam.Effect.ALLOW,
        actions: [
          'execute-api:Invoke',
        ],
        resources: ['*'], // Will be restricted to specific API Gateway in ApiStack
      })
    );

    // Create IAM role for unauthenticated users (minimal permissions)
    this.unauthenticatedRole = new iam.Role(this, 'UnauthenticatedRole', {
      roleName: `travel-ai-unauthenticated-role-${config.stage}`,
      description: 'IAM role for unauthenticated users',
      assumedBy: new iam.FederatedPrincipal(
        'cognito-identity.amazonaws.com',
        {
          StringEquals: {
            'cognito-identity.amazonaws.com:aud': this.identityPool.ref,
          },
          'ForAnyValue:StringLike': {
            'cognito-identity.amazonaws.com:amr': 'unauthenticated',
          },
        },
        'sts:AssumeRoleWithWebIdentity'
      ),
    });

    // Attach roles to Identity Pool
    new cognito.CfnIdentityPoolRoleAttachment(this, 'IdentityPoolRoleAttachment', {
      identityPoolId: this.identityPool.ref,
      roles: {
        authenticated: this.authenticatedRole.roleArn,
        unauthenticated: this.unauthenticatedRole.roleArn,
      },
    });

    // Add tags
    cdk.Tags.of(this).add('Component', 'Auth');
    cdk.Tags.of(this).add('Stage', config.stage);

    // Outputs
    new cdk.CfnOutput(this, 'UserPoolId', {
      value: this.userPool.userPoolId,
      description: 'Cognito User Pool ID',
      exportName: `TravelAI-UserPoolId-${config.stage}`,
    });

    new cdk.CfnOutput(this, 'UserPoolArn', {
      value: this.userPool.userPoolArn,
      description: 'Cognito User Pool ARN',
      exportName: `TravelAI-UserPoolArn-${config.stage}`,
    });

    new cdk.CfnOutput(this, 'UserPoolClientId', {
      value: this.userPoolClient.userPoolClientId,
      description: 'Cognito User Pool Client ID',
      exportName: `TravelAI-UserPoolClientId-${config.stage}`,
    });

    new cdk.CfnOutput(this, 'IdentityPoolId', {
      value: this.identityPool.ref,
      description: 'Cognito Identity Pool ID',
      exportName: `TravelAI-IdentityPoolId-${config.stage}`,
    });

    new cdk.CfnOutput(this, 'AuthenticatedRoleArn', {
      value: this.authenticatedRole.roleArn,
      description: 'Authenticated User Role ARN',
      exportName: `TravelAI-AuthenticatedRoleArn-${config.stage}`,
    });
  }

  /**
   * Get callback URLs based on environment
   */
  private getCallbackUrls(config: EnvironmentConfig): string[] {
    const urls = ['http://localhost:5173']; // Local development
    
    if (config.domainName) {
      urls.push(`https://${config.domainName}`);
      urls.push(`https://${config.domainName}/auth/callback`);
    }
    
    return urls;
  }

  /**
   * Get logout URLs based on environment
   */
  private getLogoutUrls(config: EnvironmentConfig): string[] {
    const urls = ['http://localhost:5173']; // Local development
    
    if (config.domainName) {
      urls.push(`https://${config.domainName}`);
      urls.push(`https://${config.domainName}/auth/logout`);
    }
    
    return urls;
  }
}
