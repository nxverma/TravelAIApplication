#!/bin/bash

# verify-cloudfront-cdn.sh
# Comprehensive CloudFront CDN verification script
# Tests CDN functionality, cache behavior, and performance

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Check if domain is provided
if [ -z "$1" ]; then
    echo -e "${RED}Error: Domain name required${NC}"
    echo "Usage: $0 <domain> [environment]"
    echo "Example: $0 dev.travelai.com dev"
    exit 1
fi

DOMAIN=$1
ENVIRONMENT=${2:-"dev"}

echo -e "${BLUE}🔍 Verifying CloudFront CDN for ${DOMAIN} (${ENVIRONMENT} environment)${NC}"
echo ""

# Test counter
PASSED=0
FAILED=0
WARNINGS=0

# Test 1: DNS Resolution
echo -e "${BLUE}1️⃣  Testing DNS resolution...${NC}"
if host "$DOMAIN" > /dev/null 2>&1; then
    IP=$(host "$DOMAIN" | grep "has address" | head -1 | awk '{print $4}')
    echo -e "   ${GREEN}✅ DNS resolves correctly${NC}"
    echo -e "   📍 IP: $IP"
    ((PASSED++))
else
    echo -e "   ${RED}❌ DNS resolution failed${NC}"
    ((FAILED++))
fi
echo ""

# Test 2: HTTPS Access
echo -e "${BLUE}2️⃣  Testing HTTPS access...${NC}"
HTTP_CODE=$(curl -s -o /dev/null -w "%{http_code}" "https://$DOMAIN" --max-time 10)
if [ "$HTTP_CODE" = "200" ] || [ "$HTTP_CODE" = "301" ] || [ "$HTTP_CODE" = "302" ]; then
    echo -e "   ${GREEN}✅ HTTPS accessible (HTTP $HTTP_CODE)${NC}"
    ((PASSED++))
else
    echo -e "   ${RED}❌ HTTPS not accessible (HTTP $HTTP_CODE)${NC}"
    ((FAILED++))
fi
echo ""

# Test 3: CloudFront Headers
echo -e "${BLUE}3️⃣  Testing CloudFront headers...${NC}"
HEADERS=$(curl -s -I "https://$DOMAIN" --max-time 10)

# Check X-Cache header
if echo "$HEADERS" | grep -qi "X-Cache"; then
    CACHE_STATUS=$(echo "$HEADERS" | grep -i "X-Cache" | head -1 | awk '{print $2}')
    echo -e "   ${GREEN}✅ CloudFront cache header present${NC}"
    echo -e "   📦 Cache Status: $CACHE_STATUS"
    ((PASSED++))
else
    echo -e "   ${YELLOW}⚠️  CloudFront cache header not found${NC}"
    echo -e "   ℹ️  This may be normal for first request or HTML files"
    ((WARNINGS++))
fi

# Check X-Amz-Cf-Pop header (edge location)
if echo "$HEADERS" | grep -qi "X-Amz-Cf-Pop"; then
    EDGE_LOCATION=$(echo "$HEADERS" | grep -i "X-Amz-Cf-Pop" | head -1 | awk '{print $2}')
    echo -e "   ${GREEN}✅ CloudFront edge location identified${NC}"
    echo -e "   🌍 Edge Location: $EDGE_LOCATION"
    ((PASSED++))
else
    echo -e "   ${RED}❌ CloudFront edge location header not found${NC}"
    echo -e "   ℹ️  This may indicate CloudFront is not enabled"
    ((FAILED++))
fi

# Check X-Amz-Cf-Id header (request ID)
if echo "$HEADERS" | grep -qi "X-Amz-Cf-Id"; then
    echo -e "   ${GREEN}✅ CloudFront request ID present${NC}"
    ((PASSED++))
else
    echo -e "   ${YELLOW}⚠️  CloudFront request ID not found${NC}"
    ((WARNINGS++))
fi
echo ""

