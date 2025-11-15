/**
 * This file is deprecated and will be removed in a future version.
 * Use aiFileRecognition.js instead.
 */

/**
 * Helper to find additional files based on patterns
 */
function findAdditionalFiles(targetArray, fileContents, patterns, limit) {
  let count = 0;
  
  for (const file of Object.keys(fileContents)) {
    if (count >= limit) break;
    
    const matchesPattern = patterns.some(pattern => {
      if (pattern.startsWith('.')) {
        // It's a file extension
        return file.endsWith(pattern);
      } else {
        // It's a keyword
        return file.toLowerCase().includes(pattern.toLowerCase());
      }
    });
    
    if (matchesPattern && !targetArray.includes(file)) {
      targetArray.push(file);
      count++;
    }
  }
}

module.exports = {
  findAdditionalFiles
}; 