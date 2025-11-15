const path = require('path');
const { readFileSafely } = require('../utils/file');
const { analyzeWithAI } = require('../utils/ai');
const { identifyFilesWithAI, identifyFilesByPatterns } = require('../utils/aiFileRecognition');

/**
 * Step 8: Testing Approach
 * Review test coverage and methodology
 */
async function performTestingApproach(projectPath, fileContents, packageJson) {
  console.log('🧪 Step 8: Testing Approach');
  
  // Get test files using AI
  let testFiles = [];
  
  try {
    // Try to identify test files using AI
    testFiles = await identifyFilesWithAI(null, fileContents, 'testing');
  } catch (error) {
    console.warn('⚠️ AI-based test file identification failed, using pattern-based identification');
    console.error(error);
  }
  
  // If AI identification failed or found no files, fall back to pattern-based identification
  if (testFiles.length === 0) {
    // Look for test files using patterns
    const patterns = [
      'test', 'spec', '__tests__', 'jest', 'mocha', 'cypress', 'e2e',
      '.test.', '.spec.', 'Test', 'mock', 'stub', 'fixture'
    ];
    
    testFiles = identifyFilesByPatterns(fileContents, patterns);
  }
  
  // Read file contents
  const fileData = {};
  for (const file of testFiles) {
    fileData[file] = readFileSafely(path.join(projectPath, file));
  }
  
  // Use AI to analyze testing approach
  const testingAnalysis = await analyzeWithAI(
    'Analyze the testing approach in this project. Identify testing frameworks used, test coverage, and suggest improvements to the testing strategy:',
    JSON.stringify({
      testFiles: fileData,
      packageJson: packageJson || '{}'
    }, null, 2)
  );
  
  return {
    files: testFiles,
    aiAnalysis: testingAnalysis
  };
}

module.exports = {
  performTestingApproach
}; 