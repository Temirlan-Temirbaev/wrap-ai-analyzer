const fs = require('fs');
const path = require('path');
const { promisify } = require('util');

// Promisify fs functions
const readdir = promisify(fs.readdir);
const stat = promisify(fs.stat);
const readFile = promisify(fs.readFile);

/**
 * Get all files in a directory recursively
 */
async function getAllFiles(dir, ignoreDirs = [], maxFiles = 1000) {
  try {
    console.log(`Scanning directory: ${dir}`);
    const files = [];
    let entries;
    
    try {
      entries = await readdir(dir, { withFileTypes: true });
    } catch (error) {
      console.error(`Error reading directory ${dir}: ${error.message}`);
      return [];
    }
    
    // Process directories first, then files
    const directories = [];
    
    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);
      
      // Skip ignored directories and files
      if (ignoreDirs.some(ignoreDir => 
        entry.name === ignoreDir || 
        fullPath.includes(`/${ignoreDir}/`) || 
        fullPath.includes(`\\${ignoreDir}\\`) ||
        entry.name.startsWith('.')  // Skip hidden files/directories
      )) {
        continue;
      }
      
      try {
        const stats = await stat(fullPath);
        
        if (stats.isDirectory()) {
          directories.push(fullPath);
        } else if (stats.isFile()) {
          // Skip files that are too large (>10MB)
          if (stats.size > 10 * 1024 * 1024) {
            console.log(`Skipping large file: ${fullPath} (${stats.size} bytes)`);
            continue;
          }
          
          files.push(fullPath);
          
          // Stop if we've reached the maximum number of files
          if (files.length >= maxFiles) {
            console.log(`Reached maximum file limit (${maxFiles}). Stopping scan.`);
            return files;
          }
        }
      } catch (error) {
        console.error(`Error accessing ${fullPath}: ${error.message}`);
      }
    }
    
    // Process subdirectories (breadth-first to get more diverse files)
    for (const subDir of directories) {
      if (files.length >= maxFiles) {
        break;
      }
      
      const subFiles = await getAllFiles(subDir, ignoreDirs, maxFiles - files.length);
      files.push(...subFiles);
      
      // Stop if we've reached the maximum number of files
      if (files.length >= maxFiles) {
        console.log(`Reached maximum file limit (${maxFiles}). Stopping scan.`);
        break;
      }
    }
    
    return files;
  } catch (error) {
    console.error(`Error in getAllFiles for ${dir}: ${error.message}`);
    console.error(error.stack);
    return [];
  }
}

/**
 * Read a file safely, returning empty string if it fails
 */
async function readFileSafely(filePath) {
  try {
    return await readFile(filePath, 'utf8');
  } catch (error) {
    console.error(`Error reading file ${filePath}: ${error.message}`);
    return '';
  }
}

/**
 * Check if a file is binary
 */
function isBinaryFile(filePath) {
  const binaryExtensions = [
    '.jpg', '.jpeg', '.png', '.gif', '.bmp', '.ico', '.svg',
    '.pdf', '.doc', '.docx', '.ppt', '.pptx', '.xls', '.xlsx',
    '.zip', '.tar', '.gz', '.rar', '.7z',
    '.exe', '.dll', '.so', '.dylib',
    '.ttf', '.otf', '.woff', '.woff2',
    '.mp3', '.mp4', '.avi', '.mov', '.flv',
    '.o', '.pyc', '.class'
  ];
  
  const ext = path.extname(filePath).toLowerCase();
  return binaryExtensions.includes(ext);
}

/**
 * Get file size in human-readable format
 */
function getHumanReadableSize(size) {
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  let unitIndex = 0;
  
  while (size >= 1024 && unitIndex < units.length - 1) {
    size /= 1024;
    unitIndex++;
  }
  
  return `${size.toFixed(1)} ${units[unitIndex]}`;
}

module.exports = {
  getAllFiles,
  readFileSafely,
  isBinaryFile,
  getHumanReadableSize
}; 