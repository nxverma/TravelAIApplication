import * as cdk from 'aws-cdk-lib';
import * as secretsmanager from 'aws-cdk-lib/aws-secretsmanager';
import * as iam from 'aws-cdk-lib/aws-iam';
import { Construct } from 'constructs';
import { EnvironmentConfig } from './config';

export interface SecretsStackProps extends cdk.StackProps {
  config: EnvironmentConfig;
}

/**
 * Secrets Stack - AWS Secrets Manager for API Keys
 * 
 * Creates and manages secrets for external API integrations:
 * - Rail booking API credentials
 * - Bus booking API credentials
 * - Hotel booking API credentials
 * - Payment processing API keys (Stripe, PayPal)
 * - Amazon Bedrock API configuration
 * - Email service credentials
 */
export class SecretsStack extends cdk.NestedStack {
  public readonly railApiSecret: secretsmanager.Secret;
  public readonly busApiSecret: secretsmanager.Secret;
  public readonly hotelApiSecret: secretsmanager.Secret;
  public readonly stripeApiSecret: secretsmanager.Secret;
  public readonly paypalApiSecret: secretsmanager.Secret;
  public readonly bedrockConfigSecret: secretsmanager.Secret;
  public readonly emailServiceSecret: secretsmanager.Secret;
  public readonly secretsAccessPolicy: iam.ManagedPolicy;

