const path = require('path');
const { readFileSafely } = require('../utils/file');
const { analyzeWithAI } = require('../utils/ai');
const { identifyFilesWithAI, identifyFilesByPatterns } = require('../utils/aiFileRecognition');

/**
 * Step 7: Security Review
 * Check for obvious security issues
 */
async function performSecurityReview(projectPath, fileContents) {
  console.log('🔒 Step 7: Security Review');
  
  // Get security-sensitive files using AI
  let securityFiles = [];
  
  try {
    // Try to identify security-sensitive files using AI
    securityFiles = await identifyFilesWithAI(null, fileContents, 'security');
  } catch (error) {
    console.warn('⚠️ AI-based security file identification failed, using pattern-based identification');
    console.error(error);
  }
  
  // If AI identification failed or found no files, fall back to pattern-based identification
  if (securityFiles.length === 0) {
    // Look for security-sensitive files using patterns
    const patterns = [
      'auth', 'login', 'password', 'user', 'permission', 'role', 'token', 'jwt', 'oauth',
      'security', 'encrypt', 'decrypt', 'hash', 'crypto', 'secret', 'key',
      '.env', 'config'
    ];
    
    securityFiles = identifyFilesByPatterns(fileContents, patterns);
  }
  
  // Read file contents
  const fileData = {};
  for (const file of securityFiles) {
    fileData[file] = readFileSafely(path.join(projectPath, file));
  }
  
  // Use AI to analyze security considerations
  const securityAnalysis = await analyzeWithAI(
    'Perform a security review of these files. Identify potential security vulnerabilities, sensitive data handling issues, and security best practices that should be implemented:',
    JSON.stringify(fileData, null, 2)
  );
  
  return {
    files: securityFiles,
    aiAnalysis: securityAnalysis
  };
}

module.exports = {
  performSecurityReview
}; 