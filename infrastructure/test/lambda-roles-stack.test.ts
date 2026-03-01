import * as cdk from 'aws-cdk-lib';
import { Template, Match } from 'aws-cdk-lib/assertions';
import * as dynamodb from 'aws-cdk-lib/aws-dynamodb';
import * as s3 from 'aws-cdk-lib/aws-s3';
import * as secretsmanager from 'aws-cdk-lib/aws-secretsmanager';
import { LambdaRolesStack } from '../lib/lambda-roles-stack';
import { EnvironmentConfig } from '../lib/config';

describe('LambdaRolesStack', () => {
  let app: cdk.App;
  let stack: cdk.Stack;
  let template: Template;
  let config: EnvironmentConfig;

  beforeEach(() => {
    app = new cdk.App();
    stack = new cdk.Stack(app, 'TestStack');

    config = {
      stage: 'test',
      logRetentionDays: 7,
      enableXRay: true,
      enableWaf: false,
      lambdaMemorySize: 512,
      lambdaTimeout: 30,
      apiGatewayCachingEnabled: false,
      apiGatewayCacheTtl: 300,
      dynamoDbBillingMode: 'PAY_PER_REQUEST',
      enableBackup: false,
    };

    // Create mock resources
    const usersTable = new dynamodb.Table(stack, 'UsersTable', {
      partitionKey: { name: 'userId', type: dynamodb.AttributeType.STRING },
    });

    const bookingsTable = new dynamodb.Table(stack, 'BookingsTable', {
      partitionKey: { name: 'bookingId', type: dynamodb.AttributeType.STRING },
      sortKey: { name: 'userId', type: dynamodb.AttributeType.STRING },
    });

    const travelDataTable = new dynamodb.Table(stack, 'TravelDataTable', {
      partitionKey: { name: 'locationId', type: dynamodb.AttributeType.STRING },
      sortKey: { name: 'category', type: dynamodb.AttributeType.STRING },
    });

    const staticAssetsBucket = new s3.Bucket(stack, 'StaticAssetsBucket');

    const railApiSecret = new secretsmanager.Secret(stack, 'RailApiSecret');
    const busApiSecret = new secretsmanager.Secret(stack, 'BusApiSecret');
    const hotelApiSecret = new secretsmanager.Secret(stack, 'HotelApiSecret');
    const stripeApiSecret = new secretsmanager.Secret(stack, 'StripeApiSecret');
    const paypalApiSecret = new secretsmanager.Secret(stack, 'PayPalApiSecret');

    // Create Lambda Roles Stack
    new LambdaRolesStack(stack, 'LambdaRoles', {
      config,
      usersTable,
      bookingsTable,
      travelDataTable,
      staticAssetsBucket,
      railApiSecret,
      busApiSecret,
      hotelApiSecret,
      stripeApiSecret,
      paypalApiSecret,
    });

    template = Template.fromStack(stack);
  });

  describe('Auth Handler Role', () => {
    test('should create Auth Handler role', () => {
      template.hasResourceProperties('AWS::IAM::Role', {
        RoleName: 'travel-ai-auth-handler-test',
        AssumeRolePolicyDocument: Match.objectLike({
          Statement: Match.arrayWith([
            Match.objectLike({
              Action: 'sts:AssumeRole',
              Effect: 'Allow',
              Principal: {
                Service: 'lambda.amazonaws.com',
              },
            }),
          ]),
        }),
      });
    });

    test('should have basic Lambda execution policy', () => {
      template.hasResourceProperties('AWS::IAM::Role', {
        RoleName: 'travel-ai-auth-handler-test',
        ManagedPolicyArns: Match.arrayWith([
          Match.objectLike({
            'Fn::Join': Match.arrayWith([
              Match.arrayWith([
                Match.stringLikeRegexp('AWSLambdaBasicExecutionRole'),
              ]),
            ]),
          }),
        ]),
      });
    });

    test('should have Cognito permissions', () => {
      template.hasResourceProperties('AWS::IAM::Policy', {
        PolicyDocument: Match.objectLike({
          Statement: Match.arrayWith([
            Match.objectLike({
              Action: Match.arrayWith([
                'cognito-idp:AdminInitiateAuth',
                'cognito-idp:AdminCreateUser',
              ]),
              Effect: 'Allow',
            }),
          ]),
        }),
      });
    });

    test('should have DynamoDB permissions for Users table', () => {
      template.hasResourceProperties('AWS::IAM::Policy', {
        PolicyDocument: Match.objectLike({
          Statement: Match.arrayWith([
            Match.objectLike({
              Action: Match.arrayWith([
                'dynamodb:BatchGetItem',
                'dynamodb:GetItem',
                'dynamodb:PutItem',
                'dynamodb:UpdateItem',
              ]),
              Effect: 'Allow',
            }),
          ]),
        }),
      });
    });
  });

  describe('Search Orchestrator Role', () => {
    test('should create Search Orchestrator role', () => {
      template.hasResourceProperties('AWS::IAM::Role', {
        RoleName: 'travel-ai-search-orchestrator-test',
      });
    });

    test('should have Kendra permissions', () => {
      template.hasResourceProperties('AWS::IAM::Policy', {
        PolicyDocument: Match.objectLike({
          Statement: Match.arrayWith([
            Match.objectLike({
              Action: Match.arrayWith([
                'kendra:Query',
                'kendra:DescribeIndex',
              ]),
              Effect: 'Allow',
            }),
          ]),
        }),
      });
    });

    test('should have Bedrock permissions', () => {
      template.hasResourceProperties('AWS::IAM::Policy', {
        PolicyDocument: Match.objectLike({
          Statement: Match.arrayWith([
            Match.objectLike({
              Action: 'bedrock:InvokeModel',
              Effect: 'Allow',
            }),
          ]),
        }),
      });
    });
  });

  describe('Recommendation Engine Role', () => {
    test('should create Recommendation Engine role', () => {
      template.hasResourceProperties('AWS::IAM::Role', {
        RoleName: 'travel-ai-recommendation-engine-test',
      });
    });

    test('should have Bedrock streaming permissions', () => {
      template.hasResourceProperties('AWS::IAM::Policy', {
        PolicyDocument: Match.objectLike({
          Statement: Match.arrayWith([
            Match.objectLike({
              Action: Match.arrayWith([
                'bedrock:InvokeModel',
                'bedrock:InvokeModelWithResponseStream',
              ]),
              Effect: 'Allow',
            }),
          ]),
        }),
      });
    });

    test('should have read access to multiple tables', () => {
      template.hasResourceProperties('AWS::IAM::Policy', {
        PolicyDocument: Match.objectLike({
          Statement: Match.arrayWith([
            Match.objectLike({
              Action: Match.arrayWith([
                'dynamodb:BatchGetItem',
                'dynamodb:GetItem',
              ]),
              Effect: 'Allow',
            }),
          ]),
        }),
      });
    });
  });

  describe('Booking Processor Role', () => {
    test('should create Booking Processor role', () => {
      template.hasResourceProperties('AWS::IAM::Role', {
        RoleName: 'travel-ai-booking-processor-test',
      });
    });

    test('should have Secrets Manager permissions', () => {
      template.hasResourceProperties('AWS::IAM::Policy', {
        PolicyDocument: Match.objectLike({
          Statement: Match.arrayWith([
            Match.objectLike({
              Action: Match.arrayWith([
                'secretsmanager:GetSecretValue',
              ]),
              Effect: 'Allow',
            }),
          ]),
        }),
      });
    });

    test('should have SNS publish permissions', () => {
      template.hasResourceProperties('AWS::IAM::Policy', {
        PolicyDocument: Match.objectLike({
          Statement: Match.arrayWith([
            Match.objectLike({
              Action: 'sns:Publish',
              Effect: 'Allow',
            }),
          ]),
        }),
      });
    });
  });

  describe('Notification Manager Role', () => {
    test('should create Notification Manager role', () => {
      template.hasResourceProperties('AWS::IAM::Role', {
        RoleName: 'travel-ai-notification-manager-test',
      });
    });

    test('should have SNS permissions', () => {
      template.hasResourceProperties('AWS::IAM::Policy', {
        PolicyDocument: Match.objectLike({
          Statement: Match.arrayWith([
            Match.objectLike({
              Action: Match.arrayWith([
                'sns:Publish',
                'sns:Subscribe',
                'sns:Unsubscribe',
              ]),
              Effect: 'Allow',
            }),
          ]),
        }),
      });
    });

    test('should have SES permissions', () => {
      template.hasResourceProperties('AWS::IAM::Policy', {
        PolicyDocument: Match.objectLike({
          Statement: Match.arrayWith([
            Match.objectLike({
              Action: Match.arrayWith([
                'ses:SendEmail',
                'ses:SendRawEmail',
                'ses:SendTemplatedEmail',
              ]),
              Effect: 'Allow',
            }),
          ]),
        }),
      });
    });

    test('should have Pinpoint permissions', () => {
      template.hasResourceProperties('AWS::IAM::Policy', {
        PolicyDocument: Match.objectLike({
          Statement: Match.arrayWith([
            Match.objectLike({
              Action: Match.arrayWith([
                'mobiletargeting:SendMessages',
                'mobiletargeting:SendUsersMessages',
              ]),
              Effect: 'Allow',
            }),
          ]),
        }),
      });
    });
  });

  describe('X-Ray Tracing', () => {
    test('should have X-Ray permissions when enabled', () => {
      template.hasResourceProperties('AWS::IAM::Policy', {
        PolicyDocument: Match.objectLike({
          Statement: Match.arrayWith([
            Match.objectLike({
              Action: Match.arrayWith([
                'xray:PutTraceSegments',
                'xray:PutTelemetryRecords',
              ]),
              Effect: 'Allow',
            }),
          ]),
        }),
      });
    });
  });

  describe('Tags', () => {
    test('should have appropriate tags', () => {
      const roles = template.findResources('AWS::IAM::Role');
      Object.values(roles).forEach((role: any) => {
        if (role.Properties?.RoleName?.startsWith('travel-ai-')) {
          expect(role.Properties.Tags).toEqual(
            expect.arrayContaining([
              { Key: 'Component', Value: 'LambdaRoles' },
              { Key: 'Stage', Value: 'test' },
            ])
          );
        }
      });
    });
  });

  describe('Role Count', () => {
    test('should create exactly 5 Lambda execution roles', () => {
      const roles = template.findResources('AWS::IAM::Role', {
        Properties: {
          RoleName: Match.stringLikeRegexp('^travel-ai-.*-test$'),
        },
      });
      
      const lambdaRoles = Object.values(roles).filter((role: any) => 
        role.Properties?.RoleName?.startsWith('travel-ai-') &&
        !role.Properties?.RoleName?.includes('authenticated')
      );
      
      expect(lambdaRoles.length).toBe(5);
    });
  });
});
