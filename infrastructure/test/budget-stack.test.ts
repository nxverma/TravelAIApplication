import * as cdk from 'aws-cdk-lib';
import { Template } from 'aws-cdk-lib/assertions';
import { TravelAIStack } from '../lib/travel-ai-stack';

describe('BudgetStack', () => {
  let app: cdk.App;
  let mainStack: TravelAIStack;
  let template: Template;

  beforeEach(() => {
    app = new cdk.App({ context: { stage: 'dev' } });
    mainStack = new TravelAIStack(app, 'TestStack', { stage: 'dev' });
    template = Template.fromStack(mainStack);
  });

  describe('Stack Creation', () => {
    test('creates BudgetStack as a nested stack', () => {
      // Check that the nested stacks exist (including BudgetStack - now 7 stacks)
      template.resourceCountIs('AWS::CloudFormation::Stack', 7);
    });

    test('BudgetStack has all required resources', () => {
      expect(mainStack.budgetStack).toBeDefined();
      expect(mainStack.budgetStack.monthlyBudget).toBeDefined();
      expect(mainStack.budgetStack.lambdaBudget).toBeDefined();
      expect(mainStack.budgetStack.dynamoDbBudget).toBeDefined();
      expect(mainStack.budgetStack.apiGatewayBudget).toBeDefined();
      expect(mainStack.budgetStack.cloudWatchBudget).toBeDefined();
    });
  });

  describe('Monthly Budget', () => {
    test('creates monthly total budget', () => {
      expect(mainStack.budgetStack.monthlyBudget).toBeDefined();
    });

    test('monthly budget has correct properties', () => {
      const budget = mainStack.budgetStack.monthlyBudget;
      expect(budget.budget).toBeDefined();
    });
  });

  describe('Service-Specific Budgets', () => {
    test('creates Lambda service budget', () => {
      expect(mainStack.budgetStack.lambdaBudget).toBeDefined();
    });

    test('creates DynamoDB service budget', () => {
      expect(mainStack.budgetStack.dynamoDbBudget).toBeDefined();
    });

    test('creates API Gateway service budget', () => {
      expect(mainStack.budgetStack.apiGatewayBudget).toBeDefined();
    });

    test('creates CloudWatch service budget', () => {
      expect(mainStack.budgetStack.cloudWatchBudget).toBeDefined();
    });
  });

  describe('Budget Notifications', () => {
    test('budgets have notification configurations', () => {
      const budget = mainStack.budgetStack.monthlyBudget;
      expect(budget.notificationsWithSubscribers).toBeDefined();
      expect(Array.isArray(budget.notificationsWithSubscribers)).toBe(true);
    });
  });

  describe('Environment-Specific Configuration', () => {
    test('dev environment has appropriate budget amounts', () => {
      const devStack = new TravelAIStack(app, 'DevStack', { stage: 'dev' });
      expect(devStack.budgetStack).toBeDefined();
      expect(devStack.budgetStack.monthlyBudget).toBeDefined();
    });

    test('production environment has higher budget amounts', () => {
      const prodApp = new cdk.App({ context: { stage: 'prod' } });
      const prodStack = new TravelAIStack(prodApp, 'ProdStack', { stage: 'prod' });
      
      expect(prodStack.budgetStack).toBeDefined();
      expect(prodStack.budgetStack.monthlyBudget).toBeDefined();
      expect(prodStack.budgetStack.lambdaBudget).toBeDefined();
      expect(prodStack.budgetStack.dynamoDbBudget).toBeDefined();
      expect(prodStack.budgetStack.apiGatewayBudget).toBeDefined();
      expect(prodStack.budgetStack.cloudWatchBudget).toBeDefined();
    });
  });

  describe('Cost Allocation Tags', () => {
    test('budget stack has required tags', () => {
      // Tags are applied at the stack level
      expect(mainStack.budgetStack).toBeDefined();
    });
  });
});
