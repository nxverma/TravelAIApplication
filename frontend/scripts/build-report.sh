#!/bin/bash

################################################################################
# Frontend Build Report Script
# 
# This script analyzes the frontend build and generates a comprehensive report
# including bundle size analysis, asset optimization checks, and performance
# metrics.
#
# Usage:
#   ./build-report.sh
#   DETAILED=true ./build-report.sh
#
# Environment Variables:
#   DETAILED - Set to 'true' for detailed analysis (default: false)
#   BUILD_DIR - Build directory path (default: ../dist)
#   OUTPUT_FORMAT - Report format: text|json|html (default: text)
################################################################################

set -e  # Exit on error

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
CYAN='\033[0;36m'
NC='\033[0m' # No Color

# Script directory
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
FRONTEND_DIR="$(dirname "$SCRIPT_DIR")"

# Configuration
DETAILED="${DETAILED:-false}"
BUILD_DIR="${BUILD_DIR:-${FRONTEND_DIR}/dist}"
OUTPUT_FORMAT="${OUTPUT_FORMAT:-text}"
TIMESTAMP=$(date +%Y%m%d-%H%M%S)
REPORT_FILE="${FRONTEND_DIR}/build-report-${TIMESTAMP}.txt"

# Size thresholds (in KB)
WARN_JS_SIZE=500
ERROR_JS_SIZE=1000
WARN_CSS_SIZE=100
ERROR_CSS_SIZE=200
WARN_TOTAL_SIZE=2000
ERROR_TOTAL_SIZE=5000

# Logging functions
log_info() {
    echo -e "${BLUE}[INFO]${NC} $1"
}

log_success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1"
}

log_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

log_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

log_section() {
    echo ""
    echo -e "${CYAN}========================================${NC}"
    echo -e "${CYAN}$1${NC}"
    echo -e "${CYAN}========================================${NC}"
}

# Check if build directory exists
check_build_dir() {
    if [ ! -d "$BUILD_DIR" ]; then
        log_error "Build directory not found: $BUILD_DIR"
        log_error "Please run 'npm run build' first"
        exit 1
    fi
    
    if [ -z "$(ls -A "$BUILD_DIR")" ]; then
        log_error "Build directory is empty: $BUILD_DIR"
        exit 1
    fi
}

# Get file size in KB
get_size_kb() {
    local file="$1"
    local size_bytes=$(stat -f%z "$file" 2>/dev/null || stat -c%s "$file" 2>/dev/null)
    echo $((size_bytes / 1024))
}

# Format size for display
format_size() {
    local size_kb=$1
    if [ $size_kb -lt 1024 ]; then
        echo "${size_kb} KB"
    else
        local size_mb=$(echo "scale=2; $size_kb / 1024" | bc)
        echo "${size_mb} MB"
    fi
}

# Check size against thresholds
check_size_threshold() {
    local size=$1
    local warn_threshold=$2
    local error_threshold=$3
    
    if [ $size -ge $error_threshold ]; then
        echo "ERROR"
    elif [ $size -ge $warn_threshold ]; then
        echo "WARNING"
    else
        echo "OK"
    fi
}

# Analyze JavaScript bundles
analyze_js_bundles() {
    log_section "JavaScript Bundle Analysis"
    
    local total_js_size=0
    local js_count=0
    local issues=0
    
    echo "File                                          Size      Status"
    echo "------------------------------------------------------------------------"
    
    while IFS= read -r -d '' file; do
        local filename=$(basename "$file")
        local size_kb=$(get_size_kb "$file")
        local status=$(check_size_threshold $size_kb $WARN_JS_SIZE $ERROR_JS_SIZE)
        
        total_js_size=$((total_js_size + size_kb))
        js_count=$((js_count + 1))
        
        # Format output
        printf "%-45s %8s   " "$filename" "$(format_size $size_kb)"
        
        case "$status" in
            ERROR)
                echo -e "${RED}ERROR${NC}"
                issues=$((issues + 1))
                ;;
            WARNING)
                echo -e "${YELLOW}WARNING${NC}"
                issues=$((issues + 1))
                ;;
            OK)
                echo -e "${GREEN}OK${NC}"
                ;;
        esac
    done < <(find "$BUILD_DIR" -name "*.js" ! -name "*.map" -type f -print0 | sort -z)
    
    echo "------------------------------------------------------------------------"
    echo "Total JS files: $js_count"
    echo "Total JS size: $(format_size $total_js_size)"
    
    if [ $issues -gt 0 ]; then
        log_warning "Found $issues JavaScript bundle(s) exceeding size thresholds"
        log_info "Consider code splitting or lazy loading for large bundles"
    else
        log_success "All JavaScript bundles are within acceptable size limits"
    fi
    
    echo "$total_js_size" > /tmp/total_js_size.tmp
}

