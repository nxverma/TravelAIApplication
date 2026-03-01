/**
 * AWS SDK v3 clients for Travel AI Lambda functions
 * Pre-configured clients with best practices
 */

const { DynamoDBClient } = require('@aws-sdk/client-dynamodb');
const { DynamoDBDocumentClient, GetCommand, PutCommand, UpdateCommand, DeleteCommand, QueryCommand, ScanCommand } = require('@aws-sdk/lib-dynamodb');
const { SecretsManagerClient, GetSecretValueCommand } = require('@aws-sdk/client-secrets-manager');
const { SNSClient, PublishCommand } = require('@aws-sdk/client-sns');
const { SESClient, SendEmailCommand, SendTemplatedEmailCommand } = require('@aws-sdk/client-ses');
const { BedrockRuntimeClient, InvokeModelCommand } = require('@aws-sdk/client-bedrock-runtime');
const { KendraClient, QueryCommand: KendraQueryCommand } = require('@aws-sdk/client-kendra');

// Configure AWS SDK clients with X-Ray tracing
const AWS_REGION = process.env.AWS_REGION || 'us-east-1';

// DynamoDB Document Client
const dynamoClient = new DynamoDBClient({ region: AWS_REGION });
const docClient = DynamoDBDocumentClient.from(dynamoClient, {
  marshallOptions: {
    removeUndefinedValues: true,
    convertClassInstanceToMap: true,
  },
});

// Secrets Manager Client
const secretsClient = new SecretsManagerClient({ region: AWS_REGION });

// SNS Client
const snsClient = new SNSClient({ region: AWS_REGION });

// SES Client
const sesClient = new SESClient({ region: AWS_REGION });

// Bedrock Runtime Client
const bedrockClient = new BedrockRuntimeClient({ region: AWS_REGION });

// Kendra Client
const kendraClient = new KendraClient({ region: AWS_REGION });

/**
 * Helper function to get secret from Secrets Manager
 */
async function getSecret(secretName) {
  try {
    const command = new GetSecretValueCommand({ SecretId: secretName });
    const response = await secretsClient.send(command);
    return response.SecretString ? JSON.parse(response.SecretString) : null;
  } catch (error) {
    console.error(`Error retrieving secret ${secretName}:`, error);
    throw error;
  }
}

/**
 * Helper function to publish SNS message
 */
async function publishSNS(topicArn, message, subject = '') {
  try {
    const command = new PublishCommand({
      TopicArn: topicArn,
      Message: typeof message === 'string' ? message : JSON.stringify(message),
      Subject: subject,
    });
    return await snsClient.send(command);
  } catch (error) {
    console.error('Error publishing to SNS:', error);
    throw error;
  }
}

/**
 * Helper function to send email via SES
 */
async function sendEmail(params) {
  try {
    const command = new SendEmailCommand(params);
    return await sesClient.send(command);
  } catch (error) {
    console.error('Error sending email:', error);
    throw error;
  }
}

/**
 * Helper function to invoke Bedrock model
 */
async function invokeBedrockModel(modelId, prompt, parameters = {}) {
  try {
    const payload = {
      prompt,
      max_tokens_to_sample: parameters.maxTokens || 2000,
      temperature: parameters.temperature || 0.7,
      top_p: parameters.topP || 0.9,
    };

    const command = new InvokeModelCommand({
      modelId,
      contentType: 'application/json',
      accept: 'application/json',
      body: JSON.stringify(payload),
    });

    const response = await bedrockClient.send(command);
    const responseBody = JSON.parse(new TextDecoder().decode(response.body));
    return responseBody;
  } catch (error) {
    console.error('Error invoking Bedrock model:', error);
    throw error;
  }
}

/**
 * Helper function to query Kendra index
 */
async function queryKendra(indexId, queryText, pageSize = 10) {
  try {
    const command = new KendraQueryCommand({
      IndexId: indexId,
      QueryText: queryText,
      PageSize: pageSize,
    });
    return await kendraClient.send(command);
  } catch (error) {
    console.error('Error querying Kendra:', error);
    throw error;
  }
}

module.exports = {
  // Clients
  docClient,
  secretsClient,
  snsClient,
  sesClient,
  bedrockClient,
  kendraClient,
  
  // Commands
  GetCommand,
  PutCommand,
  UpdateCommand,
  DeleteCommand,
  QueryCommand,
  ScanCommand,
  
  // Helper functions
  getSecret,
  publishSNS,
  sendEmail,
  invokeBedrockModel,
  queryKendra,
};
