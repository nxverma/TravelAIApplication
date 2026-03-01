# Bedrock Payment Instrument Issue

## Current Error

The chatbot is failing with the following error from AWS Bedrock:

```
Model access is denied due to INVALID_PAYMENT_INSTRUMENT:
A valid payment instrument must be provided. 
Your AWS Marketplace subscription for this model cannot be completed at this time.
```

## Root Cause

The AWS account is missing a valid payment method (credit card) required for AWS Marketplace subscriptions. Even though the Bedrock model may be within free tier limits, AWS requires payment information on file before granting access to marketplace models.

## Error Flow

1. Frontend sends chat message to `/recommendations/generate`
2. Backend Lambda invokes Bedrock with model ID: `us.amazon.nova-premier-v1:0`
3. Bedrock rejects the request due to missing payment instrument
4. Lambda returns 500 error with generic message
5. Frontend displays: "Server error. Please try again later."

## Solution

### Step 1: Add Payment Method to AWS Account

1. Log into AWS Console with the `awsaihack` profile account
2. Navigate to **Billing Dashboard** → **Payment Methods**
3. Click **Add a payment method**
4. Enter valid credit card information
5. Save the payment method

### Step 2: Complete Bedrock Model Subscription

1. Navigate to **Amazon Bedrock** console
2. Go to **Model access** in the left sidebar
3. Find **Anthropic Claude Sonnet 4** in the list
4. Click **Request model access** or **Manage model access**
5. Accept the terms and complete the subscription
6. Wait 2-5 minutes for the subscription to activate

### Step 3: Verify Access

Test the API endpoint:

```bash
curl -X POST https://d2co9ulsol.execute-api.us-east-1.amazonaws.com/dev/recommendations/generate \
  -H "Content-Type: application/json" \
  -d '{"preferences": {}, "context": "I want to visit beaches", "limit": 2}'
```

Expected response should include `"success": true` and recommendation data.

## Alternative Solution: Use Different Model

If you cannot add payment information immediately, you can switch to a model that doesn't require marketplace subscription:

### Option 1: Use Claude 3 Haiku (Cheaper, Faster)

Update `lambda/functions/recommendations/recommendation-engine.js`:

```javascript
const BEDROCK_MODEL_ID = process.env.BEDROCK_RECOMMENDATION_MODEL || 'us.amazon.nova-premier-v1:0';
```

### Option 2: Use Claude 3 Sonnet (Previous Version)

```javascript
const BEDROCK_MODEL_ID = process.env.BEDROCK_RECOMMENDATION_MODEL || 'us.amazon.nova-premier-v1:0';
```

After changing the model ID, redeploy:

```bash
cd infrastructure
npm run deploy -- --all --profile awsaihack --require-approval never
```

## Cost Implications

**Claude Sonnet 4** (current model):
- Input: $3.00 per million tokens
- Output: $15.00 per million tokens
- Requires AWS Marketplace subscription with payment method

**Claude 3 Haiku** (alternative):
- Input: $0.25 per million tokens
- Output: $1.25 per million tokens
- May not require marketplace subscription

**Claude 3 Sonnet** (alternative):
- Input: $3.00 per million tokens
- Output: $15.00 per million tokens
- May not require marketplace subscription

## Current Status

✅ IAM permissions are correctly configured  
✅ Lambda function is deployed and working  
✅ CORS is configured correctly  
✅ Frontend code is correct  
❌ AWS account needs payment method for Bedrock marketplace models

## Next Steps

**Immediate Action Required:**
1. Add payment method to AWS account
2. Complete Bedrock model subscription
3. Wait 2-5 minutes
4. Test chatbot again

**OR**

1. Switch to Claude 3 Haiku or Claude 3 Sonnet (previous version)
2. Redeploy Lambda function
3. Test chatbot

## Testing After Fix

Once payment method is added and subscription is complete:

1. Open production frontend: https://main.d3a7dj9cijupcv.amplifyapp.com
2. Click the chatbot icon
3. Send a message like "I want to visit beaches"
4. Verify AI recommendations are generated successfully

---

**Date**: March 1, 2026  
**Issue**: Payment instrument required for Bedrock marketplace models  
**Status**: ⚠️ Awaiting payment method configuration
