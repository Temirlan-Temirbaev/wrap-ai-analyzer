const fs = require('fs');
const path = require('path');
const { promisify } = require('util');
const rimraf = promisify(require('rimraf'));

// Path to temp directory
const TEMP_DIR = path.join(__dirname, '../../temp');

/**
 * Clean up the temp directory by removing all contents
 * but keeping the directory itself
 */
async function cleanupTempDirectory() {
  try {
    console.log(`Starting cleanup of temp directory: ${TEMP_DIR}`);
    
    // Check if temp directory exists
    if (!fs.existsSync(TEMP_DIR)) {
      console.log('Temp directory does not exist, creating it');
      fs.mkdirSync(TEMP_DIR, { recursive: true, mode: 0o755 });
      return;
    }
    
    // Get all files and directories in the temp directory
    const files = fs.readdirSync(TEMP_DIR);
    console.log(`Found ${files.length} items in temp directory`);
    
    // Delete each item
    let deletedCount = 0;
    for (const file of files) {
      const filePath = path.join(TEMP_DIR, file);
      
      try {
        // Use rimraf to handle both files and directories
        await rimraf(filePath);
        deletedCount++;
      } catch (error) {
        console.error(`Error deleting ${filePath}: ${error.message}`);
      }
    }
    
    console.log(`Cleanup completed. Deleted ${deletedCount} items from temp directory`);
    
    // Ensure proper permissions on the directory
    fs.chmodSync(TEMP_DIR, 0o755);
  } catch (error) {
    console.error(`Error during temp directory cleanup: ${error.message}`);
  }
}

module.exports = {
  cleanupTempDirectory
}; 