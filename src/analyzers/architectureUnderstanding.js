const path = require('path');
const { readFileSafely } = require('../utils/file');
const { analyzeWithAI } = require('../utils/ai');
const { identifyFilesWithAI, identifyFilesByPatterns } = require('../utils/aiFileRecognition');

/**
 * Step 3: Architecture Understanding
 * Identify design patterns and architectural approach
 */
async function performArchitectureUnderstanding(projectPath, fileContents) {
  console.log('🏗️ Step 3: Architecture Understanding');
  
  // Get key code files for architecture analysis using AI
  let architectureFiles = [];
  
  try {
    // Try to identify architecture files using AI
    architectureFiles = await identifyFilesWithAI(null, fileContents, 'architecture');
  } catch (error) {
    console.warn('⚠️ AI-based architecture file identification failed, using pattern-based identification');
    console.error(error);
  }
  
  // If AI identification failed or found no files, fall back to pattern-based identification
  if (architectureFiles.length === 0) {
    // Look for key architecture files using patterns
    const patterns = [
      'config', 'setup', 'index.js', 'app.js', 'main.js', 'server.js',
      'router', 'store', 'context', 'provider', 'controller',
      'architecture.md', 'structure.md', 'design.md'
    ];
    
    architectureFiles = identifyFilesByPatterns(fileContents, patterns);
  }
  
  // Read file contents
  const fileData = {};
  for (const file of architectureFiles) {
    fileData[file] = readFileSafely(path.join(projectPath, file));
  }
  
  // Use AI to analyze architecture
  const architectureAnalysis = await analyzeWithAI(
    'Analyze these key files and identify the architectural patterns, design principles, and component relationships:',
    JSON.stringify(fileData, null, 2)
  );
  
  return {
    files: architectureFiles,
    aiAnalysis: architectureAnalysis
  };
}

module.exports = {
  performArchitectureUnderstanding
}; 