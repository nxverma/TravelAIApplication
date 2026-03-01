import * as cdk from 'aws-cdk-lib';
import * as kendra from 'aws-cdk-lib/aws-kendra';
import * as iam from 'aws-cdk-lib/aws-iam';
import * as s3 from 'aws-cdk-lib/aws-s3';
import { Construct } from 'constructs';
import { EnvironmentConfig } from './config';

export interface AIStackProps {
  config: EnvironmentConfig;
}

/**
 * Bedrock model configuration
 */
export interface BedrockModelConfig {
  modelId: string;
  modelName: string;
  provider: string;
  useCase: string;
}

/**
 * AI Stack - Amazon Kendra for vector search and Amazon Bedrock for AI
 * 
 * This stack creates:
 * - Amazon Kendra index for semantic search of travel data
 * - S3 bucket for Kendra data source
 * - IAM roles for Kendra access
 * - Bedrock model access configuration
 */
export class AIStack extends Construct {
  public readonly kendraIndex: kendra.CfnIndex;
  public readonly kendraDataSourceBucket: s3.Bucket;
  public readonly kendraRole: iam.Role;
  public readonly bedrockModels: BedrockModelConfig[];

  constructor(scope: Construct, id: string, props: AIStackProps) {
    super(scope, id);

    const { config } = props;

    // Create S3 bucket for Kendra data source
    this.kendraDataSourceBucket = new s3.Bucket(this, 'KendraDataSourceBucket', {
      bucketName: `travel-ai-kendra-data-${config.stage}`,
      encryption: s3.BucketEncryption.S3_MANAGED,
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      versioned: true,
      lifecycleRules: [
        {
          id: 'DeleteOldVersions',
          noncurrentVersionExpiration: cdk.Duration.days(30),
        },
      ],
      removalPolicy: config.stage === 'prod' ? cdk.RemovalPolicy.RETAIN : cdk.RemovalPolicy.DESTROY,
      autoDeleteObjects: config.stage !== 'prod',
    });

    // Create IAM role for Kendra
    this.kendraRole = new iam.Role(this, 'KendraRole', {
      roleName: `travel-ai-kendra-role-${config.stage}`,
      assumedBy: new iam.ServicePrincipal('kendra.amazonaws.com'),
      description: 'IAM role for Amazon Kendra index',
    });

    // Grant Kendra access to CloudWatch Logs
    this.kendraRole.addToPolicy(
      new iam.PolicyStatement({
        effect: iam.Effect.ALLOW,
        actions: [
          'cloudwatch:PutMetricData',
          'logs:CreateLogGroup',
          'logs:CreateLogStream',
          'logs:PutLogEvents',
        ],
        resources: ['*'],
      })
    );

    // Grant Kendra access to S3 data source bucket
    this.kendraDataSourceBucket.grantRead(this.kendraRole);

    // Create Kendra index
    this.kendraIndex = new kendra.CfnIndex(this, 'TravelSearchIndex', {
      name: `travel-ai-search-${config.stage}`,
      description: 'Semantic search index for travel destinations, hotels, and activities',
      edition: config.stage === 'prod' ? 'ENTERPRISE_EDITION' : 'DEVELOPER_EDITION',
      roleArn: this.kendraRole.roleArn,
      
      // Configure document metadata for travel data
      documentMetadataConfigurations: [
        {
          name: 'category',
          type: 'STRING_VALUE',
          search: {
            displayable: true,
            facetable: true,
            searchable: true,
          },
        },
        {
          name: 'location',
          type: 'STRING_VALUE',
          search: {
            displayable: true,
            facetable: true,
            searchable: true,
          },
        },
        {
          name: 'rating',
          type: 'LONG_VALUE',
          search: {
            displayable: true,
            facetable: true,
            searchable: false,
            sortable: true,
          },
        },
        {
          name: 'price_range',
          type: 'STRING_VALUE',
          search: {
            displayable: true,
            facetable: true,
            searchable: false,
          },
        },
        {
          name: 'region',
          type: 'STRING_VALUE',
          search: {
            displayable: true,
            facetable: true,
            searchable: true,
          },
        },
      ],

      // User context policy - set to ATTRIBUTE_FILTER for simpler configuration
      // USER_TOKEN requires additional JWT configuration
      userContextPolicy: 'ATTRIBUTE_FILTER',
    });

    // Add tags
    cdk.Tags.of(this.kendraIndex).add('Project', 'TravelAI');
    cdk.Tags.of(this.kendraIndex).add('Environment', config.stage);
    cdk.Tags.of(this.kendraIndex).add('ManagedBy', 'CDK');

    // Configure Bedrock models for AI recommendations
    this.bedrockModels = this.configureBedrockModels();
  }

