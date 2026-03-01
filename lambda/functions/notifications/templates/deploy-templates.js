#!/usr/bin/env node

/**
 * Deploy Email Templates to Amazon SES
 * 
 * This script reads the email templates from the templates directory
 * and creates or updates them in Amazon SES.
 * 
 * Usage:
 *   node deploy-templates.js --stage dev --region us-east-1
 * 
 * Options:
 *   --stage    Deployment stage (dev, staging, prod) - default: dev
 *   --region   AWS region - default: us-east-1
 *   --dry-run  Preview changes without applying them
 */

const fs = require('fs');
const path = require('path');
const { SESClient, CreateTemplateCommand, UpdateTemplateCommand, GetTemplateCommand, DeleteTemplateCommand } = require('@aws-sdk/client-ses');

// Parse command line arguments
const args = process.argv.slice(2);
const getArg = (name, defaultValue) => {
  const index = args.indexOf(`--${name}`);
  return index !== -1 && args[index + 1] ? args[index + 1] : defaultValue;
};

const STAGE = getArg('stage', 'dev');
const REGION = getArg('region', 'us-east-1');
const DRY_RUN = args.includes('--dry-run');

console.log('📧 Email Template Deployment Tool');
console.log('═══════════════════════════════════════════════════════════');
console.log(`Stage:    ${STAGE}`);
console.log(`Region:   ${REGION}`);
console.log(`Dry Run:  ${DRY_RUN ? 'Yes' : 'No'}`);
console.log('═══════════════════════════════════════════════════════════\n');

// Initialize SES client
const sesClient = new SESClient({ region: REGION });

// Load template configuration
const configPath = path.join(__dirname, 'template-config.json');
const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));

/**
 * Check if a template exists in SES
 */
async function templateExists(templateName) {
  try {
    const command = new GetTemplateCommand({ TemplateName: templateName });
    await sesClient.send(command);
    return true;
  } catch (error) {
    if (error.name === 'TemplateDoesNotExist') {
      return false;
    }
    throw error;
  }
}

/**
 * Create a new template in SES
 */
async function createTemplate(templateName, subject, htmlPart, textPart) {
  const command = new CreateTemplateCommand({
    Template: {
      TemplateName: templateName,
      SubjectPart: subject,
      HtmlPart: htmlPart,
      TextPart: textPart,
    },
  });

  await sesClient.send(command);
}

/**
 * Update an existing template in SES
 */
async function updateTemplate(templateName, subject, htmlPart, textPart) {
  const command = new UpdateTemplateCommand({
    Template: {
      TemplateName: templateName,
      SubjectPart: subject,
      HtmlPart: htmlPart,
      TextPart: textPart,
    },
  });

  await sesClient.send(command);
}

/**
 * Deploy a single template
 */
async function deployTemplate(templateConfig) {
  const templateName = `travel-ai-${templateConfig.name}-${STAGE}`;
  const htmlPath = path.join(__dirname, templateConfig.htmlFile);
  const textPath = path.join(__dirname, templateConfig.textFile);

  console.log(`\n📄 Processing: ${templateConfig.name}`);
  console.log(`   Template Name: ${templateName}`);

  // Read template files
  if (!fs.existsSync(htmlPath)) {
    console.error(`   ❌ HTML file not found: ${htmlPath}`);
    return false;
  }

  if (!fs.existsSync(textPath)) {
    console.error(`   ❌ Text file not found: ${textPath}`);
    return false;
  }

  const htmlContent = fs.readFileSync(htmlPath, 'utf8');
  const textContent = fs.readFileSync(textPath, 'utf8');

  console.log(`   HTML Size: ${(htmlContent.length / 1024).toFixed(2)} KB`);
  console.log(`   Text Size: ${(textContent.length / 1024).toFixed(2)} KB`);

  if (DRY_RUN) {
    console.log(`   ℹ️  Dry run - skipping deployment`);
    return true;
  }

  try {
    const exists = await templateExists(templateName);

    if (exists) {
      console.log(`   🔄 Updating existing template...`);
      await updateTemplate(templateName, templateConfig.subject, htmlContent, textContent);
      console.log(`   ✅ Template updated successfully`);
    } else {
      console.log(`   ➕ Creating new template...`);
      await createTemplate(templateName, templateConfig.subject, htmlContent, textContent);
      console.log(`   ✅ Template created successfully`);
    }

    return true;
  } catch (error) {
    console.error(`   ❌ Error: ${error.message}`);
    return false;
  }
}

/**
 * Main deployment function
 */
async function main() {
  const results = {
    success: 0,
    failed: 0,
    skipped: 0,
  };

  for (const templateConfig of config.templates) {
    const success = await deployTemplate(templateConfig);
    if (success) {
      results.success++;
    } else {
      results.failed++;
    }
  }

  console.log('\n═══════════════════════════════════════════════════════════');
  console.log('📊 Deployment Summary');
  console.log('═══════════════════════════════════════════════════════════');
  console.log(`✅ Successful: ${results.success}`);
  console.log(`❌ Failed:     ${results.failed}`);
  console.log(`ℹ️  Skipped:    ${results.skipped}`);
  console.log('═══════════════════════════════════════════════════════════\n');

  if (DRY_RUN) {
    console.log('ℹ️  This was a dry run. No changes were made to SES.');
    console.log('   Run without --dry-run to apply changes.\n');
  }

  process.exit(results.failed > 0 ? 1 : 0);
}

// Run the deployment
main().catch((error) => {
  console.error('\n❌ Fatal error:', error);
  process.exit(1);
});
