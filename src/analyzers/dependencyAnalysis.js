const path = require('path');
const { readFileSafely } = require('../utils/file');
const { analyzeWithAI } = require('../utils/ai');
const { identifyFilesWithAI, identifyFilesByPatterns } = require('../utils/aiFileRecognition');

/**
 * Step 2: Dependency Analysis
 * Review package management files and identify frameworks/libraries
 */
async function performDependencyAnalysis(projectPath, fileContents) {
  console.log('📦 Step 2: Dependency Analysis');
  
  // Find dependency files using AI
  let dependencyFiles = [];
  
  try {
    // Try to identify dependency files using AI
    dependencyFiles = await identifyFilesWithAI(null, fileContents, 'dependency');
  } catch (error) {
    console.warn('⚠️ AI-based dependency file identification failed, using pattern-based identification');
    console.error(error);
  }
  
  // If AI identification failed or found no files, fall back to pattern-based identification
  if (dependencyFiles.length === 0) {
    const patterns = [
      'package.json', 'package-lock.json', 'yarn.lock',
      'requirements.txt', 'Pipfile', 'Pipfile.lock',
      'pom.xml', 'build.gradle', 'Gemfile', 'Gemfile.lock',
      'go.mod', 'go.sum', 'Cargo.toml'
    ];
    
    dependencyFiles = identifyFilesByPatterns(fileContents, patterns);
  }
  
  // Read and parse dependency files
  const dependencies = {};
  for (const file of dependencyFiles) {
    const content = readFileSafely(path.join(projectPath, file));
    dependencies[file] = content;
  }
  
  // Use AI to analyze dependencies
  const dependencyAnalysis = await analyzeWithAI(
    'Analyze these dependency files and identify the main frameworks, libraries, and their versions. Also identify any potential issues or outdated dependencies:',
    JSON.stringify(dependencies, null, 2)
  );
  
  return {
    files: dependencyFiles,
    content: dependencies,
    aiAnalysis: dependencyAnalysis
  };
}

module.exports = {
  performDependencyAnalysis
}; 