  /**
   * Configure Bedrock models for the application
   * 
   * Note: Model access must be enabled manually in the AWS Bedrock console
   * before these models can be used. See documentation for setup instructions.
   */
  private configureBedrockModels(): BedrockModelConfig[] {
    return [
      {
        modelId: 'anthropic.claude-3-sonnet-20240229-v1:0',
        modelName: 'Claude 3 Sonnet',
        provider: 'Anthropic',
        useCase: 'Primary model for travel recommendations and conversational AI',
      },
      {
        modelId: 'anthropic.claude-3-haiku-20240307-v1:0',
        modelName: 'Claude 3 Haiku',
        provider: 'Anthropic',
        useCase: 'Fast responses for search suggestions and quick queries',
      },
      {
        modelId: 'amazon.titan-embed-text-v1',
        modelName: 'Titan Embeddings G1 - Text',
        provider: 'Amazon',
        useCase: 'Generate vector embeddings for semantic search',
      },
      {
        modelId: 'amazon.titan-text-express-v1',
        modelName: 'Titan Text G1 - Express',
        provider: 'Amazon',
        useCase: 'Backup model for text generation tasks',
      },
    ];
  }

  /**
   * Get Bedrock model ARNs for IAM policy configuration
   * 
   * @param region AWS region where Bedrock is available
   * @param accountId AWS account ID
   * @returns Array of Bedrock model ARNs
   */
  public getBedrockModelArns(region: string, accountId: string): string[] {
    return this.bedrockModels.map(
      model => `arn:aws:bedrock:${region}::foundation-model/${model.modelId}`
    );
  }

  /**
   * Get Bedrock model IDs for environment variables
   * 
   * @returns Object with model IDs for different use cases
   */
  public getBedrockModelIds(): Record<string, string> {
    return {
      BEDROCK_RECOMMENDATION_MODEL: 'anthropic.claude-3-sonnet-20240229-v1:0',
      BEDROCK_FAST_MODEL: 'anthropic.claude-3-haiku-20240307-v1:0',
      BEDROCK_EMBEDDING_MODEL: 'amazon.titan-embed-text-v1',
      BEDROCK_TEXT_MODEL: 'amazon.titan-text-express-v1',
    };
  }

  /**
   * Create CloudFormation outputs
   * This should be called from the parent stack
   */
  public createOutputs(scope: Construct, config: EnvironmentConfig): void {
    new cdk.CfnOutput(scope, 'KendraIndexId', {
      value: this.kendraIndex.attrId,
      description: 'Amazon Kendra Index ID',
      exportName: `TravelAI-KendraIndexId-${config.stage}`,
    });

    new cdk.CfnOutput(scope, 'KendraDataSourceBucketName', {
      value: this.kendraDataSourceBucket.bucketName,
      description: 'S3 bucket for Kendra data source',
      exportName: `TravelAI-KendraDataSourceBucket-${config.stage}`,
    });

    new cdk.CfnOutput(scope, 'BedrockRegion', {
      value: cdk.Stack.of(scope).region,
      description: 'AWS Region for Bedrock API calls',
      exportName: `TravelAI-BedrockRegion-${config.stage}`,
    });

    new cdk.CfnOutput(scope, 'BedrockModels', {
      value: this.bedrockModels.map(m => m.modelId).join(','),
      description: 'Comma-separated list of Bedrock model IDs',
      exportName: `TravelAI-BedrockModels-${config.stage}`,
    });
  }

  /**
   * Create S3 data source for Kendra index
   * This can be called after the index is created to add data sources
   */
  public createS3DataSource(id: string, config: EnvironmentConfig): kendra.CfnDataSource {
    const dataSourceRole = new iam.Role(this, `${id}Role`, {
      roleName: `travel-ai-kendra-datasource-${config.stage}`,
      assumedBy: new iam.ServicePrincipal('kendra.amazonaws.com'),
      description: 'IAM role for Kendra S3 data source',
    });

    // Grant access to S3 bucket
    this.kendraDataSourceBucket.grantRead(dataSourceRole);

    // Grant Kendra permissions
    dataSourceRole.addToPolicy(
      new iam.PolicyStatement({
        effect: iam.Effect.ALLOW,
        actions: [
          'kendra:BatchPutDocument',
          'kendra:BatchDeleteDocument',
        ],
        resources: [this.kendraIndex.attrArn],
      })
    );

    const dataSource = new kendra.CfnDataSource(this, id, {
      name: `travel-data-s3-source-${config.stage}`,
      indexId: this.kendraIndex.attrId,
      type: 'S3',
      roleArn: dataSourceRole.roleArn,
      dataSourceConfiguration: {
        s3Configuration: {
          bucketName: this.kendraDataSourceBucket.bucketName,
          inclusionPrefixes: ['travel-data/'],
        },
      },
      description: 'S3 data source for travel destinations, hotels, and activities',
    });

    return dataSource;
  }
}
