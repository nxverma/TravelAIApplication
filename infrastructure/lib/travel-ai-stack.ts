import * as cdk from 'aws-cdk-lib';
import { Construct } from 'constructs';
import { NetworkStack } from './network-stack';
import { AuthStack } from './auth-stack';
import { DataStack } from './data-stack';
import { MonitoringStack } from './monitoring-stack';
import { SecretsStack } from './secrets-stack';
import { ApiStack } from './api-stack';
import { LambdaRolesStack } from './lambda-roles-stack';
import { LambdaLayersStack } from './lambda-layers-stack';
import { AIStack } from './ai-stack';
import { NotificationStack } from './notification-stack';
import { BudgetStack } from './budget-stack';
import { AmplifyStack } from './amplify-stack';
import { LambdaFunctionsStack } from './lambda-functions-stack';
import { getConfig } from './config';

export interface TravelAIStackProps extends cdk.StackProps {
  stage?: string;
}

export class TravelAIStack extends cdk.Stack {
  public readonly networkStack: NetworkStack;
  public readonly authStack: AuthStack;
  public readonly dataStack: DataStack;
  public readonly secretsStack: SecretsStack;
  public readonly monitoringStack: MonitoringStack;
  public readonly apiStack: ApiStack;
  public readonly lambdaRolesStack: LambdaRolesStack;
  public readonly lambdaLayersStack: LambdaLayersStack;
  public readonly aiStack: AIStack;
  public readonly notificationStack: NotificationStack;
  public readonly budgetStack: BudgetStack;
  public readonly amplifyStack: AmplifyStack;
  public readonly lambdaFunctionsStack: LambdaFunctionsStack;

  constructor(scope: Construct, id: string, props?: TravelAIStackProps) {
    super(scope, id, props);

    // Get environment configuration
    const stage = props?.stage || 'dev';
    const config = getConfig(stage);

    // Create Network Stack (VPC, Subnets, Security Groups)
    this.networkStack = new NetworkStack(this, 'NetworkStack', {
      config,
    });

    // Create Auth Stack (Cognito User Pool, Identity Pool)
    this.authStack = new AuthStack(this, 'AuthStack', {
      config,
    });

    // Create Data Stack (DynamoDB Tables)
    this.dataStack = new DataStack(this, 'DataStack', {
      config,
    });

    // Create Secrets Stack (Secrets Manager for API Keys)
    this.secretsStack = new SecretsStack(this, 'SecretsStack', {
      config,
    });

    // Create Monitoring Stack (CloudWatch Log Groups and Alarms)
    this.monitoringStack = new MonitoringStack(this, 'MonitoringStack', {
      config,
      usersTable: this.dataStack.usersTable,
      bookingsTable: this.dataStack.bookingsTable,
      travelDataTable: this.dataStack.travelDataTable,
    });

    // Create API Stack (API Gateway REST API)
    this.apiStack = new ApiStack(this, 'ApiStack', {
      config,
      userPool: this.authStack.userPool,
    });

    // Create API outputs
    this.apiStack.createOutputs(this, config);

    // Create AI Stack (Kendra for search, Bedrock for AI)
    this.aiStack = new AIStack(this, 'AIStack', {
      config,
    });

    // Create S3 data source for Kendra index
    this.aiStack.createS3DataSource('TravelDataSource', config);

    // Create Lambda Roles Stack (IAM roles for Lambda functions)
    this.lambdaRolesStack = new LambdaRolesStack(this, 'LambdaRoles', {
      config,
      usersTable: this.dataStack.usersTable,
      bookingsTable: this.dataStack.bookingsTable,
      travelDataTable: this.dataStack.travelDataTable,
      staticAssetsBucket: this.dataStack.staticAssetsBucket,
      railApiSecret: this.secretsStack.railApiSecret,
      busApiSecret: this.secretsStack.busApiSecret,
      hotelApiSecret: this.secretsStack.hotelApiSecret,
      stripeApiSecret: this.secretsStack.stripeApiSecret,
      paypalApiSecret: this.secretsStack.paypalApiSecret,
      kendraIndexArn: this.aiStack.kendraIndex.attrArn,
      bedrockModelArns: this.aiStack.getBedrockModelArns(this.region, this.account),
    });

    // Create Lambda Layers Stack (Shared dependencies for Lambda functions)
    this.lambdaLayersStack = new LambdaLayersStack(this, 'LambdaLayers', {
      config,
    });

    // Create Lambda Layers outputs
    this.lambdaLayersStack.createOutputs(this, config);

    // Create AI Stack outputs
    this.aiStack.createOutputs(this, config);

    // Create Notification Stack (SNS topics for notifications)
    this.notificationStack = new NotificationStack(this, 'NotificationStack', {
      config,
      alarmTopic: this.monitoringStack.alarmTopic,
    });

    // Create Budget Stack (AWS Budgets for cost control)
    this.budgetStack = new BudgetStack(this, 'BudgetStack', {
      config,
      criticalAlertTopic: this.monitoringStack.criticalAlertTopic,
      warningAlertTopic: this.monitoringStack.warningAlertTopic,
      infoAlertTopic: this.monitoringStack.infoAlertTopic,
    });

    // Create Amplify Stack (AWS Amplify Hosting for frontend)
    this.amplifyStack = new AmplifyStack(this, 'AmplifyStack', {
      config,
    });

    // Create Lambda Functions Stack (Deploy all Lambda functions and API integrations)
    this.lambdaFunctionsStack = new LambdaFunctionsStack(this, 'LambdaFunctionsStack', {
      config,
      api: this.apiStack.api,
      authorizer: this.apiStack.authorizer,
      usersTable: this.dataStack.usersTable,
      bookingsTable: this.dataStack.bookingsTable,
      travelDataTable: this.dataStack.travelDataTable,
      notificationPreferencesTable: this.dataStack.notificationPreferencesTable,
      commonUtilsLayer: this.lambdaLayersStack.commonUtilsLayer,
      awsSdkClientsLayer: this.lambdaLayersStack.awsSdkClientsLayer,
      externalApiClientsLayer: this.lambdaLayersStack.externalApiClientsLayer,
      lambdaRoles: {
        authHandlerRole: this.lambdaRolesStack.authHandlerRole,
        searchOrchestratorRole: this.lambdaRolesStack.searchOrchestratorRole,
        recommendationEngineRole: this.lambdaRolesStack.recommendationEngineRole,
        bookingProcessorRole: this.lambdaRolesStack.bookingProcessorRole,
        notificationManagerRole: this.lambdaRolesStack.notificationManagerRole,
      },
      kendraIndexId: this.aiStack.kendraIndex.attrId,
      userPoolId: this.authStack.userPool.userPoolId,
      userPoolClientId: this.authStack.userPoolClient.userPoolClientId,
    });
  }
}