# Test 4: Compression
echo -e "${BLUE}4️⃣  Testing content compression...${NC}"
COMPRESSION=$(curl -s -I -H "Accept-Encoding: gzip,deflate,br" "https://$DOMAIN/assets/index.js" --max-time 10 2>/dev/null | grep -i "Content-Encoding" | awk '{print $2}' || echo "none")
if [ "$COMPRESSION" != "none" ] && [ -n "$COMPRESSION" ]; then
    echo -e "   ${GREEN}✅ Compression enabled${NC}"
    echo -e "   📦 Encoding: $COMPRESSION"
    ((PASSED++))
else
    echo -e "   ${YELLOW}⚠️  Compression not detected${NC}"
    echo -e "   ℹ️  This may be normal for HTML files or if assets don't exist yet"
    ((WARNINGS++))
fi
echo ""

# Test 5: Cache Behavior (Static Assets)
echo -e "${BLUE}5️⃣  Testing cache behavior for static assets...${NC}"
# Try to find a static asset
ASSET_URL="https://$DOMAIN/assets/index.js"
ASSET_HEADERS=$(curl -s -I "$ASSET_URL" --max-time 10 2>/dev/null || echo "")

if [ -n "$ASSET_HEADERS" ]; then
    # Check Cache-Control header
    if echo "$ASSET_HEADERS" | grep -qi "Cache-Control"; then
        CACHE_CONTROL=$(echo "$ASSET_HEADERS" | grep -i "Cache-Control" | head -1 | cut -d: -f2- | xargs)
        echo -e "   ${GREEN}✅ Cache-Control header present${NC}"
        echo -e "   📋 Cache-Control: $CACHE_CONTROL"
        
        # Check if max-age is set for static assets
        if echo "$CACHE_CONTROL" | grep -qi "max-age"; then
            MAX_AGE=$(echo "$CACHE_CONTROL" | grep -oP 'max-age=\K\d+' || echo "0")
            if [ "$MAX_AGE" -gt 86400 ]; then
                echo -e "   ${GREEN}✅ Long cache duration configured (${MAX_AGE}s)${NC}"
                ((PASSED++))
            else
                echo -e "   ${YELLOW}⚠️  Short cache duration (${MAX_AGE}s)${NC}"
                ((WARNINGS++))
            fi
        else
            echo -e "   ${YELLOW}⚠️  max-age not set${NC}"
            ((WARNINGS++))
        fi
    else
        echo -e "   ${YELLOW}⚠️  Cache-Control header not found${NC}"
        ((WARNINGS++))
    fi
else
    echo -e "   ${YELLOW}⚠️  Could not test static asset caching${NC}"
    echo -e "   ℹ️  Deploy application first to test asset caching"
    ((WARNINGS++))
fi
echo ""

# Test 6: HTTP to HTTPS Redirect
echo -e "${BLUE}6️⃣  Testing HTTP to HTTPS redirect...${NC}"
HTTP_REDIRECT=$(curl -s -o /dev/null -w "%{http_code}" "http://$DOMAIN" --max-time 10 -L)
if [ "$HTTP_REDIRECT" = "200" ]; then
    # Check if it redirected
    REDIRECT_URL=$(curl -s -I "http://$DOMAIN" --max-time 10 | grep -i "Location" | awk '{print $2}' | tr -d '\r')
    if echo "$REDIRECT_URL" | grep -q "https://"; then
        echo -e "   ${GREEN}✅ HTTP redirects to HTTPS${NC}"
        echo -e "   🔒 Redirect: $REDIRECT_URL"
        ((PASSED++))
    else
        echo -e "   ${YELLOW}⚠️  HTTP accessible but redirect unclear${NC}"
        ((WARNINGS++))
    fi
else
    echo -e "   ${YELLOW}⚠️  HTTP redirect test inconclusive (HTTP $HTTP_REDIRECT)${NC}"
    ((WARNINGS++))
fi
echo ""

# Test 7: Response Time
echo -e "${BLUE}7️⃣  Testing response time...${NC}"
RESPONSE_TIME=$(curl -s -o /dev/null -w "%{time_total}" "https://$DOMAIN" --max-time 10)
RESPONSE_MS=$(echo "$RESPONSE_TIME * 1000" | bc | cut -d. -f1)

