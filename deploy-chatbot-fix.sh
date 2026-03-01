#!/bin/bash

# Chatbot Timestamp Fix Deployment Script
# This script commits and pushes the chatbot timestamp fix to production

set -e

echo "🚀 Deploying Chatbot Timestamp Fix to Production"
echo "================================================"

# Check if we're in the right directory
if [ ! -d "frontend" ]; then
    echo "❌ Error: Must run from project root directory"
    exit 1
fi

# Add the changed files
echo "📝 Adding changed files..."
git add frontend/src/store/chatStore.ts
git add frontend/src/hooks/useLoading.ts
git add CHATBOT_TIMESTAMP_FIX.md

# Commit the changes
echo "💾 Committing changes..."
git commit -m "fix: chatbot timestamp serialization issue

- Fixed timestamp.toISOString error in chat store
- Added custom storage handlers for Date object serialization
- Incremented storage version to trigger migration
- Fixed duplicate useLoadingOverlay function in useLoading hook

This fix ensures that timestamp fields are properly converted from
strings to Date objects when loading from localStorage, preventing
the 'timestamp.toISOString is not a function' error."

# Push to main branch
echo "📤 Pushing to main branch..."
git push origin main

echo ""
echo "✅ Changes pushed successfully!"
echo ""
echo "🔄 AWS Amplify will automatically detect the changes and start a new build."
echo "📊 Monitor the deployment at: https://console.aws.amazon.com/amplify/home?region=us-east-1#/d3a7dj9cijupcv"
echo ""
echo "⏱️  Build typically takes 3-5 minutes"
echo "🌐 Production URL: https://main.d3a7dj9cijupcv.amplifyapp.com"
echo ""
