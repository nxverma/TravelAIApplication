#!/bin/bash

# Script to install dependencies for all Lambda layers
# Run this script before deploying the infrastructure

set -e

echo "Installing Lambda layer dependencies..."

# Common Utils Layer
echo "Installing Common Utils layer dependencies..."
cd common-utils/nodejs
npm install --production
cd ../..

# AWS SDK Clients Layer
echo "Installing AWS SDK Clients layer dependencies..."
cd aws-sdk-clients/nodejs
npm install --production
cd ../..

# External API Clients Layer
echo "Installing External API Clients layer dependencies..."
cd external-api-clients/nodejs
npm install --production
cd ../..

echo "All layer dependencies installed successfully!"
