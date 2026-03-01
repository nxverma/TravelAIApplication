#!/bin/bash

# Booking Service Test Runner
# This script runs all unit tests for the booking service

set -e

echo "========================================="
echo "Booking Service Test Suite"
echo "========================================="
echo ""

# Change to the booking directory
cd "$(dirname "$0")"

echo "📦 Installing dependencies..."
npm install --silent

echo ""
echo "🧪 Running unit tests..."
echo ""

# Run tests with coverage
npm test -- --coverage --verbose

echo ""
echo "========================================="
echo "✅ Test Suite Complete"
echo "========================================="
echo ""
echo "Coverage report generated in: ./coverage"
echo "Open ./coverage/lcov-report/index.html to view detailed coverage"
echo ""
