import * as cdk from 'aws-cdk-lib';
import { Template, Match } from 'aws-cdk-lib/assertions';
import { AuthStack } from '../lib/auth-stack';
import { getConfig } from '../lib/config';

describe('AuthStack', () => {
  let app: cdk.App;
  let stack: cdk.Stack;
  let authStack: AuthStack;
  let template: Template;

  beforeEach(() => {
    app = new cdk.App();
    stack = new cdk.Stack(app, 'TestStack');
    const config = getConfig('dev');
    authStack = new AuthStack(stack, 'AuthStack', { config });
    // Get template from the nested stack
    template = Template.fromStack(authStack);
  });

  test('creates Cognito User Pool with correct configuration', () => {
    // Verify User Pool exists
    template.hasResourceProperties('AWS::Cognito::UserPool', {
      UserPoolName: 'travel-ai-users-dev',
      AutoVerifiedAttributes: ['email'],
      MfaConfiguration: 'OPTIONAL',
      EnabledMfas: ['SMS_MFA', 'SOFTWARE_TOKEN_MFA'],
      Policies: {
        PasswordPolicy: {
          MinimumLength: 8,
          RequireLowercase: true,
          RequireUppercase: true,
          RequireNumbers: true,
          RequireSymbols: true,
          TemporaryPasswordValidityDays: 3,
        },
      },
      AccountRecoverySetting: {
        RecoveryMechanisms: [
          {
            Name: 'verified_email',
            Priority: 1,
          },
        ],
      },
    });
  });

  test('creates User Pool Client with correct auth flows', () => {
    // Verify User Pool Client exists
    template.hasResourceProperties('AWS::Cognito::UserPoolClient', {
      UserPoolId: Match.anyValue(),
      ExplicitAuthFlows: Match.arrayWith([
        'ALLOW_USER_PASSWORD_AUTH',
        'ALLOW_USER_SRP_AUTH',
        'ALLOW_REFRESH_TOKEN_AUTH',
      ]),
      PreventUserExistenceErrors: 'ENABLED',
      EnableTokenRevocation: true,
      AccessTokenValidity: 60,
      IdTokenValidity: 60,
      RefreshTokenValidity: 43200,
      TokenValidityUnits: {
        AccessToken: 'minutes',
        IdToken: 'minutes',
        RefreshToken: 'minutes',
      },
    });
  });

  test('creates Identity Pool', () => {
    // Verify Identity Pool exists
    template.hasResourceProperties('AWS::Cognito::IdentityPool', {
      IdentityPoolName: 'travel_ai_identity_pool_dev',
      AllowUnauthenticatedIdentities: false,
      CognitoIdentityProviders: Match.arrayWith([
        Match.objectLike({
          ClientId: Match.anyValue(),
          ProviderName: Match.anyValue(),
        }),
      ]),
    });
  });

  test('creates IAM roles for authenticated and unauthenticated users', () => {
    // Verify authenticated role exists
    template.hasResourceProperties('AWS::IAM::Role', {
      RoleName: 'travel-ai-authenticated-role-dev',
      AssumeRolePolicyDocument: {
        Statement: Match.arrayWith([
          Match.objectLike({
            Action: 'sts:AssumeRoleWithWebIdentity',
            Effect: 'Allow',
            Principal: {
              Federated: 'cognito-identity.amazonaws.com',
            },
          }),
        ]),
      },
    });

    // Verify unauthenticated role exists
    template.hasResourceProperties('AWS::IAM::Role', {
      RoleName: 'travel-ai-unauthenticated-role-dev',
    });
  });

  test('attaches roles to Identity Pool', () => {
    // Verify role attachment exists
    template.hasResourceProperties('AWS::Cognito::IdentityPoolRoleAttachment', {
      IdentityPoolId: Match.anyValue(),
      Roles: {
        authenticated: Match.anyValue(),
        unauthenticated: Match.anyValue(),
      },
    });
  });

  test('creates CloudFormation outputs', () => {
    // Verify outputs exist
    template.hasOutput('UserPoolId', {});
    template.hasOutput('UserPoolArn', {});
    template.hasOutput('UserPoolClientId', {});
    template.hasOutput('IdentityPoolId', {});
    template.hasOutput('AuthenticatedRoleArn', {});
  });

  test('applies correct tags', () => {
    // Verify tags are applied
    template.hasResourceProperties('AWS::Cognito::UserPool', {
      UserPoolTags: Match.objectLike({
        Component: 'Auth',
        Stage: 'dev',
      }),
    });
  });

  test('configures deletion protection for production', () => {
    // Create a new app for this test to avoid synthesis conflicts
    const testApp = new cdk.App();
    const prodConfig = getConfig('prod');
    const prodStack = new cdk.Stack(testApp, 'ProdStack');
    const prodAuthStack = new AuthStack(prodStack, 'ProdAuthStack', { config: prodConfig });

    const prodTemplate = Template.fromStack(prodAuthStack);

    // Verify deletion protection is enabled for production
    prodTemplate.hasResourceProperties('AWS::Cognito::UserPool', {
      UserPoolName: 'travel-ai-users-prod',
      DeletionProtection: 'ACTIVE',
    });
  });

  test('allows unauthenticated identities to be disabled', () => {
    // Verify unauthenticated identities are disabled
    template.hasResourceProperties('AWS::Cognito::IdentityPool', {
      AllowUnauthenticatedIdentities: false,
    });
  });
});
