#!/usr/bin/env node

/**
 * Preview Email Templates
 * 
 * This script renders email templates with test data and saves
 * the output to preview files for visual inspection.
 * 
 * Usage:
 *   node preview-templates.js
 *   node preview-templates.js --template rail
 *   node preview-templates.js --output ./previews
 */

const fs = require('fs');
const path = require('path');
const Mustache = require('mustache');

// Parse command line arguments
const args = process.argv.slice(2);
const getArg = (name, defaultValue) => {
  const index = args.indexOf(`--${name}`);
  return index !== -1 && args[index + 1] ? args[index + 1] : defaultValue;
};

const TEMPLATE_FILTER = getArg('template', null);
const OUTPUT_DIR = getArg('output', path.join(__dirname, 'previews'));

console.log('👁️  Email Template Preview Tool');
console.log('═══════════════════════════════════════════════════════════');
console.log(`Output Dir: ${OUTPUT_DIR}`);
if (TEMPLATE_FILTER) {
  console.log(`Filter:     ${TEMPLATE_FILTER}`);
}
console.log('═══════════════════════════════════════════════════════════\n');

// Create output directory if it doesn't exist
if (!fs.existsSync(OUTPUT_DIR)) {
  fs.mkdirSync(OUTPUT_DIR, { recursive: true });
}

// Load template configuration
const configPath = path.join(__dirname, 'template-config.json');
const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));

/**
 * Render a template with test data
 */
function renderTemplate(templatePath, data) {
  const templateContent = fs.readFileSync(templatePath, 'utf8');
  return Mustache.render(templateContent, data);
}

/**
 * Preview a single template
 */
function previewTemplate(templateConfig, bookingType) {
  console.log(`\n📄 Previewing: ${templateConfig.name}`);

  const htmlPath = path.join(__dirname, templateConfig.htmlFile);
  const textPath = path.join(__dirname, templateConfig.textFile);

  // Get test data
  const testData = {
    ...config.defaultVariables,
    ...config.testData[bookingType],
  };

  try {
    // Render HTML template
    const htmlOutput = renderTemplate(htmlPath, testData);
    const htmlOutputPath = path.join(OUTPUT_DIR, `${templateConfig.name}-preview.html`);
    fs.writeFileSync(htmlOutputPath, htmlOutput);
    console.log(`   ✅ HTML preview saved: ${htmlOutputPath}`);

    // Render text template
    const textOutput = renderTemplate(textPath, testData);
    const textOutputPath = path.join(OUTPUT_DIR, `${templateConfig.name}-preview.txt`);
    fs.writeFileSync(textOutputPath, textOutput);
    console.log(`   ✅ Text preview saved: ${textOutputPath}`);

    // Create a data file for reference
    const dataOutputPath = path.join(OUTPUT_DIR, `${templateConfig.name}-data.json`);
    fs.writeFileSync(dataOutputPath, JSON.stringify(testData, null, 2));
    console.log(`   ℹ️  Test data saved: ${dataOutputPath}`);

    return true;
  } catch (error) {
    console.error(`   ❌ Error: ${error.message}`);
    return false;
  }
}

/**
 * Main preview function
 */
function main() {
  const results = {
    success: 0,
    failed: 0,
  };

  // Map template names to booking types
  const typeMap = {
    'booking-confirmation-rail': 'rail',
    'booking-confirmation-bus': 'bus',
    'booking-confirmation-hotel': 'hotel',
  };

  for (const templateConfig of config.templates) {
    // Apply filter if specified
    if (TEMPLATE_FILTER && !templateConfig.name.includes(TEMPLATE_FILTER)) {
      continue;
    }

    const bookingType = typeMap[templateConfig.name];
    if (!bookingType) {
      console.error(`\n❌ Unknown booking type for template: ${templateConfig.name}`);
      results.failed++;
      continue;
    }

    const success = previewTemplate(templateConfig, bookingType);
    if (success) {
      results.success++;
    } else {
      results.failed++;
    }
  }

  console.log('\n═══════════════════════════════════════════════════════════');
  console.log('📊 Preview Summary');
  console.log('═══════════════════════════════════════════════════════════');
  console.log(`✅ Successful: ${results.success}`);
  console.log(`❌ Failed:     ${results.failed}`);
  console.log('═══════════════════════════════════════════════════════════\n');

  if (results.success > 0) {
    console.log(`📂 Preview files saved to: ${OUTPUT_DIR}`);
    console.log('   Open the HTML files in a browser to view the rendered templates.\n');
  }

  process.exit(results.failed > 0 ? 1 : 0);
}

// Check if Mustache is installed
try {
  require.resolve('mustache');
} catch (error) {
  console.error('❌ Error: mustache package is not installed');
  console.error('   Run: npm install mustache\n');
  process.exit(1);
}

// Run the preview
main();