if [ "$RESPONSE_MS" -lt 500 ]; then
    echo -e "   ${GREEN}✅ Excellent response time (${RESPONSE_MS}ms)${NC}"
    ((PASSED++))
elif [ "$RESPONSE_MS" -lt 1000 ]; then
    echo -e "   ${GREEN}✅ Good response time (${RESPONSE_MS}ms)${NC}"
    ((PASSED++))
elif [ "$RESPONSE_MS" -lt 2000 ]; then
    echo -e "   ${YELLOW}⚠️  Acceptable response time (${RESPONSE_MS}ms)${NC}"
    ((WARNINGS++))
else
    echo -e "   ${RED}❌ Slow response time (${RESPONSE_MS}ms)${NC}"
    ((FAILED++))
fi
echo ""

# Test 8: SSL/TLS Configuration
echo -e "${BLUE}8️⃣  Testing SSL/TLS configuration...${NC}"
if command -v openssl > /dev/null 2>&1; then
    TLS_INFO=$(echo | openssl s_client -connect "$DOMAIN:443" -servername "$DOMAIN" 2>/dev/null | grep "Protocol")
    if [ -n "$TLS_INFO" ]; then
        TLS_VERSION=$(echo "$TLS_INFO" | awk '{print $3}')
        echo -e "   ${GREEN}✅ TLS connection successful${NC}"
        echo -e "   🔒 Protocol: $TLS_VERSION"
        
        # Check TLS version
        if echo "$TLS_VERSION" | grep -qE "TLSv1\.[23]"; then
            echo -e "   ${GREEN}✅ Modern TLS version${NC}"
            ((PASSED++))
        else
            echo -e "   ${YELLOW}⚠️  Older TLS version detected${NC}"
            ((WARNINGS++))
        fi
    else
        echo -e "   ${YELLOW}⚠️  Could not determine TLS version${NC}"
        ((WARNINGS++))
    fi
else
    echo -e "   ${YELLOW}⚠️  OpenSSL not available, skipping TLS test${NC}"
    ((WARNINGS++))
fi
echo ""

# Test 9: Security Headers
echo -e "${BLUE}9️⃣  Testing security headers...${NC}"
SECURITY_HEADERS=$(curl -s -I "https://$DOMAIN" --max-time 10)

# Check for important security headers
HEADER_COUNT=0
if echo "$SECURITY_HEADERS" | grep -qi "Strict-Transport-Security"; then
    echo -e "   ${GREEN}✅ HSTS header present${NC}"
    ((HEADER_COUNT++))
fi

if echo "$SECURITY_HEADERS" | grep -qi "X-Frame-Options"; then
    echo -e "   ${GREEN}✅ X-Frame-Options header present${NC}"
    ((HEADER_COUNT++))
fi

if echo "$SECURITY_HEADERS" | grep -qi "X-Content-Type-Options"; then
    echo -e "   ${GREEN}✅ X-Content-Type-Options header present${NC}"
    ((HEADER_COUNT++))
fi

if echo "$SECURITY_HEADERS" | grep -qi "Content-Security-Policy"; then
    echo -e "   ${GREEN}✅ Content-Security-Policy header present${NC}"
    ((HEADER_COUNT++))
fi

if [ "$HEADER_COUNT" -ge 2 ]; then
    echo -e "   ${GREEN}✅ Security headers configured ($HEADER_COUNT/4)${NC}"
    ((PASSED++))
elif [ "$HEADER_COUNT" -ge 1 ]; then
    echo -e "   ${YELLOW}⚠️  Some security headers missing ($HEADER_COUNT/4)${NC}"
    ((WARNINGS++))
else
    echo -e "   ${YELLOW}⚠️  No security headers detected${NC}"
    echo -e "   ℹ️  Consider configuring security headers in Amplify"
    ((WARNINGS++))
fi
echo ""

