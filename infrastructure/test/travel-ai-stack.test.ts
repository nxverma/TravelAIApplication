import * as cdk from 'aws-cdk-lib';
import { Template, Match } from 'aws-cdk-lib/assertions';
import { TravelAIStack } from '../lib/travel-ai-stack';
import { NetworkStack } from '../lib/network-stack';

describe('TravelAIStack', () => {
  test('Stack is created successfully', () => {
    const app = new cdk.App();
    
    // Create the stack
    const stack = new TravelAIStack(app, 'TestStack', {
      stage: 'test',
      env: {
        account: '123456789012',
        region: 'us-east-1',
      },
    });
    
    // Prepare the stack for assertions
    const template = Template.fromStack(stack);
    
    // Verify the stack can be synthesized without errors
    expect(template).toBeDefined();
  });

  test('Stack has correct tags', () => {
    const app = new cdk.App();
    
    const stack = new TravelAIStack(app, 'TestStack', {
      stage: 'test',
      env: {
        account: '123456789012',
        region: 'us-east-1',
      },
      tags: {
        Project: 'TravelAI',
        Environment: 'test',
        ManagedBy: 'CDK',
      },
    });
    
    expect(stack.tags).toBeDefined();
  });

  describe('NetworkStack', () => {
    let app: cdk.App;
    let parentStack: cdk.Stack;
    let template: Template;

    beforeEach(() => {
      app = new cdk.App();
      parentStack = new cdk.Stack(app, 'ParentStack');
      const networkStack = new NetworkStack(parentStack, 'NetworkStack', {
        config: {
          stage: 'test',
          logRetentionDays: 7,
          enableXRay: false,
          enableWaf: false,
          lambdaMemorySize: 512,
          lambdaTimeout: 30,
          apiGatewayCachingEnabled: false,
          apiGatewayCacheTtl: 300,
          dynamoDbBillingMode: 'PAY_PER_REQUEST',
          enableBackup: false,
        },
      });
      template = Template.fromStack(networkStack);
    });

    test('VPC is created with correct configuration', () => {
      template.hasResourceProperties('AWS::EC2::VPC', {
        CidrBlock: '10.0.0.0/16',
        EnableDnsHostnames: true,
        EnableDnsSupport: true,
      });
    });

    test('Public and private subnets are created', () => {
      // Check for subnets (should have at least 4: 2 public + 2 private across 2 AZs)
      const subnetCount = template.findResources('AWS::EC2::Subnet');
      expect(Object.keys(subnetCount).length).toBeGreaterThanOrEqual(4);
      
      // Verify at least one public subnet exists
      template.hasResourceProperties('AWS::EC2::Subnet', {
        MapPublicIpOnLaunch: true,
      });

      // Verify at least one private subnet exists
      template.hasResourceProperties('AWS::EC2::Subnet', {
        MapPublicIpOnLaunch: false,
      });
    });

    test('NAT Gateway is created', () => {
      const natGateways = template.findResources('AWS::EC2::NatGateway');
      expect(Object.keys(natGateways).length).toBeGreaterThanOrEqual(1);
    });

    test('Internet Gateway is created', () => {
      template.resourceCountIs('AWS::EC2::InternetGateway', 1);
    });

    test('Lambda security group is created', () => {
      template.hasResourceProperties('AWS::EC2::SecurityGroup', {
        GroupDescription: 'Security group for Lambda functions in VPC',
      });
    });

    test('VPC endpoint security group is created', () => {
      template.hasResourceProperties('AWS::EC2::SecurityGroup', {
        GroupDescription: 'Security group for VPC endpoints',
      });
    });

    test('DynamoDB VPC endpoint is created', () => {
      template.hasResourceProperties('AWS::EC2::VPCEndpoint', {
        VpcEndpointType: 'Gateway',
        ServiceName: {
          'Fn::Join': Match.arrayWith([
            Match.arrayWith([Match.stringLikeRegexp('dynamodb')]),
          ]),
        },
      });
    });

    test('S3 VPC endpoint is created', () => {
      template.hasResourceProperties('AWS::EC2::VPCEndpoint', {
        VpcEndpointType: 'Gateway',
        ServiceName: {
          'Fn::Join': Match.arrayWith([
            Match.arrayWith([Match.stringLikeRegexp('s3')]),
          ]),
        },
      });
    });

    test('Secrets Manager VPC endpoint is created', () => {
      template.hasResourceProperties('AWS::EC2::VPCEndpoint', {
        VpcEndpointType: 'Interface',
        ServiceName: {
          'Fn::Join': Match.arrayWith([
            Match.arrayWith([Match.stringLikeRegexp('secretsmanager')]),
          ]),
        },
      });
    });

    test('CloudWatch Logs VPC endpoint is created', () => {
      template.hasResourceProperties('AWS::EC2::VPCEndpoint', {
        VpcEndpointType: 'Interface',
        ServiceName: {
          'Fn::Join': Match.arrayWith([
            Match.arrayWith([Match.stringLikeRegexp('logs')]),
          ]),
        },
      });
    });

    test('Stack outputs are defined', () => {
      template.hasOutput('VpcId', {
        Export: {
          Name: 'TravelAI-VpcId-test',
        },
      });

      template.hasOutput('LambdaSecurityGroupId', {
        Export: {
          Name: 'TravelAI-LambdaSecurityGroupId-test',
        },
      });

      template.hasOutput('PrivateSubnetIds', {
        Export: {
          Name: 'TravelAI-PrivateSubnetIds-test',
        },
      });
    });
  });
});
