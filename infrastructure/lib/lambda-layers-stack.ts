import * as cdk from 'aws-cdk-lib';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import * as path from 'path';
import { Construct } from 'constructs';
import { EnvironmentConfig } from './config';

export interface LambdaLayersStackProps {
  config: EnvironmentConfig;
}

/**
 * Lambda Layers Stack - Creates Lambda layers for shared dependencies
 * 
 * Provides three layers:
 * 1. Common Utils Layer: Logging, response builders, validation utilities
 * 2. AWS SDK Clients Layer: Pre-configured AWS SDK v3 clients
 * 3. External API Clients Layer: Third-party API clients (rail, bus, hotel, payment)
 */
export class LambdaLayersStack extends Construct {
  public readonly commonUtilsLayer: lambda.LayerVersion;
  public readonly awsSdkClientsLayer: lambda.LayerVersion;
  public readonly externalApiClientsLayer: lambda.LayerVersion;

  constructor(scope: Construct, id: string, props: LambdaLayersStackProps) {
    super(scope, id);

    const { config } = props;

    // Common Utils Layer
    this.commonUtilsLayer = new lambda.LayerVersion(this, 'CommonUtilsLayer', {
      layerVersionName: `travel-ai-common-utils-${config.stage}`,
      description: 'Common utilities for Travel AI Lambda functions (logging, response builders, validation)',
      code: lambda.Code.fromAsset(path.join(__dirname, '../../lambda/layers/common-utils')),
      compatibleRuntimes: [
        lambda.Runtime.NODEJS_18_X,
        lambda.Runtime.NODEJS_20_X,
      ],
      compatibleArchitectures: [lambda.Architecture.X86_64, lambda.Architecture.ARM_64],
      removalPolicy: cdk.RemovalPolicy.RETAIN,
    });

    // AWS SDK Clients Layer
    this.awsSdkClientsLayer = new lambda.LayerVersion(this, 'AwsSdkClientsLayer', {
      layerVersionName: `travel-ai-aws-sdk-clients-${config.stage}`,
      description: 'AWS SDK v3 clients for Travel AI Lambda functions (DynamoDB, Secrets Manager, SNS, SES, Bedrock, Kendra)',
      code: lambda.Code.fromAsset(path.join(__dirname, '../../lambda/layers/aws-sdk-clients')),
      compatibleRuntimes: [
        lambda.Runtime.NODEJS_18_X,
        lambda.Runtime.NODEJS_20_X,
      ],
      compatibleArchitectures: [lambda.Architecture.X86_64, lambda.Architecture.ARM_64],
      removalPolicy: cdk.RemovalPolicy.RETAIN,
    });

    // External API Clients Layer
    this.externalApiClientsLayer = new lambda.LayerVersion(this, 'ExternalApiClientsLayer', {
      layerVersionName: `travel-ai-external-api-clients-${config.stage}`,
      description: 'External API clients for Travel AI Lambda functions (rail, bus, hotel, payment APIs)',
      code: lambda.Code.fromAsset(path.join(__dirname, '../../lambda/layers/external-api-clients')),
      compatibleRuntimes: [
        lambda.Runtime.NODEJS_18_X,
        lambda.Runtime.NODEJS_20_X,
      ],
      compatibleArchitectures: [lambda.Architecture.X86_64, lambda.Architecture.ARM_64],
      removalPolicy: cdk.RemovalPolicy.RETAIN,
    });

    // Add tags
    cdk.Tags.of(this).add('Component', 'LambdaLayers');
    cdk.Tags.of(this).add('Stage', config.stage);
  }

  /**
   * Get all layers as an array for easy attachment to Lambda functions
   */
  public getAllLayers(): lambda.ILayerVersion[] {
    return [
      this.commonUtilsLayer,
      this.awsSdkClientsLayer,
      this.externalApiClientsLayer,
    ];
  }

  /**
   * Create stack outputs for the Lambda layers
   * This method should be called from the parent stack
   */
  public createOutputs(stack: cdk.Stack, config: EnvironmentConfig): void {
    new cdk.CfnOutput(stack, 'CommonUtilsLayerArn', {
      value: this.commonUtilsLayer.layerVersionArn,
      description: 'ARN of the Common Utils Lambda Layer',
      exportName: `TravelAI-CommonUtilsLayerArn-${config.stage}`,
    });

    new cdk.CfnOutput(stack, 'AwsSdkClientsLayerArn', {
      value: this.awsSdkClientsLayer.layerVersionArn,
      description: 'ARN of the AWS SDK Clients Lambda Layer',
      exportName: `TravelAI-AwsSdkClientsLayerArn-${config.stage}`,
    });

    new cdk.CfnOutput(stack, 'ExternalApiClientsLayerArn', {
      value: this.externalApiClientsLayer.layerVersionArn,
      description: 'ARN of the External API Clients Lambda Layer',
      exportName: `TravelAI-ExternalApiClientsLayerArn-${config.stage}`,
    });
  }
}