# Test 10: Cache Hit Rate (requires multiple requests)
echo -e "${BLUE}🔟 Testing cache hit rate...${NC}"
echo -e "   ℹ️  Making multiple requests to test caching..."

CACHE_HITS=0
CACHE_MISSES=0

for i in {1..5}; do
    CACHE_HEADER=$(curl -s -I "https://$DOMAIN/assets/index.js" --max-time 10 2>/dev/null | grep -i "X-Cache" | awk '{print $2}' || echo "")
    if echo "$CACHE_HEADER" | grep -qi "Hit"; then
        ((CACHE_HITS++))
    elif echo "$CACHE_HEADER" | grep -qi "Miss"; then
        ((CACHE_MISSES++))
    fi
    sleep 0.5
done

if [ "$CACHE_HITS" -gt 0 ]; then
    CACHE_HIT_RATE=$((CACHE_HITS * 100 / (CACHE_HITS + CACHE_MISSES)))
    echo -e "   ${GREEN}✅ Cache hits detected${NC}"
    echo -e "   📊 Cache Hit Rate: ${CACHE_HIT_RATE}% (${CACHE_HITS}/${CACHE_HITS + CACHE_MISSES} requests)"
    
    if [ "$CACHE_HIT_RATE" -ge 80 ]; then
        echo -e "   ${GREEN}✅ Excellent cache hit rate${NC}"
        ((PASSED++))
    elif [ "$CACHE_HIT_RATE" -ge 50 ]; then
        echo -e "   ${YELLOW}⚠️  Moderate cache hit rate${NC}"
        ((WARNINGS++))
    else
        echo -e "   ${YELLOW}⚠️  Low cache hit rate${NC}"
        ((WARNINGS++))
    fi
else
    echo -e "   ${YELLOW}⚠️  No cache hits detected${NC}"
    echo -e "   ℹ️  This may be normal for first-time access or HTML files"
    ((WARNINGS++))
fi
echo ""

# Summary
echo -e "${BLUE}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo -e "${BLUE}📊 CloudFront CDN Verification Summary${NC}"
echo -e "${BLUE}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo ""
echo -e "   Domain: ${DOMAIN}"
echo -e "   Environment: ${ENVIRONMENT}"
echo ""
echo -e "   ${GREEN}✅ Passed: ${PASSED}${NC}"
echo -e "   ${YELLOW}⚠️  Warnings: ${WARNINGS}${NC}"
echo -e "   ${RED}❌ Failed: ${FAILED}${NC}"
echo ""

# Overall status
TOTAL_TESTS=$((PASSED + FAILED + WARNINGS))
if [ "$FAILED" -eq 0 ] && [ "$WARNINGS" -eq 0 ]; then
    echo -e "${GREEN}✅ All CloudFront CDN checks passed!${NC}"
    EXIT_CODE=0
elif [ "$FAILED" -eq 0 ]; then
    echo -e "${YELLOW}⚠️  CloudFront CDN is working with some warnings${NC}"
    EXIT_CODE=0
else
    echo -e "${RED}❌ Some CloudFront CDN checks failed${NC}"
    EXIT_CODE=1
fi

echo ""
echo -e "${BLUE}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"

# Recommendations
if [ "$WARNINGS" -gt 0 ] || [ "$FAILED" -gt 0 ]; then
    echo ""
    echo -e "${YELLOW}💡 Recommendations:${NC}"
    
    if [ "$FAILED" -gt 0 ]; then
        echo -e "   • Review failed checks above"
        echo -e "   • Ensure application is deployed to Amplify"
        echo -e "   • Verify custom domain is configured"
        echo -e "   • Check CloudFront distribution status in AWS Console"
    fi
    
    if [ "$WARNINGS" -gt 0 ]; then
        echo -e "   • Consider configuring security headers in Amplify"
        echo -e "   • Optimize assets for better caching"
        echo -e "   • Monitor cache hit rate in CloudWatch"
        echo -e "   • Review CloudFront access logs for insights"
    fi
    
    echo ""
fi

exit $EXIT_CODE