# Analyze CSS files
analyze_css_files() {
    log_section "CSS File Analysis"
    
    local total_css_size=0
    local css_count=0
    local issues=0
    
    echo "File                                          Size      Status"
    echo "------------------------------------------------------------------------"
    
    while IFS= read -r -d '' file; do
        local filename=$(basename "$file")
        local size_kb=$(get_size_kb "$file")
        local status=$(check_size_threshold $size_kb $WARN_CSS_SIZE $ERROR_CSS_SIZE)
        
        total_css_size=$((total_css_size + size_kb))
        css_count=$((css_count + 1))
        
        # Format output
        printf "%-45s %8s   " "$filename" "$(format_size $size_kb)"
        
        case "$status" in
            ERROR)
                echo -e "${RED}ERROR${NC}"
                issues=$((issues + 1))
                ;;
            WARNING)
                echo -e "${YELLOW}WARNING${NC}"
                issues=$((issues + 1))
                ;;
            OK)
                echo -e "${GREEN}OK${NC}"
                ;;
        esac
    done < <(find "$BUILD_DIR" -name "*.css" -type f -print0 | sort -z)
    
    echo "------------------------------------------------------------------------"
    echo "Total CSS files: $css_count"
    echo "Total CSS size: $(format_size $total_css_size)"
    
    if [ $issues -gt 0 ]; then
        log_warning "Found $issues CSS file(s) exceeding size thresholds"
    else
        log_success "All CSS files are within acceptable size limits"
    fi
    
    echo "$total_css_size" > /tmp/total_css_size.tmp
}

# Analyze assets (images, fonts, etc.)
analyze_assets() {
    log_section "Asset Analysis"
    
    local total_asset_size=0
    local asset_count=0
    
    echo "Asset Type          Count    Total Size"
    echo "------------------------------------------------------------------------"
    
    # Images
    local img_size=0
    local img_count=0
    while IFS= read -r -d '' file; do
        img_size=$((img_size + $(get_size_kb "$file")))
        img_count=$((img_count + 1))
    done < <(find "$BUILD_DIR" -type f \( -name "*.png" -o -name "*.jpg" -o -name "*.jpeg" -o -name "*.gif" -o -name "*.svg" -o -name "*.webp" \) -print0)
    
    printf "%-20s %5s    %s\n" "Images" "$img_count" "$(format_size $img_size)"
    total_asset_size=$((total_asset_size + img_size))
    asset_count=$((asset_count + img_count))
    
    # Fonts
    local font_size=0
    local font_count=0
    while IFS= read -r -d '' file; do
        font_size=$((font_size + $(get_size_kb "$file")))
        font_count=$((font_count + 1))
    done < <(find "$BUILD_DIR" -type f \( -name "*.woff" -o -name "*.woff2" -o -name "*.ttf" -o -name "*.eot" \) -print0)
    
    printf "%-20s %5s    %s\n" "Fonts" "$font_count" "$(format_size $font_size)"
    total_asset_size=$((total_asset_size + font_size))
    asset_count=$((asset_count + font_count))
    
    # Other files
    local other_size=0
    local other_count=0
    while IFS= read -r -d '' file; do
        other_size=$((other_size + $(get_size_kb "$file")))
        other_count=$((other_count + 1))
    done < <(find "$BUILD_DIR" -type f ! \( -name "*.js" -o -name "*.css" -o -name "*.map" -o -name "*.html" -o -name "*.png" -o -name "*.jpg" -o -name "*.jpeg" -o -name "*.gif" -o -name "*.svg" -o -name "*.webp" -o -name "*.woff" -o -name "*.woff2" -o -name "*.ttf" -o -name "*.eot" \) -print0)
    
    printf "%-20s %5s    %s\n" "Other" "$other_count" "$(format_size $other_size)"
    total_asset_size=$((total_asset_size + other_size))
    asset_count=$((asset_count + other_count))
    
    echo "------------------------------------------------------------------------"
    echo "Total assets: $asset_count"
    echo "Total asset size: $(format_size $total_asset_size)"
    
    echo "$total_asset_size" > /tmp/total_asset_size.tmp
}

# Check for optimization opportunities
check_optimizations() {
    log_section "Optimization Checks"
    
    local issues=0
    
    # Check for source maps in production
    local sourcemap_count=$(find "$BUILD_DIR" -name "*.map" -type f | wc -l | tr -d ' ')
    if [ $sourcemap_count -gt 0 ]; then
        log_info "Source maps found: $sourcemap_count files"
        log_info "Source maps are useful for debugging but increase deployment size"
    fi
    
    # Check for uncompressed images
    log_info "Checking for large images..."
    local large_images=0
    while IFS= read -r -d '' file; do
        local size_kb=$(get_size_kb "$file")
        if [ $size_kb -gt 500 ]; then
            log_warning "Large image found: $(basename "$file") ($(format_size $size_kb))"
            large_images=$((large_images + 1))
            issues=$((issues + 1))
        fi
    done < <(find "$BUILD_DIR" -type f \( -name "*.png" -o -name "*.jpg" -o -name "*.jpeg" \) -print0)
    
    if [ $large_images -eq 0 ]; then
        log_success "No large images found"
    else
        log_warning "Consider optimizing $large_images large image(s)"
    fi
    
    # Check for duplicate dependencies
    log_info "Checking for potential duplicate dependencies..."
    local vendor_count=$(find "$BUILD_DIR" -name "vendor*.js" -type f | wc -l | tr -d ' ')
    if [ $vendor_count -gt 1 ]; then
        log_warning "Multiple vendor bundles found - may indicate duplicate dependencies"
        issues=$((issues + 1))
    fi
    
    # Check for index.html
    if [ ! -f "$BUILD_DIR/index.html" ]; then
        log_error "index.html not found in build directory"
        issues=$((issues + 1))
    else
        log_success "index.html found"
    fi
    
    # Check for gzip/brotli compression
    log_info "Checking for pre-compressed assets..."
    local gzip_count=$(find "$BUILD_DIR" -name "*.gz" -type f | wc -l | tr -d ' ')
    local brotli_count=$(find "$BUILD_DIR" -name "*.br" -type f | wc -l | tr -d ' ')
    
    if [ $gzip_count -gt 0 ] || [ $brotli_count -gt 0 ]; then
        log_success "Pre-compressed assets found (gzip: $gzip_count, brotli: $brotli_count)"
    else
        log_info "No pre-compressed assets found - consider enabling compression"
    fi
    
    echo "$issues" > /tmp/optimization_issues.tmp
}

