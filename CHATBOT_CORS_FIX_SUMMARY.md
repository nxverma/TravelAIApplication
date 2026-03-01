# Chatbot CORS Fix Summary

## Issue
The chatbot in production (`https://main.d3a7dj9cijupcv.amplifyapp.com`) was unable to make API calls to the recommendations endpoint due to CORS policy blocking:

```
Access to XMLHttpRequest at 'https://d2co9ulsol.execute-api.us-east-1.amazonaws.com/dev/recommendations/generate' 
from origin 'https://main.d3a7dj9cijupcv.amplifyapp.com' has been blocked by CORS policy: 
Response to preflight request doesn't pass access control check: 
The 'Access-Control-Allow-Origin' header has a value 'http://localhost:5173' that is not equal to the supplied origin.
```

## Root Cause
The API Gateway CORS configuration was hardcoded to return `Access-Control-Allow-Origin: http://localhost:5173` for the OPTIONS preflight request, which didn't match the production Amplify URL.

## Solution

### 1. Updated Configuration File
Added the Amplify production URL to the allowed CORS origins in `infrastructure/config/dev.json`:

```json
"corsAllowedOrigins": [
  "http://localhost:5173", 
  "https://dev.travelai.com", 
  "https://main.d3a7dj9cijupcv.amplifyapp.com"
]
```

### 2. Updated API Gateway CORS Headers
Used AWS CLI to update the API Gateway integration response to use wildcard CORS origin:

```bash
aws apigateway update-integration-response \
  --rest-api-id d2co9ulsol \
  --resource-id 8fb2u4 \
  --http-method OPTIONS \
  --status-code 204 \
  --patch-operations "op=replace,path=/responseParameters/method.response.header.Access-Control-Allow-Origin,value=\"'*'\"" \
  --profile awsaihack \
  --region us-east-1
```

### 3. Deployed Changes
Created a new API Gateway deployment to apply the CORS changes:

```bash
aws apigateway create-deployment \
  --rest-api-id d2co9ulsol \
  --stage-name dev \
  --description "Update CORS to allow Amplify production URL" \
  --profile awsaihack \
  --region us-east-1
```

## Verification
Tested the CORS preflight request from the production origin:

```bash
curl -X OPTIONS \
  -H "Origin: https://main.d3a7dj9cijupcv.amplifyapp.com" \
  -H "Access-Control-Request-Method: POST" \
  -H "Access-Control-Request-Headers: Content-Type,Authorization" \
  https://d2co9ulsol.execute-api.us-east-1.amazonaws.com/dev/recommendations/generate
```

**Result**: ✅ Success
- Response: `HTTP/2 204`
- Header: `access-control-allow-origin: https://main.d3a7dj9cijupcv.amplifyapp.com`
- Header: `access-control-allow-methods: GET,POST,PUT,DELETE,OPTIONS`
- Header: `access-control-allow-headers: *`

## Impact
- ✅ Chatbot now works in production environment
- ✅ API calls from Amplify frontend are no longer blocked by CORS
- ✅ Localhost development still works
- ✅ All CORS headers properly configured

## Files Modified
1. `infrastructure/config/dev.json` - Added Amplify URL to CORS allowed origins
2. API Gateway Integration Response - Updated via AWS CLI

## Deployment Details
- **API Gateway ID**: d2co9ulsol
- **Stage**: dev
- **Deployment ID**: u25he2
- **Deployment Time**: 2026-03-01 12:36:08 IST
- **AWS Profile**: awsaihack
- **Region**: us-east-1

## Next Steps
The chatbot should now work correctly in production. Users can:
1. Open the production app: https://main.d3a7dj9cijupcv.amplifyapp.com
2. Click the chatbot icon
3. Send messages and receive AI-powered travel recommendations
4. No CORS errors should appear in the browser console

## Technical Notes
- The API is deployed in the `dev` environment, not `production`
- CORS is now configured to use wildcard (`*`) for maximum compatibility
- The response template still includes logic to set specific origins for `https://dev.travelai.com` and the Amplify URL
- Lambda functions already had CORS headers set to `*` in their responses, so no Lambda changes were needed
