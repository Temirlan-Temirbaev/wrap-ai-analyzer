const fs = require('fs');
const path = require('path');
const mammoth = require('mammoth');

/**
 * Extract text content from a DOCX file
 * 
 * @param {string} filePath - Path to the DOCX file
 * @returns {Promise<string>} Extracted text content
 */
async function extractTextFromDocx(filePath) {
  try {
    // Verify file exists
    if (!fs.existsSync(filePath)) {
      throw new Error(`DOCX file not found at path: ${filePath}`);
    }
    
    // Verify it's a docx file
    if (!filePath.toLowerCase().endsWith('.docx')) {
      throw new Error('File is not a DOCX document');
    }
    
    // Extract text content using mammoth
    const result = await mammoth.extractRawText({ path: filePath });
    
    // Return the text content
    return result.value;
  } catch (error) {
    console.error(`Error extracting text from DOCX: ${error.message}`);
    throw error;
  }
}

module.exports = {
  extractTextFromDocx
}; 