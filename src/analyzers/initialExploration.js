const fs = require('fs');
const path = require('path');
const { analyzeWithAI } = require('../utils/ai');
const { getAllFiles, readFileSafely } = require('../utils/file');

/**
 * Perform initial exploration of the codebase
 */
async function performInitialExploration(projectPath, ignoreDirs = []) {
  console.log('📂 Performing initial exploration...');
  
  try {
    // Get all files in the project
    console.log(`Getting files from ${projectPath}...`);
    const files = await getAllFiles(projectPath, ignoreDirs);
    console.log(`Found ${files.length} files in total`);
    
    // Create a structure representation
    console.log('Creating structure representation...');
    const structure = createStructureRepresentation(projectPath, files);
    
    // Get file contents for analysis
    const fileContents = {};
    const fileStats = {};
    
    // Limit to 30 files to avoid overwhelming the API and reduce processing time
    const MAX_FILES = 30;
    const MAX_FILE_SIZE = 100 * 1024; // 100KB
    
    // Filter files by extension and size
    const importantExtensions = ['.js', '.jsx', '.ts', '.tsx', '.py', '.java', '.go', '.rb', '.php', '.json', '.md'];
    
    // First prioritize important files
    const prioritizedFiles = files.filter(file => {
      const ext = path.extname(file).toLowerCase();
      return importantExtensions.includes(ext);
    });
    
    // Sort by importance (package.json, README.md, etc. first)
    const sortedFiles = prioritizedFiles.sort((a, b) => {
      const aName = path.basename(a).toLowerCase();
      const bName = path.basename(b).toLowerCase();
      
      // Most important files first
      const importantFiles = ['package.json', 'readme.md', 'main.js', 'index.js', 'app.js'];
      
      const aImportance = importantFiles.findIndex(f => aName === f);
      const bImportance = importantFiles.findIndex(f => bName === f);
      
      if (aImportance !== -1 && bImportance !== -1) {
        return aImportance - bImportance;
      } else if (aImportance !== -1) {
        return -1;
      } else if (bImportance !== -1) {
        return 1;
      }
      
      return 0;
    });
    
    // Take the top MAX_FILES files
    const filesToAnalyze = sortedFiles.slice(0, MAX_FILES);
    console.log(`Selected ${filesToAnalyze.length} files for analysis`);
    
    // Process files with error handling for each file
    for (const file of filesToAnalyze) {
      try {
        // Check if file exists and is not too large
        const stats = fs.statSync(file);
        
        if (stats.size > MAX_FILE_SIZE) {
          console.log(`Skipping large file: ${file} (${stats.size} bytes)`);
          continue;
        }
        
        const content = fs.readFileSync(file, 'utf8');
        const relativePath = path.relative(projectPath, file);
        fileContents[relativePath] = content;
        
        // Get file stats
        fileStats[relativePath] = {
          size: stats.size,
          lines: content.split('\n').length,
          lastModified: stats.mtime
        };
      } catch (error) {
        console.error(`Error reading file ${file}: ${error.message}`);
      }
    }
    
    console.log(`Successfully processed ${Object.keys(fileContents).length} files`);
    
    // Analyze the structure with AI
    console.log('Analyzing project structure with AI...');
    let structureDescription;
    try {
      structureDescription = await analyzeWithAI(
        'Analyze this project structure and provide a brief overview of what this project appears to be. Identify the main components, technologies used, and overall architecture based on the file structure.',
        JSON.stringify(structure, null, 2)
      );
    } catch (error) {
      console.error(`Error analyzing structure with AI: ${error.message}`);
      structureDescription = `Error analyzing structure: ${error.message}`;
    }
    
    // Create a fallback description in case AI fails
    const fallbackDescription = generateFallbackDescription(structure, fileContents);
    
    // Use AI description if it doesn't contain error messages, otherwise use fallback
    const finalDescription = structureDescription.includes('Error:') 
      ? fallbackDescription 
      : structureDescription;
    
    return {
      structure,
      fileStats,
      fileContents,
      description: finalDescription
    };
  } catch (error) {
    console.error(`Error in initial exploration: ${error.message}`);
    console.error(error.stack);
    
    // Return a minimal result to allow the process to continue
    return {
      structure: {},
      fileStats: {},
      fileContents: {},
      description: `Error during initial exploration: ${error.message}`
    };
  }
}

/**
 * Create a structure representation of the project
 */
function createStructureRepresentation(projectPath, files) {
  const structure = {};
  
  for (const file of files) {
    const relativePath = path.relative(projectPath, file);
    const parts = relativePath.split(path.sep);
    
    let current = structure;
    for (let i = 0; i < parts.length - 1; i++) {
      const part = parts[i];
      if (!current[part]) {
        current[part] = {};
      }
      current = current[part];
    }
    
    const fileName = parts[parts.length - 1];
    current[fileName] = 'file';
  }
  
  return structure;
}

/**
 * Generate a fallback description based on project structure
 */
function generateFallbackDescription(structure, fileContents) {
  // Detect common project types
  const hasPackageJson = Object.keys(fileContents).some(file => file.endsWith('package.json'));
  const hasPythonFiles = Object.keys(fileContents).some(file => file.endsWith('.py'));
  const hasJavaFiles = Object.keys(fileContents).some(file => file.endsWith('.java'));
  const hasGoFiles = Object.keys(fileContents).some(file => file.endsWith('.go'));
  const hasRubyFiles = Object.keys(fileContents).some(file => file.endsWith('.rb'));
  const hasPHPFiles = Object.keys(fileContents).some(file => file.endsWith('.php'));
  
  let projectType = 'unknown';
  if (hasPackageJson) {
    projectType = 'JavaScript/Node.js';
  } else if (hasPythonFiles) {
    projectType = 'Python';
  } else if (hasJavaFiles) {
    projectType = 'Java';
  } else if (hasGoFiles) {
    projectType = 'Go';
  } else if (hasRubyFiles) {
    projectType = 'Ruby';
  } else if (hasPHPFiles) {
    projectType = 'PHP';
  }
  
  // Count files by extension
  const extensionCounts = {};
  Object.keys(fileContents).forEach(file => {
    const ext = path.extname(file);
    if (ext) {
      extensionCounts[ext] = (extensionCounts[ext] || 0) + 1;
    }
  });
  
  // Format extension counts
  const extensionList = Object.entries(extensionCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([ext, count]) => `${ext}: ${count} files`)
    .join(', ');
  
  return `This appears to be a ${projectType} project with ${Object.keys(fileContents).length} files analyzed. 
The most common file types are: ${extensionList}.
A more detailed analysis could not be performed due to API limitations.`;
}

module.exports = {
  performInitialExploration
}; 