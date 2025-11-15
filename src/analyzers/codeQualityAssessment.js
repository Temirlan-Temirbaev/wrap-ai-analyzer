const path = require('path');
const { readFileSafely } = require('../utils/file');
const { analyzeWithAI } = require('../utils/ai');
const { identifyFilesWithAI, identifyFilesByPatterns } = require('../utils/aiFileRecognition');

/**
 * Step 4: Code Quality Assessment
 * Check for code organization and readability
 */
async function performCodeQualityAssessment(projectPath, fileContents) {
  console.log('✨ Step 4: Code Quality Assessment');
  
  // Get sample code files for quality assessment using AI
  let codeQualityFiles = [];
  
  try {
    // Try to identify code quality files using AI
    codeQualityFiles = await identifyFilesWithAI(null, fileContents, 'codeQuality');
  } catch (error) {
    console.warn('⚠️ AI-based code quality file identification failed, using pattern-based identification');
    console.error(error);
  }
  
  // If AI identification failed or found no files, fall back to pattern-based identification
  if (codeQualityFiles.length === 0) {
    // Look for code files using patterns
    const patterns = [
      '.js', '.ts', '.jsx', '.tsx', '.py', '.java', '.go', '.rb',
      'src/*', 'lib/*', 'app/*', 'components/*'
    ];
    
    // Get a sample of code files (limit to 5 to avoid overwhelming the AI)
    const allCodeFiles = identifyFilesByPatterns(fileContents, patterns);
    codeQualityFiles = allCodeFiles.slice(0, 5);
  }
  
  // Read file contents
  const fileData = {};
  for (const file of codeQualityFiles) {
    fileData[file] = readFileSafely(path.join(projectPath, file));
  }
  
  // Use AI to assess code quality
  const codeQualityAnalysis = await analyzeWithAI(
    'Assess the code quality of these files. Look for code organization, readability, maintainability, and potential technical debt:',
    JSON.stringify(fileData, null, 2)
  );
  
  return {
    files: codeQualityFiles,
    aiAnalysis: codeQualityAnalysis
  };
}

module.exports = {
  performCodeQualityAssessment
}; 