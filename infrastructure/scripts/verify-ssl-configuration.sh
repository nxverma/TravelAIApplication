#!/bin/bash
# Comprehensive SSL configuration verification script
# Usage: ./verify-ssl-configuration.sh <domain> [environment]

set -e

DOMAIN=$1
ENVIRONMENT=${2:-dev}

if [ -z "$DOMAIN" ]; then
  echo "Usage: $0 <domain> [environment]"
  echo "Example: $0 dev.travelai.com dev"
  exit 1
fi

echo "🔍 Verifying SSL configuration for $DOMAIN ($ENVIRONMENT environment)"
echo ""

FAILED=0

# Test 1: DNS Resolution
echo "1️⃣  Testing DNS resolution..."
if dig +short $DOMAIN | grep -q "."; then
  echo "   ✅ DNS resolves correctly"
else
  echo "   ❌ DNS resolution failed"
  FAILED=1
fi

# Test 2: HTTPS Access
echo ""
echo "2️⃣  Testing HTTPS access..."
HTTP_CODE=$(curl -s -o /dev/null -w "%{http_code}" https://$DOMAIN 2>/dev/null || echo "000")
if [ "$HTTP_CODE" = "200" ] || [ "$HTTP_CODE" = "301" ] || [ "$HTTP_CODE" = "302" ]; then
  echo "   ✅ HTTPS accessible (HTTP $HTTP_CODE)"
else
  echo "   ❌ HTTPS access failed (HTTP $HTTP_CODE)"
  FAILED=1
fi

# Test 3: HTTP to HTTPS Redirect
echo ""
echo "3️⃣  Testing HTTP to HTTPS redirect..."
REDIRECT=$(curl -s -o /dev/null -w "%{redirect_url}" http://$DOMAIN 2>/dev/null || echo "")
if echo "$REDIRECT" | grep -q "https://"; then
  echo "   ✅ HTTP redirects to HTTPS"
else
  echo "   ⚠️  HTTP redirect not configured"
fi

# Test 4: Certificate Validity
echo ""
echo "4️⃣  Testing certificate validity..."
CERT_OUTPUT=$(openssl s_client -connect $DOMAIN:443 -servername $DOMAIN < /dev/null 2>/dev/null || echo "")
if [ -z "$CERT_OUTPUT" ]; then
  echo "   ❌ Failed to retrieve certificate"
  FAILED=1
else
  ISSUER=$(echo "$CERT_OUTPUT" | openssl x509 -noout -issuer 2>/dev/null | sed 's/issuer=//')
  if echo "$ISSUER" | grep -q "Amazon"; then
    echo "   ✅ Certificate issued by Amazon Trust Services"
    EXPIRY=$(echo "$CERT_OUTPUT" | openssl x509 -noout -enddate 2>/dev/null | cut -d= -f2)
    echo "   📅 Expires: $EXPIRY"
  else
    echo "   ❌ Certificate not from Amazon Trust Services"
    FAILED=1
  fi
fi

# Test 5: TLS Version
echo ""
echo "5️⃣  Testing TLS version..."
if openssl s_client -connect $DOMAIN:443 -servername $DOMAIN -tls1_2 < /dev/null 2>/dev/null | grep -q "Protocol.*TLSv1"; then
  TLS_VERSION=$(openssl s_client -connect $DOMAIN:443 -servername $DOMAIN < /dev/null 2>/dev/null | grep "Protocol" | head -1 | awk '{print $3}')
  echo "   ✅ TLS supported: $TLS_VERSION"
else
  echo "   ❌ TLS 1.2+ not supported"
  FAILED=1
fi

# Test 6: Security Headers
echo ""
echo "6️⃣  Testing security headers..."
HEADERS=$(curl -s -I https://$DOMAIN 2>/dev/null || echo "")

if echo "$HEADERS" | grep -qi "Strict-Transport-Security"; then
  echo "   ✅ HSTS header present"
else
  echo "   ⚠️  HSTS header missing (recommended)"
fi

if echo "$HEADERS" | grep -qi "X-Frame-Options"; then
  echo "   ✅ X-Frame-Options header present"
else
  echo "   ⚠️  X-Frame-Options header missing (recommended)"
fi

if echo "$HEADERS" | grep -qi "X-Content-Type-Options"; then
  echo "   ✅ X-Content-Type-Options header present"
else
  echo "   ⚠️  X-Content-Type-Options header missing (recommended)"
fi

# Test 7: Certificate Expiration
echo ""
echo "7️⃣  Checking certificate expiration..."
if [ -n "$CERT_OUTPUT" ]; then
  EXPIRY=$(echo "$CERT_OUTPUT" | openssl x509 -noout -enddate 2>/dev/null | cut -d= -f2)
  
  if [[ "$OSTYPE" == "darwin"* ]]; then
    EXPIRY_EPOCH=$(date -j -f "%b %d %T %Y %Z" "$EXPIRY" +%s 2>/dev/null)
  else
    EXPIRY_EPOCH=$(date -d "$EXPIRY" +%s 2>/dev/null)
  fi
  
  NOW_EPOCH=$(date +%s)
  DAYS_LEFT=$(( ($EXPIRY_EPOCH - $NOW_EPOCH) / 86400 ))
  
  if [ $DAYS_LEFT -gt 30 ]; then
    echo "   ✅ Certificate valid for $DAYS_LEFT days"
  elif [ $DAYS_LEFT -gt 0 ]; then
    echo "   ⚠️  Certificate expires in $DAYS_LEFT days"
  else
    echo "   ❌ Certificate expired"
    FAILED=1
  fi
fi

echo ""
if [ $FAILED -eq 0 ]; then
  echo "✅ All SSL configuration checks passed!"
else
  echo "❌ Some SSL configuration checks failed"
fi

echo ""
echo "📊 Summary:"
echo "   Domain: $DOMAIN"
echo "   Environment: $ENVIRONMENT"
echo "   HTTPS: $([ $FAILED -eq 0 ] && echo 'Enabled' || echo 'Issues detected')"
echo "   Certificate: $([ $FAILED -eq 0 ] && echo 'Valid' || echo 'Issues detected')"
if [ -n "$TLS_VERSION" ]; then
  echo "   TLS: $TLS_VERSION"
fi
if [ -n "$EXPIRY" ]; then
  echo "   Expires: $EXPIRY"
fi

exit $FAILED
