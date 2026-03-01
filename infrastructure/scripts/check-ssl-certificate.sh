#!/bin/bash
# Check SSL certificate health for a domain
# Usage: ./check-ssl-certificate.sh <domain>

set -e

DOMAIN=$1

if [ -z "$DOMAIN" ]; then
  echo "Usage: $0 <domain>"
  echo "Example: $0 dev.travelai.com"
  exit 1
fi

echo "🔍 Checking SSL certificate for $DOMAIN..."
echo ""

# Check if domain is accessible
HTTP_CODE=$(curl -s -o /dev/null -w "%{http_code}" https://$DOMAIN 2>/dev/null || echo "000")

if [ "$HTTP_CODE" = "000" ]; then
  echo "❌ Domain is not accessible (connection failed)"
  exit 1
elif [ "$HTTP_CODE" != "200" ] && [ "$HTTP_CODE" != "301" ] && [ "$HTTP_CODE" != "302" ]; then
  echo "⚠️  Domain returned HTTP $HTTP_CODE"
fi

# Get certificate information
CERT_OUTPUT=$(openssl s_client -connect $DOMAIN:443 -servername $DOMAIN < /dev/null 2>/dev/null)

if [ -z "$CERT_OUTPUT" ]; then
  echo "❌ Failed to retrieve certificate"
  exit 1
fi

# Extract certificate details
ISSUER=$(echo "$CERT_OUTPUT" | openssl x509 -noout -issuer 2>/dev/null | sed 's/issuer=//')
SUBJECT=$(echo "$CERT_OUTPUT" | openssl x509 -noout -subject 2>/dev/null | sed 's/subject=//')
EXPIRY=$(echo "$CERT_OUTPUT" | openssl x509 -noout -enddate 2>/dev/null | cut -d= -f2)

echo "✅ Certificate Status: Active"
echo "📋 Issuer: $ISSUER"
echo "📋 Subject: $SUBJECT"
echo "📅 Expires: $EXPIRY"

# Calculate days until expiration
if [[ "$OSTYPE" == "darwin"* ]]; then
  # macOS
  EXPIRY_EPOCH=$(date -j -f "%b %d %T %Y %Z" "$EXPIRY" +%s 2>/dev/null)
else
  # Linux
  EXPIRY_EPOCH=$(date -d "$EXPIRY" +%s 2>/dev/null)
fi

NOW_EPOCH=$(date +%s)
DAYS_LEFT=$(( ($EXPIRY_EPOCH - $NOW_EPOCH) / 86400 ))

echo "⏰ Days until expiration: $DAYS_LEFT"

if [ $DAYS_LEFT -lt 0 ]; then
  echo "❌ Certificate has EXPIRED"
  exit 1
elif [ $DAYS_LEFT -lt 30 ]; then
  echo "⚠️  WARNING: Certificate expires in less than 30 days"
elif [ $DAYS_LEFT -lt 60 ]; then
  echo "ℹ️  Certificate will be auto-renewed soon"
else
  echo "✅ Certificate is valid"
fi

# Check TLS version
echo ""
echo "🔒 TLS Configuration:"
TLS_VERSION=$(echo "$CERT_OUTPUT" | grep "Protocol" | head -1 | awk '{print $3}')
echo "   Protocol: $TLS_VERSION"

# Check cipher suite
CIPHER=$(echo "$CERT_OUTPUT" | grep "Cipher" | head -1 | awk '{print $3}')
echo "   Cipher: $CIPHER"

echo ""
echo "✅ SSL certificate check complete"
