import * as cdk from 'aws-cdk-lib';
import { Template, Match } from 'aws-cdk-lib/assertions';
import { SecretsStack } from '../lib/secrets-stack';
import { getConfig } from '../lib/config';

describe('SecretsStack', () => {
  let app: cdk.App;
  let stack: cdk.Stack;
  let secretsStack: SecretsStack;
  let template: Template;

  beforeEach(() => {
    app = new cdk.App();
    stack = new cdk.Stack(app, 'TestStack');
    const config = getConfig('dev');
    secretsStack = new SecretsStack(stack, 'SecretsStack', { config });
    // Get template from the nested stack, not the parent stack
    template = Template.fromStack(secretsStack);
  });

  describe('Secrets Creation', () => {
    test('creates rail API secret', () => {
      template.hasResourceProperties('AWS::SecretsManager::Secret', {
        Name: 'travel-ai/rail-api/dev',
        Description: 'API credentials for rail booking services (Trainline, Amtrak)',
      });
    });

    test('creates bus API secret', () => {
      template.hasResourceProperties('AWS::SecretsManager::Secret', {
        Name: 'travel-ai/bus-api/dev',
        Description: 'API credentials for bus booking services (Greyhound, FlixBus)',
      });
    });

    test('creates hotel API secret', () => {
      template.hasResourceProperties('AWS::SecretsManager::Secret', {
        Name: 'travel-ai/hotel-api/dev',
        Description: 'API credentials for hotel booking services (Booking.com, Expedia)',
      });
    });

    test('creates Stripe API secret', () => {
      template.hasResourceProperties('AWS::SecretsManager::Secret', {
        Name: 'travel-ai/stripe-api/dev',
        Description: 'Stripe API credentials for payment processing',
      });
    });

    test('creates PayPal API secret', () => {
      template.hasResourceProperties('AWS::SecretsManager::Secret', {
        Name: 'travel-ai/paypal-api/dev',
        Description: 'PayPal API credentials for payment processing',
      });
    });

    test('creates Bedrock config secret', () => {
      template.hasResourceProperties('AWS::SecretsManager::Secret', {
        Name: 'travel-ai/bedrock-config/dev',
        Description: 'Amazon Bedrock configuration and model settings',
      });
    });

    test('creates email service secret', () => {
      template.hasResourceProperties('AWS::SecretsManager::Secret', {
        Name: 'travel-ai/email-service/dev',
        Description: 'Email service credentials for transactional emails',
      });
    });

    test('creates exactly 7 secrets', () => {
      const secrets = template.findResources('AWS::SecretsManager::Secret');
      expect(Object.keys(secrets).length).toBe(7);
    });
  });

  describe('Secret Configuration', () => {
    test('secrets have correct removal policy for dev', () => {
      const secrets = template.findResources('AWS::SecretsManager::Secret');
      Object.values(secrets).forEach((secret: any) => {
        expect(secret.DeletionPolicy).toBe('Delete');
      });
    });

    test('secrets have correct removal policy for prod', () => {
      const prodApp = new cdk.App();
      const prodStack = new cdk.Stack(prodApp, 'ProdStack');
      const prodConfig = getConfig('prod');
      const prodSecretsStack = new SecretsStack(prodStack, 'ProdSecretsStack', { config: prodConfig });
      const prodTemplate = Template.fromStack(prodSecretsStack);
      
      const secrets = prodTemplate.findResources('AWS::SecretsManager::Secret');
      Object.values(secrets).forEach((secret: any) => {
        expect(secret.DeletionPolicy).toBe('Retain');
      });
    });
  });

  describe('IAM Policy', () => {
    test('creates secrets access policy', () => {
      template.hasResourceProperties('AWS::IAM::ManagedPolicy', {
        ManagedPolicyName: 'travel-ai-secrets-access-dev',
        Description: 'Policy allowing Lambda functions to read secrets from Secrets Manager',
      });
    });

    test('policy allows GetSecretValue action', () => {
      template.hasResourceProperties('AWS::IAM::ManagedPolicy', {
        PolicyDocument: Match.objectLike({
          Statement: Match.arrayWith([
            Match.objectLike({
              Effect: 'Allow',
              Action: ['secretsmanager:GetSecretValue', 'secretsmanager:DescribeSecret'],
            }),
          ]),
        }),
      });
    });

    test('policy allows KMS decrypt for secrets', () => {
      template.hasResourceProperties('AWS::IAM::ManagedPolicy', {
        PolicyDocument: Match.objectLike({
          Statement: Match.arrayWith([
            Match.objectLike({
              Effect: 'Allow',
              Action: ['kms:Decrypt', 'kms:DescribeKey'],
              Condition: {
                StringEquals: Match.objectLike({
                  'kms:ViaService': Match.anyValue(),
                }),
              },
            }),
          ]),
        }),
      });
    });

    test('policy references all secret ARNs', () => {
      const policy = template.findResources('AWS::IAM::ManagedPolicy');
      const policyDoc = Object.values(policy)[0] as any;
      const secretsStatement = policyDoc.Properties.PolicyDocument.Statement.find(
        (stmt: any) => stmt.Action.includes('secretsmanager:GetSecretValue')
      );
      
      expect(secretsStatement.Resource.length).toBe(7);
    });
  });

  describe('Outputs', () => {
    test('exports rail API secret ARN', () => {
      template.hasOutput('RailApiSecretArn', {
        Export: {
          Name: 'TravelAI-RailApiSecretArn-dev',
        },
      });
    });

    test('exports bus API secret ARN', () => {
      template.hasOutput('BusApiSecretArn', {
        Export: {
          Name: 'TravelAI-BusApiSecretArn-dev',
        },
      });
    });

    test('exports hotel API secret ARN', () => {
      template.hasOutput('HotelApiSecretArn', {
        Export: {
          Name: 'TravelAI-HotelApiSecretArn-dev',
        },
      });
    });

    test('exports Stripe API secret ARN', () => {
      template.hasOutput('StripeApiSecretArn', {
        Export: {
          Name: 'TravelAI-StripeApiSecretArn-dev',
        },
      });
    });

    test('exports PayPal API secret ARN', () => {
      template.hasOutput('PayPalApiSecretArn', {
        Export: {
          Name: 'TravelAI-PayPalApiSecretArn-dev',
        },
      });
    });

    test('exports Bedrock config secret ARN', () => {
      template.hasOutput('BedrockConfigSecretArn', {
        Export: {
          Name: 'TravelAI-BedrockConfigSecretArn-dev',
        },
      });
    });

    test('exports email service secret ARN', () => {
      template.hasOutput('EmailServiceSecretArn', {
        Export: {
          Name: 'TravelAI-EmailServiceSecretArn-dev',
        },
      });
    });

    test('exports secrets access policy ARN', () => {
      template.hasOutput('SecretsAccessPolicyArn', {
        Export: {
          Name: 'TravelAI-SecretsAccessPolicyArn-dev',
        },
      });
    });
  });

  describe('Tags', () => {
    test('applies component tag', () => {
      const secrets = template.findResources('AWS::SecretsManager::Secret');
      Object.values(secrets).forEach((secret: any) => {
        const tags = secret.Properties?.Tags || [];
        expect(tags).toContainEqual({ Key: 'Component', Value: 'Secrets' });
      });
    });

    test('applies stage tag', () => {
      const secrets = template.findResources('AWS::SecretsManager::Secret');
      Object.values(secrets).forEach((secret: any) => {
        const tags = secret.Properties?.Tags || [];
        expect(tags).toContainEqual({ Key: 'Stage', Value: 'dev' });
      });
    });
  });

  describe('Public Properties', () => {
    test('exposes rail API secret', () => {
      expect(secretsStack.railApiSecret).toBeDefined();
    });

    test('exposes bus API secret', () => {
      expect(secretsStack.busApiSecret).toBeDefined();
    });

    test('exposes hotel API secret', () => {
      expect(secretsStack.hotelApiSecret).toBeDefined();
    });

    test('exposes Stripe API secret', () => {
      expect(secretsStack.stripeApiSecret).toBeDefined();
    });

    test('exposes PayPal API secret', () => {
      expect(secretsStack.paypalApiSecret).toBeDefined();
    });

    test('exposes Bedrock config secret', () => {
      expect(secretsStack.bedrockConfigSecret).toBeDefined();
    });

    test('exposes email service secret', () => {
      expect(secretsStack.emailServiceSecret).toBeDefined();
    });

    test('exposes secrets access policy', () => {
      expect(secretsStack.secretsAccessPolicy).toBeDefined();
    });
  });
});
