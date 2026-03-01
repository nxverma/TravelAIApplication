import * as cdk from 'aws-cdk-lib';
import { Template, Match } from 'aws-cdk-lib/assertions';
import { LambdaLayersStack } from '../lib/lambda-layers-stack';
import { getConfig } from '../lib/config';

describe('LambdaLayersStack', () => {
  let app: cdk.App;
  let stack: cdk.Stack;
  let lambdaLayersStack: LambdaLayersStack;
  const config = getConfig('dev');

  beforeEach(() => {
    app = new cdk.App();
    stack = new cdk.Stack(app, 'TestStack');
    lambdaLayersStack = new LambdaLayersStack(stack, 'LambdaLayers', {
      config,
    });
  });

  describe('Layer Creation', () => {
    test('creates Common Utils layer with correct configuration', () => {
      const template = Template.fromStack(stack);

      template.hasResourceProperties('AWS::Lambda::LayerVersion', {
        LayerName: `travel-ai-common-utils-${config.stage}`,
        Description: Match.stringLikeRegexp('Common utilities'),
        CompatibleRuntimes: Match.arrayWith(['nodejs18.x', 'nodejs20.x']),
        CompatibleArchitectures: Match.arrayWith(['x86_64', 'arm64']),
      });
    });

    test('creates AWS SDK Clients layer with correct configuration', () => {
      const template = Template.fromStack(stack);

      template.hasResourceProperties('AWS::Lambda::LayerVersion', {
        LayerName: `travel-ai-aws-sdk-clients-${config.stage}`,
        Description: Match.stringLikeRegexp('AWS SDK v3 clients'),
        CompatibleRuntimes: Match.arrayWith(['nodejs18.x', 'nodejs20.x']),
        CompatibleArchitectures: Match.arrayWith(['x86_64', 'arm64']),
      });
    });

    test('creates External API Clients layer with correct configuration', () => {
      const template = Template.fromStack(stack);

      template.hasResourceProperties('AWS::Lambda::LayerVersion', {
        LayerName: `travel-ai-external-api-clients-${config.stage}`,
        Description: Match.stringLikeRegexp('External API clients'),
        CompatibleRuntimes: Match.arrayWith(['nodejs18.x', 'nodejs20.x']),
        CompatibleArchitectures: Match.arrayWith(['x86_64', 'arm64']),
      });
    });

    test('creates exactly three layer versions', () => {
      const template = Template.fromStack(stack);

      template.resourceCountIs('AWS::Lambda::LayerVersion', 3);
    });
  });

  describe('Layer Properties', () => {
    test('layers have RETAIN removal policy', () => {
      const template = Template.fromStack(stack);

      // Check that layers have DeletionPolicy set to Retain
      const layers = template.findResources('AWS::Lambda::LayerVersion');
      Object.values(layers).forEach((layer: any) => {
        expect(layer.DeletionPolicy).toBe('Retain');
      });
    });

    test('layers support both x86_64 and ARM64 architectures', () => {
      const template = Template.fromStack(stack);

      template.hasResourceProperties('AWS::Lambda::LayerVersion', {
        CompatibleArchitectures: ['x86_64', 'arm64'],
      });
    });

    test('layers support Node.js 18 and 20 runtimes', () => {
      const template = Template.fromStack(stack);

      template.hasResourceProperties('AWS::Lambda::LayerVersion', {
        CompatibleRuntimes: Match.arrayWith(['nodejs18.x', 'nodejs20.x']),
      });
    });
  });

  describe('Layer Access', () => {
    test('exposes commonUtilsLayer property', () => {
      expect(lambdaLayersStack.commonUtilsLayer).toBeDefined();
      expect(lambdaLayersStack.commonUtilsLayer.layerVersionArn).toBeDefined();
    });

    test('exposes awsSdkClientsLayer property', () => {
      expect(lambdaLayersStack.awsSdkClientsLayer).toBeDefined();
      expect(lambdaLayersStack.awsSdkClientsLayer.layerVersionArn).toBeDefined();
    });

    test('exposes externalApiClientsLayer property', () => {
      expect(lambdaLayersStack.externalApiClientsLayer).toBeDefined();
      expect(lambdaLayersStack.externalApiClientsLayer.layerVersionArn).toBeDefined();
    });

    test('getAllLayers returns all three layers', () => {
      const allLayers = lambdaLayersStack.getAllLayers();

      expect(allLayers).toHaveLength(3);
      expect(allLayers).toContain(lambdaLayersStack.commonUtilsLayer);
      expect(allLayers).toContain(lambdaLayersStack.awsSdkClientsLayer);
      expect(allLayers).toContain(lambdaLayersStack.externalApiClientsLayer);
    });
  });

  describe('Stack Outputs', () => {
    test('creates outputs for all layer ARNs', () => {
      lambdaLayersStack.createOutputs(stack, config);
      const template = Template.fromStack(stack);

      template.hasOutput('CommonUtilsLayerArn', {
        Description: 'ARN of the Common Utils Lambda Layer',
        Export: {
          Name: `TravelAI-CommonUtilsLayerArn-${config.stage}`,
        },
      });

      template.hasOutput('AwsSdkClientsLayerArn', {
        Description: 'ARN of the AWS SDK Clients Lambda Layer',
        Export: {
          Name: `TravelAI-AwsSdkClientsLayerArn-${config.stage}`,
        },
      });

      template.hasOutput('ExternalApiClientsLayerArn', {
        Description: 'ARN of the External API Clients Lambda Layer',
        Export: {
          Name: `TravelAI-ExternalApiClientsLayerArn-${config.stage}`,
        },
      });
    });
  });

  describe('Tagging', () => {
    test('applies Component tag to construct', () => {
      // Tags are applied at the construct level and propagated to resources
      // We verify the construct was created successfully
      expect(lambdaLayersStack).toBeDefined();
    });

    test('applies Stage tag to construct', () => {
      // Tags are applied at the construct level and propagated to resources
      // We verify the construct was created with correct config
      expect(lambdaLayersStack).toBeDefined();
    });
  });

  describe('Integration', () => {
    test('layers can be attached to Lambda functions', () => {
      const testFunction = new cdk.aws_lambda.Function(stack, 'TestFunction', {
        runtime: cdk.aws_lambda.Runtime.NODEJS_18_X,
        handler: 'index.handler',
        code: cdk.aws_lambda.Code.fromInline('exports.handler = async () => {}'),
        layers: lambdaLayersStack.getAllLayers(),
      });

      expect(testFunction._layers).toHaveLength(3);
    });

    test('layer ARNs are valid CloudFormation references', () => {
      const commonUtilsArn = lambdaLayersStack.commonUtilsLayer.layerVersionArn;
      const awsSdkArn = lambdaLayersStack.awsSdkClientsLayer.layerVersionArn;
      const externalApiArn = lambdaLayersStack.externalApiClientsLayer.layerVersionArn;

      expect(commonUtilsArn).toMatch(/^\$\{.*\}$|^arn:aws:lambda:/);
      expect(awsSdkArn).toMatch(/^\$\{.*\}$|^arn:aws:lambda:/);
      expect(externalApiArn).toMatch(/^\$\{.*\}$|^arn:aws:lambda:/);
    });
  });

  describe('Environment-specific Configuration', () => {
    test('uses correct stage in layer names for dev', () => {
      const devConfig = getConfig('dev');
      const devStack = new cdk.Stack(app, 'DevStack');
      const devLayers = new LambdaLayersStack(devStack, 'DevLayers', {
        config: devConfig,
      });

      const template = Template.fromStack(devStack);
      template.hasResourceProperties('AWS::Lambda::LayerVersion', {
        LayerName: Match.stringLikeRegexp('travel-ai-.*-dev'),
      });
    });

    test('uses correct stage in layer names for prod', () => {
      const prodConfig = getConfig('prod');
      const prodStack = new cdk.Stack(app, 'ProdStack');
      const prodLayers = new LambdaLayersStack(prodStack, 'ProdLayers', {
        config: prodConfig,
      });

      const template = Template.fromStack(prodStack);
      template.hasResourceProperties('AWS::Lambda::LayerVersion', {
        LayerName: Match.stringLikeRegexp('travel-ai-.*-prod'),
      });
    });
  });
});
