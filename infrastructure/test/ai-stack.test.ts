import * as cdk from 'aws-cdk-lib';
import { Template, Match } from 'aws-cdk-lib/assertions';
import { AIStack } from '../lib/ai-stack';
import { getConfig } from '../lib/config';

describe('AIStack', () => {
  let app: cdk.App;
  let stack: cdk.Stack;
  let config: ReturnType<typeof getConfig>;

  beforeEach(() => {
    app = new cdk.App();
    stack = new cdk.Stack(app, 'TestStack');
    config = getConfig('dev');
  });

  test('creates Kendra index with correct configuration', () => {
    new AIStack(stack, 'AIStack', { config });

    const template = Template.fromStack(stack);

    // Verify Kendra index is created
    template.hasResourceProperties('AWS::Kendra::Index', {
      Name: 'travel-ai-search-dev',
      Description: 'Semantic search index for travel destinations, hotels, and activities',
      Edition: 'DEVELOPER_EDITION',
    });
  });

  test('creates Kendra index with document metadata configurations', () => {
    new AIStack(stack, 'AIStack', { config });

    const template = Template.fromStack(stack);

    // Verify document metadata configurations
    template.hasResourceProperties('AWS::Kendra::Index', {
      DocumentMetadataConfigurations: Match.arrayWith([
        Match.objectLike({
          Name: 'category',
          Type: 'STRING_VALUE',
        }),
        Match.objectLike({
          Name: 'location',
          Type: 'STRING_VALUE',
        }),
        Match.objectLike({
          Name: 'rating',
          Type: 'LONG_VALUE',
        }),
        Match.objectLike({
          Name: 'price_range',
          Type: 'STRING_VALUE',
        }),
        Match.objectLike({
          Name: 'region',
          Type: 'STRING_VALUE',
        }),
      ]),
    });
  });

  test('creates S3 bucket for Kendra data source', () => {
    new AIStack(stack, 'AIStack', { config });

    const template = Template.fromStack(stack);

    // Verify S3 bucket is created
    template.hasResourceProperties('AWS::S3::Bucket', {
      BucketName: 'travel-ai-kendra-data-dev',
      BucketEncryption: {
        ServerSideEncryptionConfiguration: [
          {
            ServerSideEncryptionByDefault: {
              SSEAlgorithm: 'AES256',
            },
          },
        ],
      },
      PublicAccessBlockConfiguration: {
        BlockPublicAcls: true,
        BlockPublicPolicy: true,
        IgnorePublicAcls: true,
        RestrictPublicBuckets: true,
      },
      VersioningConfiguration: {
        Status: 'Enabled',
      },
    });
  });

  test('creates IAM role for Kendra with correct permissions', () => {
    new AIStack(stack, 'AIStack', { config });

    const template = Template.fromStack(stack);

    // Verify IAM role is created
    template.hasResourceProperties('AWS::IAM::Role', {
      RoleName: 'travel-ai-kendra-role-dev',
      AssumeRolePolicyDocument: {
        Statement: [
          {
            Action: 'sts:AssumeRole',
            Effect: 'Allow',
            Principal: {
              Service: 'kendra.amazonaws.com',
            },
          },
        ],
      },
    });

    // Verify CloudWatch Logs permissions
    template.hasResourceProperties('AWS::IAM::Policy', {
      PolicyDocument: {
        Statement: Match.arrayWith([
          Match.objectLike({
            Action: [
              'cloudwatch:PutMetricData',
              'logs:CreateLogGroup',
              'logs:CreateLogStream',
              'logs:PutLogEvents',
            ],
            Effect: 'Allow',
          }),
        ]),
      },
    });
  });

  test('grants Kendra role read access to S3 bucket', () => {
    new AIStack(stack, 'AIStack', { config });

    const template = Template.fromStack(stack);

    // Verify S3 read permissions are granted
    template.hasResourceProperties('AWS::IAM::Policy', {
      PolicyDocument: {
        Statement: Match.arrayWith([
          Match.objectLike({
            Action: Match.arrayWith([
              's3:GetObject*',
              's3:GetBucket*',
              's3:List*',
            ]),
            Effect: 'Allow',
          }),
        ]),
      },
    });
  });

  test('creates CloudFormation outputs', () => {
    const testStack = new cdk.Stack(app, 'ParentStack');
    const aiStack = new AIStack(testStack, 'AIStack', { config });
    aiStack.createOutputs(testStack, config);

    const template = Template.fromStack(testStack);

    // Verify outputs are created
    template.hasOutput('KendraIndexId', {
      Description: 'Amazon Kendra Index ID',
      Export: {
        Name: 'TravelAI-KendraIndexId-dev',
      },
    });

    template.hasOutput('KendraDataSourceBucketName', {
      Description: 'S3 bucket for Kendra data source',
      Export: {
        Name: 'TravelAI-KendraDataSourceBucket-dev',
      },
    });
  });

  test('uses ENTERPRISE_EDITION for production environment', () => {
    const prodConfig = getConfig('prod');
    new AIStack(stack, 'AIStack', { config: prodConfig });

    const template = Template.fromStack(stack);

    template.hasResourceProperties('AWS::Kendra::Index', {
      Edition: 'ENTERPRISE_EDITION',
    });
  });

  test('sets correct removal policy for production', () => {
    const prodConfig = getConfig('prod');
    new AIStack(stack, 'AIStack', { config: prodConfig });

    const template = Template.fromStack(stack);

    // Verify S3 bucket has RETAIN policy for production
    template.hasResource('AWS::S3::Bucket', {
      DeletionPolicy: 'Retain',
      UpdateReplacePolicy: 'Retain',
    });
  });

  test('creates S3 data source with correct configuration', () => {
    const aiStack = new AIStack(stack, 'AIStack', { config });
    aiStack.createS3DataSource('TravelDataSource', config);

    const template = Template.fromStack(stack);

    // Verify data source is created
    template.hasResourceProperties('AWS::Kendra::DataSource', {
      Name: 'travel-data-s3-source-dev',
      Type: 'S3',
      Description: 'S3 data source for travel destinations, hotels, and activities',
      DataSourceConfiguration: {
        S3Configuration: {
          BucketName: Match.anyValue(), // Bucket name is a CloudFormation reference
          InclusionPrefixes: ['travel-data/'],
        },
      },
    });
  });

  test('creates data source role with correct permissions', () => {
    const aiStack = new AIStack(stack, 'AIStack', { config });
    aiStack.createS3DataSource('TravelDataSource', config);

    const template = Template.fromStack(stack);

    // Verify data source role
    template.hasResourceProperties('AWS::IAM::Role', {
      RoleName: 'travel-ai-kendra-datasource-dev',
      AssumeRolePolicyDocument: {
        Statement: [
          {
            Action: 'sts:AssumeRole',
            Effect: 'Allow',
            Principal: {
              Service: 'kendra.amazonaws.com',
            },
          },
        ],
      },
    });

    // Verify Kendra BatchPut/BatchDelete permissions
    template.hasResourceProperties('AWS::IAM::Policy', {
      PolicyDocument: {
        Statement: Match.arrayWith([
          Match.objectLike({
            Action: [
              'kendra:BatchPutDocument',
              'kendra:BatchDeleteDocument',
            ],
            Effect: 'Allow',
          }),
        ]),
      },
    });
  });

  test('configures Bedrock models correctly', () => {
    const aiStack = new AIStack(stack, 'AIStack', { config });

    // Verify Bedrock models are configured
    expect(aiStack.bedrockModels).toBeDefined();
    expect(aiStack.bedrockModels.length).toBe(4);

    // Verify model IDs
    const modelIds = aiStack.bedrockModels.map(m => m.modelId);
    expect(modelIds).toContain('anthropic.claude-3-sonnet-20240229-v1:0');
    expect(modelIds).toContain('anthropic.claude-3-haiku-20240307-v1:0');
    expect(modelIds).toContain('amazon.titan-embed-text-v1');
    expect(modelIds).toContain('amazon.titan-text-express-v1');
  });

  test('returns correct Bedrock model ARNs', () => {
    const aiStack = new AIStack(stack, 'AIStack', { config });
    const region = 'us-east-1';
    const accountId = '123456789012';

    const arns = aiStack.getBedrockModelArns(region, accountId);

    expect(arns).toHaveLength(4);
    expect(arns[0]).toBe('arn:aws:bedrock:us-east-1::foundation-model/anthropic.claude-3-sonnet-20240229-v1:0');
    expect(arns[1]).toBe('arn:aws:bedrock:us-east-1::foundation-model/anthropic.claude-3-haiku-20240307-v1:0');
    expect(arns[2]).toBe('arn:aws:bedrock:us-east-1::foundation-model/amazon.titan-embed-text-v1');
    expect(arns[3]).toBe('arn:aws:bedrock:us-east-1::foundation-model/amazon.titan-text-express-v1');
  });

  test('returns correct Bedrock model IDs for environment variables', () => {
    const aiStack = new AIStack(stack, 'AIStack', { config });

    const modelIds = aiStack.getBedrockModelIds();

    expect(modelIds).toEqual({
      BEDROCK_RECOMMENDATION_MODEL: 'anthropic.claude-3-sonnet-20240229-v1:0',
      BEDROCK_FAST_MODEL: 'anthropic.claude-3-haiku-20240307-v1:0',
      BEDROCK_EMBEDDING_MODEL: 'amazon.titan-embed-text-v1',
      BEDROCK_TEXT_MODEL: 'amazon.titan-text-express-v1',
    });
  });

  test('creates CloudFormation outputs with Bedrock information', () => {
    const testStack = new cdk.Stack(app, 'ParentStack');
    const aiStack = new AIStack(testStack, 'AIStack', { config });
    aiStack.createOutputs(testStack, config);

    const template = Template.fromStack(testStack);

    // Verify Bedrock outputs
    template.hasOutput('BedrockRegion', {
      Description: 'AWS Region for Bedrock API calls',
      Export: {
        Name: 'TravelAI-BedrockRegion-dev',
      },
    });

    template.hasOutput('BedrockModels', {
      Description: 'Comma-separated list of Bedrock model IDs',
      Export: {
        Name: 'TravelAI-BedrockModels-dev',
      },
    });
  });
});
