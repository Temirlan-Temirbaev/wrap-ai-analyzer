const path = require('path');
const { readFileSafely } = require('../utils/file');
const { analyzeWithAI } = require('../utils/ai');
const { identifyFilesWithAI, identifyFilesByPatterns } = require('../utils/aiFileRecognition');

/**
 * Step 6: Performance Considerations
 * Identify potential bottlenecks
 */
async function performPerformanceConsiderations(projectPath, fileContents) {
  console.log('⚡ Step 6: Performance Considerations');
  
  // Get performance-critical files using AI
  let performanceFiles = [];
  
  try {
    // Try to identify performance-critical files using AI
    performanceFiles = await identifyFilesWithAI(null, fileContents, 'performance');
  } catch (error) {
    console.warn('⚠️ AI-based performance file identification failed, using pattern-based identification');
    console.error(error);
  }
  
  // If AI identification failed or found no files, fall back to pattern-based identification
  if (performanceFiles.length === 0) {
    // Look for performance-critical files using patterns
    const patterns = [
      'api', 'service', 'controller', 'database', 'query', 'model',
      'algorithm', 'compute', 'process', 'worker', 'job', 'task',
      'performance', 'optimization'
    ];
    
    performanceFiles = identifyFilesByPatterns(fileContents, patterns);
  }
  
  // Read file contents
  const fileData = {};
  for (const file of performanceFiles) {
    fileData[file] = readFileSafely(path.join(projectPath, file));
  }
  
  // Use AI to analyze performance considerations
  const performanceAnalysis = await analyzeWithAI(
    'Analyze these files for potential performance bottlenecks and optimization opportunities:',
    JSON.stringify(fileData, null, 2)
  );
  
  return {
    files: performanceFiles,
    aiAnalysis: performanceAnalysis
  };
}

module.exports = {
  performPerformanceConsiderations
}; 