# Generate overall summary
generate_summary() {
    log_section "Build Summary"
    
    # Read temporary values
    local total_js_size=$(cat /tmp/total_js_size.tmp 2>/dev/null || echo "0")
    local total_css_size=$(cat /tmp/total_css_size.tmp 2>/dev/null || echo "0")
    local total_asset_size=$(cat /tmp/total_asset_size.tmp 2>/dev/null || echo "0")
    local optimization_issues=$(cat /tmp/optimization_issues.tmp 2>/dev/null || echo "0")
    
    # Calculate total size
    local total_size=$((total_js_size + total_css_size + total_asset_size))
    local total_status=$(check_size_threshold $total_size $WARN_TOTAL_SIZE $ERROR_TOTAL_SIZE)
    
    echo "Build Statistics:"
    echo "  JavaScript:  $(format_size $total_js_size)"
    echo "  CSS:         $(format_size $total_css_size)"
    echo "  Assets:      $(format_size $total_asset_size)"
    echo "  ----------------------------------------"
    printf "  Total:       %s   " "$(format_size $total_size)"
    
    case "$total_status" in
        ERROR)
            echo -e "${RED}ERROR - Exceeds size limit${NC}"
            ;;
        WARNING)
            echo -e "${YELLOW}WARNING - Approaching size limit${NC}"
            ;;
        OK)
            echo -e "${GREEN}OK${NC}"
            ;;
    esac
    
    echo ""
    echo "Optimization Issues: $optimization_issues"
    
    # Overall status
    echo ""
    if [ "$total_status" == "ERROR" ] || [ $optimization_issues -gt 3 ]; then
        log_error "Build has significant issues that should be addressed"
        echo "1" > /tmp/build_status.tmp
    elif [ "$total_status" == "WARNING" ] || [ $optimization_issues -gt 0 ]; then
        log_warning "Build has some issues that could be improved"
        echo "0" > /tmp/build_status.tmp
    else
        log_success "Build looks good!"
        echo "0" > /tmp/build_status.tmp
    fi
    
    # Cleanup temp files
    rm -f /tmp/total_js_size.tmp /tmp/total_css_size.tmp /tmp/total_asset_size.tmp /tmp/optimization_issues.tmp
}

# Generate recommendations
generate_recommendations() {
    log_section "Recommendations"
    
    echo "To optimize your build:"
    echo ""
    echo "1. Code Splitting:"
    echo "   - Use dynamic imports for route-based code splitting"
    echo "   - Lazy load components that aren't immediately needed"
    echo ""
    echo "2. Asset Optimization:"
    echo "   - Compress images using tools like imagemin"
    echo "   - Use WebP format for images where supported"
    echo "   - Consider using SVG for icons and simple graphics"
    echo ""
    echo "3. Bundle Optimization:"
    echo "   - Analyze bundle composition with tools like webpack-bundle-analyzer"
    echo "   - Remove unused dependencies"
    echo "   - Use tree-shaking to eliminate dead code"
    echo ""
    echo "4. Compression:"
    echo "   - Enable gzip/brotli compression on your server"
    echo "   - Pre-compress static assets during build"
    echo ""
    echo "5. Caching:"
    echo "   - Use content hashing for long-term caching"
    echo "   - Set appropriate cache headers"
    echo ""
}

# Main function
main() {
    log_info "Starting build analysis..."
    log_info "Build directory: $BUILD_DIR"
    log_info "Detailed mode: $DETAILED"
    echo ""
    
    check_build_dir
    
    # Run analysis
    analyze_js_bundles
    analyze_css_files
    analyze_assets
    check_optimizations
    generate_summary
    
    if [ "$DETAILED" == "true" ]; then
        generate_recommendations
    fi
    
    # Check exit status
    local build_status=$(cat /tmp/build_status.tmp 2>/dev/null || echo "0")
    rm -f /tmp/build_status.tmp
    
    echo ""
    log_info "Build report completed"
    
    exit $build_status
}

# Run main function
main "$@"
