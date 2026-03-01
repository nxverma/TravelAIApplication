import * as cdk from 'aws-cdk-lib';
import * as ec2 from 'aws-cdk-lib/aws-ec2';
import { Construct } from 'constructs';
import { EnvironmentConfig } from './config';

export interface NetworkStackProps extends cdk.StackProps {
  config: EnvironmentConfig;
}

/**
 * Network Stack - VPC, Subnets, Security Groups
 * 
 * Creates the foundational networking infrastructure for the Travel AI application:
 * - VPC with public and private subnets across multiple AZs
 * - NAT Gateways for private subnet internet access
 * - Security groups for Lambda functions and VPC endpoints
 * - VPC endpoints for AWS services (DynamoDB, S3, Secrets Manager)
 */
export class NetworkStack extends cdk.NestedStack {
  public readonly vpc: ec2.Vpc;
  public readonly lambdaSecurityGroup: ec2.SecurityGroup;
  public readonly vpcEndpointSecurityGroup: ec2.SecurityGroup;

  constructor(scope: Construct, id: string, props: NetworkStackProps) {
    super(scope, id, props);

    const { config } = props;

    // Create VPC with public and private subnets
    this.vpc = new ec2.Vpc(this, 'TravelAIVpc', {
      vpcName: `travel-ai-vpc-${config.stage}`,
      ipAddresses: ec2.IpAddresses.cidr('10.0.0.0/16'),
      maxAzs: 2, // Use 2 availability zones for high availability
      natGateways: config.stage === 'prod' ? 2 : 1, // 2 NAT gateways in prod, 1 in dev/staging
      subnetConfiguration: [
        {
          name: 'Public',
          subnetType: ec2.SubnetType.PUBLIC,
          cidrMask: 24,
        },
        {
          name: 'Private',
          subnetType: ec2.SubnetType.PRIVATE_WITH_EGRESS,
          cidrMask: 24,
        },
      ],
      enableDnsHostnames: true,
      enableDnsSupport: true,
    });

    // Security group for Lambda functions
    this.lambdaSecurityGroup = new ec2.SecurityGroup(this, 'LambdaSecurityGroup', {
      vpc: this.vpc,
      securityGroupName: `travel-ai-lambda-sg-${config.stage}`,
      description: 'Security group for Lambda functions in VPC',
      allowAllOutbound: true,
    });

    // Security group for VPC endpoints
    this.vpcEndpointSecurityGroup = new ec2.SecurityGroup(this, 'VpcEndpointSecurityGroup', {
      vpc: this.vpc,
      securityGroupName: `travel-ai-vpc-endpoint-sg-${config.stage}`,
      description: 'Security group for VPC endpoints',
      allowAllOutbound: false,
    });

    // Allow Lambda security group to access VPC endpoints
    this.vpcEndpointSecurityGroup.addIngressRule(
      this.lambdaSecurityGroup,
      ec2.Port.tcp(443),
      'Allow HTTPS from Lambda functions'
    );

    // Create VPC endpoints for AWS services to reduce data transfer costs
    // and improve security by keeping traffic within AWS network

    // DynamoDB Gateway Endpoint (no additional cost)
    this.vpc.addGatewayEndpoint('DynamoDbEndpoint', {
      service: ec2.GatewayVpcEndpointAwsService.DYNAMODB,
    });

    // S3 Gateway Endpoint (no additional cost)
    this.vpc.addGatewayEndpoint('S3Endpoint', {
      service: ec2.GatewayVpcEndpointAwsService.S3,
    });

    // Secrets Manager Interface Endpoint
    this.vpc.addInterfaceEndpoint('SecretsManagerEndpoint', {
      service: ec2.InterfaceVpcEndpointAwsService.SECRETS_MANAGER,
      securityGroups: [this.vpcEndpointSecurityGroup],
      privateDnsEnabled: true,
    });

    // CloudWatch Logs Interface Endpoint
    this.vpc.addInterfaceEndpoint('CloudWatchLogsEndpoint', {
      service: ec2.InterfaceVpcEndpointAwsService.CLOUDWATCH_LOGS,
      securityGroups: [this.vpcEndpointSecurityGroup],
      privateDnsEnabled: true,
    });

    // Add tags to all resources
    cdk.Tags.of(this).add('Component', 'Network');
    cdk.Tags.of(this).add('Stage', config.stage);

    // Outputs
    new cdk.CfnOutput(this, 'VpcId', {
      value: this.vpc.vpcId,
      description: 'VPC ID',
      exportName: `TravelAI-VpcId-${config.stage}`,
    });

    new cdk.CfnOutput(this, 'VpcCidr', {
      value: this.vpc.vpcCidrBlock,
      description: 'VPC CIDR Block',
    });

    new cdk.CfnOutput(this, 'LambdaSecurityGroupId', {
      value: this.lambdaSecurityGroup.securityGroupId,
      description: 'Lambda Security Group ID',
      exportName: `TravelAI-LambdaSecurityGroupId-${config.stage}`,
    });

    new cdk.CfnOutput(this, 'PrivateSubnetIds', {
      value: this.vpc.privateSubnets.map(subnet => subnet.subnetId).join(','),
      description: 'Private Subnet IDs',
      exportName: `TravelAI-PrivateSubnetIds-${config.stage}`,
    });
  }
}
