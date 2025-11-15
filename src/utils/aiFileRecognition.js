const { analyzeWithAI } = require('./ai');
const path = require('path');

/**
 * Use AI to identify key files in a project structure
 * @param {Object} projectStructure - The project structure object
 * @param {Object} fileContents - Object containing file contents
 * @param {string} fileType - Type of files to identify (e.g., 'dependency', 'architecture', 'security')
 * @returns {Promise<string[]>} - Array of file paths
 */
async function identifyFilesWithAI(projectStructure, fileContents, fileType) {
  // Create a prompt based on the file type
  const prompt = createPromptForFileType(fileType);
  
  // Prepare data for AI analysis
  const analysisData = {
    availableFiles: Object.keys(fileContents)
  };
  
  // Add simplified structure if available
  if (projectStructure) {
    analysisData.projectStructure = simplifyStructure(projectStructure);
  }
  
  // Get AI analysis
  const analysis = await analyzeWithAI(
    prompt,
    JSON.stringify(analysisData, null, 2)
  );
  
  // Parse the result to get file paths
  return parseAIResponse(analysis, Object.keys(fileContents));
}

/**
 * Simplify the project structure for AI analysis
 */
function simplifyStructure(structure, currentPath = '') {
  const result = {};
  
  for (const [name, info] of Object.entries(structure)) {
    const itemPath = currentPath ? `${currentPath}/${name}` : name;
    
    if (typeof info === 'object' && !info.extension) {
      // It's a directory
      result[name] = simplifyStructure(info, itemPath);
    } else {
      // It's a file
      result[name] = {
        path: itemPath,
        extension: info.extension
      };
    }
  }
  
  return result;
}

/**
 * Create a prompt based on the file type
 */
function createPromptForFileType(fileType) {
  const prompts = {
    dependency: `Identify all dependency management files in this project. 
    Look for package managers like npm, yarn, pip, maven, gradle, etc. 
    Return only the file paths that are most likely to contain dependency information.`,
    
    architecture: `Identify files that are important for understanding the architecture of this project.
    Look for configuration files, setup files, main entry points, routers, controllers, etc.
    Return only the file paths that are most likely to contain architectural information.`,
    
    codeQuality: `Identify representative code files for quality assessment.
    Look for core implementation files, complex logic, and files with diverse functionality.
    Return only the file paths that would be most useful for assessing code quality.`,
    
    performance: `Identify files that might contain performance-critical code.
    Look for API endpoints, database operations, data processing, algorithms, etc.
    Return only the file paths that are most likely to impact performance.`,
    
    security: `Identify security-sensitive files in this project.
    Look for authentication, authorization, user management, API keys, environment variables, etc.
    Return only the file paths that are most likely to contain security-sensitive code.`,
    
    testing: `Identify test files in this project.
    Look for files containing tests, test configurations, mocks, etc.
    Return only the file paths that are related to testing.`,
    
    general: `Identify the most important files in this project.
    Look for main entry points, configuration files, README files, etc.
    Return only the file paths that are most important for understanding the project.`
  };
  
  return prompts[fileType] || `Identify important files in this project related to ${fileType}.`;
}

/**
 * Parse the AI response to extract file paths
 */
function parseAIResponse(aiResponse, availableFiles) {
  // Try to extract a JSON array if the AI returned one
  try {
    const match = aiResponse.match(/\[[\s\S]*\]/);
    if (match) {
      const jsonArray = JSON.parse(match[0]);
      if (Array.isArray(jsonArray)) {
        // Filter to ensure only available files are included
        return jsonArray.filter(file => availableFiles.includes(file));
      }
    }
  } catch (error) {
    console.log('Could not parse AI response as JSON array, using fallback method');
  }
  
  // Fallback: Extract file paths mentioned in the text
  const files = [];
  for (const file of availableFiles) {
    if (aiResponse.includes(file)) {
      files.push(file);
    }
  }
  
  return files;
}

/**
 * Fallback function to identify files based on patterns when AI is not available or fails
 */
function identifyFilesByPatterns(fileContents, patterns) {
  const matchedFiles = [];
  
  for (const file of Object.keys(fileContents)) {
    const basename = path.basename(file);
    const extension = path.extname(file);
    
    const matchesPattern = patterns.some(pattern => {
      if (pattern.startsWith('.')) {
        // It's a file extension
        return file.endsWith(pattern);
      } else if (pattern.includes('*')) {
        // It's a glob pattern
        const regex = new RegExp(pattern.replace(/\*/g, '.*'));
        return regex.test(file);
      } else {
        // It's a keyword
        return file.toLowerCase().includes(pattern.toLowerCase()) || 
               basename.toLowerCase() === pattern.toLowerCase();
      }
    });
    
    if (matchesPattern) {
      matchedFiles.push(file);
    }
  }
  
  return matchedFiles;
}

module.exports = {
  identifyFilesWithAI,
  identifyFilesByPatterns
}; 