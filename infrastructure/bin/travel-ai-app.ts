#!/usr/bin/env node
import 'source-map-support/register';
import * as cdk from 'aws-cdk-lib';
import { TravelAIStack } from '../lib/travel-ai-stack';

const app = new cdk.App();

// Get environment configuration
const env = {
  account: process.env.CDK_DEFAULT_ACCOUNT,
  region: process.env.CDK_DEFAULT_REGION || 'us-east-1',
};

// Get stage from context or default to 'dev'
const stage = app.node.tryGetContext('stage') || 'dev';

// Create the main stack
new TravelAIStack(app, `TravelAIStack-${stage}`, {
  env,
  stage,
  stackName: `travel-ai-${stage}`,
  description: `Travel AI Application Infrastructure - ${stage} environment`,
  tags: {
    Project: 'TravelAI',
    Environment: stage,
    ManagedBy: 'CDK',
  },
});

app.synth();