  constructor(scope: Construct, id: string, props: SecretsStackProps) {
    super(scope, id, props);

    const { config } = props;

    // Rail Booking API Secret (Trainline, Amtrak)
    this.railApiSecret = new secretsmanager.Secret(this, 'RailApiSecret', {
      secretName: `travel-ai/rail-api/${config.stage}`,
      description: 'API credentials for rail booking services (Trainline, Amtrak)',
      generateSecretString: {
        secretStringTemplate: JSON.stringify({
          provider: 'trainline',
          environment: config.stage,
        }),
        generateStringKey: 'apiKey',
        excludePunctuation: true,
        includeSpace: false,
      },
      removalPolicy: config.stage === 'prod'
        ? cdk.RemovalPolicy.RETAIN
        : cdk.RemovalPolicy.DESTROY,
    });

    // Bus Booking API Secret (Greyhound, FlixBus)
    this.busApiSecret = new secretsmanager.Secret(this, 'BusApiSecret', {
      secretName: `travel-ai/bus-api/${config.stage}`,
      description: 'API credentials for bus booking services (Greyhound, FlixBus)',
      generateSecretString: {
        secretStringTemplate: JSON.stringify({
          provider: 'flixbus',
          environment: config.stage,
        }),
        generateStringKey: 'apiKey',
        excludePunctuation: true,
        includeSpace: false,
      },
      removalPolicy: config.stage === 'prod'
        ? cdk.RemovalPolicy.RETAIN
        : cdk.RemovalPolicy.DESTROY,
    });

    // Hotel Booking API Secret (Booking.com, Expedia)
    this.hotelApiSecret = new secretsmanager.Secret(this, 'HotelApiSecret', {
      secretName: `travel-ai/hotel-api/${config.stage}`,
      description: 'API credentials for hotel booking services (Booking.com, Expedia)',
      generateSecretString: {
        secretStringTemplate: JSON.stringify({
          provider: 'booking.com',
          environment: config.stage,
        }),
        generateStringKey: 'apiKey',
        excludePunctuation: true,
        includeSpace: false,
      },
      removalPolicy: config.stage === 'prod'
        ? cdk.RemovalPolicy.RETAIN
        : cdk.RemovalPolicy.DESTROY,
    });

    // Stripe API Secret
    this.stripeApiSecret = new secretsmanager.Secret(this, 'StripeApiSecret', {
      secretName: `travel-ai/stripe-api/${config.stage}`,
      description: 'Stripe API credentials for payment processing',
      generateSecretString: {
        secretStringTemplate: JSON.stringify({
          provider: 'stripe',
          environment: config.stage,
          webhookSigningSecret: 'placeholder',
        }),
        generateStringKey: 'apiKey',
        excludePunctuation: true,
        includeSpace: false,
      },
      removalPolicy: config.stage === 'prod'
        ? cdk.RemovalPolicy.RETAIN
        : cdk.RemovalPolicy.DESTROY,
    });

    // PayPal API Secret
    this.paypalApiSecret = new secretsmanager.Secret(this, 'PayPalApiSecret', {
      secretName: `travel-ai/paypal-api/${config.stage}`,
      description: 'PayPal API credentials for payment processing',
      generateSecretString: {
        secretStringTemplate: JSON.stringify({
          provider: 'paypal',
          environment: config.stage,
          clientId: 'placeholder',
        }),
        generateStringKey: 'clientSecret',
        excludePunctuation: true,
        includeSpace: false,
      },
      removalPolicy: config.stage === 'prod'
        ? cdk.RemovalPolicy.RETAIN
        : cdk.RemovalPolicy.DESTROY,
    });

    // Amazon Bedrock Configuration Secret
    this.bedrockConfigSecret = new secretsmanager.Secret(this, 'BedrockConfigSecret', {
      secretName: `travel-ai/bedrock-config/${config.stage}`,
      description: 'Amazon Bedrock configuration and model settings',
      secretObjectValue: {
        modelId: cdk.SecretValue.unsafePlainText('anthropic.claude-v2'),
        maxTokens: cdk.SecretValue.unsafePlainText('2048'),
        temperature: cdk.SecretValue.unsafePlainText('0.7'),
        topP: cdk.SecretValue.unsafePlainText('0.9'),
      },
      removalPolicy: config.stage === 'prod'
        ? cdk.RemovalPolicy.RETAIN
        : cdk.RemovalPolicy.DESTROY,
    });

    // Email Service Secret (for external email providers if not using SES)
    this.emailServiceSecret = new secretsmanager.Secret(this, 'EmailServiceSecret', {
      secretName: `travel-ai/email-service/${config.stage}`,
      description: 'Email service credentials for transactional emails',
      generateSecretString: {
        secretStringTemplate: JSON.stringify({
          provider: 'ses',
          environment: config.stage,
          fromEmail: `noreply@${config.domainName || 'travelai.com'}`,
        }),
        generateStringKey: 'apiKey',
        excludePunctuation: true,
        includeSpace: false,
      },
      removalPolicy: config.stage === 'prod'
        ? cdk.RemovalPolicy.RETAIN
        : cdk.RemovalPolicy.DESTROY,
    });

    // Create IAM Managed Policy for Lambda functions to access secrets
    this.secretsAccessPolicy = new iam.ManagedPolicy(this, 'SecretsAccessPolicy', {
      managedPolicyName: `travel-ai-secrets-access-${config.stage}`,
      description: 'Policy allowing Lambda functions to read secrets from Secrets Manager',
      statements: [
        new iam.PolicyStatement({
          effect: iam.Effect.ALLOW,
          actions: [
            'secretsmanager:GetSecretValue',
            'secretsmanager:DescribeSecret',
          ],
          resources: [
            this.railApiSecret.secretArn,
            this.busApiSecret.secretArn,
            this.hotelApiSecret.secretArn,
            this.stripeApiSecret.secretArn,
            this.paypalApiSecret.secretArn,
            this.bedrockConfigSecret.secretArn,
            this.emailServiceSecret.secretArn,
          ],
        }),
        new iam.PolicyStatement({
          effect: iam.Effect.ALLOW,
          actions: [
            'kms:Decrypt',
            'kms:DescribeKey',
          ],
          resources: ['*'],
          conditions: {
            StringEquals: {
              'kms:ViaService': `secretsmanager.${cdk.Aws.REGION}.amazonaws.com`,
            },
          },
        }),
      ],
    });

    // Add tags
    cdk.Tags.of(this).add('Component', 'Secrets');
    cdk.Tags.of(this).add('Stage', config.stage);

    // Outputs
    new cdk.CfnOutput(this, 'RailApiSecretArn', {
      value: this.railApiSecret.secretArn,
      description: 'Rail API Secret ARN',
      exportName: `TravelAI-RailApiSecretArn-${config.stage}`,
    });

    new cdk.CfnOutput(this, 'BusApiSecretArn', {
      value: this.busApiSecret.secretArn,
      description: 'Bus API Secret ARN',
      exportName: `TravelAI-BusApiSecretArn-${config.stage}`,
    });

    new cdk.CfnOutput(this, 'HotelApiSecretArn', {
      value: this.hotelApiSecret.secretArn,
      description: 'Hotel API Secret ARN',
      exportName: `TravelAI-HotelApiSecretArn-${config.stage}`,
    });

    new cdk.CfnOutput(this, 'StripeApiSecretArn', {
      value: this.stripeApiSecret.secretArn,
      description: 'Stripe API Secret ARN',
      exportName: `TravelAI-StripeApiSecretArn-${config.stage}`,
    });

    new cdk.CfnOutput(this, 'PayPalApiSecretArn', {
      value: this.paypalApiSecret.secretArn,
      description: 'PayPal API Secret ARN',
      exportName: `TravelAI-PayPalApiSecretArn-${config.stage}`,
    });

    new cdk.CfnOutput(this, 'BedrockConfigSecretArn', {
      value: this.bedrockConfigSecret.secretArn,
      description: 'Bedrock Config Secret ARN',
      exportName: `TravelAI-BedrockConfigSecretArn-${config.stage}`,
    });

    new cdk.CfnOutput(this, 'EmailServiceSecretArn', {
      value: this.emailServiceSecret.secretArn,
      description: 'Email Service Secret ARN',
      exportName: `TravelAI-EmailServiceSecretArn-${config.stage}`,
    });

    new cdk.CfnOutput(this, 'SecretsAccessPolicyArn', {
      value: this.secretsAccessPolicy.managedPolicyArn,
      description: 'Secrets Access Policy ARN',
      exportName: `TravelAI-SecretsAccessPolicyArn-${config.stage}`,
    });
  }
}
