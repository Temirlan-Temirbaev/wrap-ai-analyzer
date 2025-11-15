const { getOpenAIClient } = require('../utils/ai');

/**
 * Perform analysis of code against custom user expectations from a DOCX file
 * 
 * @param {string} projectPath - Path to the project directory
 * @param {object} fileContents - Object containing file contents
 * @param {string} expectationsText - Text content extracted from the DOCX file
 * @returns {object} Analysis results
 */
async function performCustomExpectationsAnalysis(projectPath, fileContents, expectationsText) {
  try {
    console.log('🔍 Starting Custom Expectations Analysis...');
    
    if (!expectationsText || expectationsText.trim() === '') {
      throw new Error('The expectations document is empty or could not be parsed');
    }
    
    // First, analyze the expectations document to extract criteria
    const openai = getOpenAIClient();
    if (!openai) {
      throw new Error('Failed to initialize OpenAI client - check your API key and configuration');
    }
    
    // Get the AI model from environment or fallback to a default
    const AI_MODEL = process.env.OPENAI_MODEL || "gpt-3.5-turbo";
    console.log(`Using AI model: ${AI_MODEL} for custom expectations analysis`);
    
    // Extract evaluation criteria from the expectations document
    try {
      console.log('Extracting evaluation criteria from expectations document...');
      const criteriaExtraction = await openai.chat.completions.create({
        model: AI_MODEL,
        temperature: 0.2,
        messages: [
          {
            role: "system",
            content: "You are an expert code reviewer and software architect. Extract specific evaluation criteria from the provided document. Organize these criteria into clear categories. Do not make up criteria not mentioned in the document."
          },
          {
            role: "user",
            content: `Please analyze this expectations document and extract the key evaluation criteria for code analysis:\n\n${expectationsText}`
          }
        ]
      });
      
      const extractedCriteria = criteriaExtraction.choices[0].message.content;
      console.log('Successfully extracted evaluation criteria');
      
      // Analyze the codebase against the extracted criteria
      console.log('Analyzing codebase against criteria...');
      const codebaseEvaluation = await openai.chat.completions.create({
        model: AI_MODEL,
        temperature: 0.2,
        messages: [
          {
            role: "system",
            content: "You are an expert code reviewer and software architect. Analyze the provided codebase against specific evaluation criteria. Provide objective assessments with specific examples from the code."
          },
          {
            role: "user",
            content: `I need you to analyze this codebase against the following evaluation criteria:\n\n${extractedCriteria}\n\nHere are the key files from the codebase:\n\n${formatFileContentsForAnalysis(fileContents)}`
          }
        ]
      });
      
      const evaluationResults = codebaseEvaluation.choices[0].message.content;
      console.log('Successfully analyzed codebase against criteria');
      
      // Generate a comparison summary
      console.log('Generating comparison summary...');
      const comparisonSummary = await openai.chat.completions.create({
        model: AI_MODEL,
        temperature: 0.2,
        messages: [
          {
            role: "system",
            content: "You are an expert code reviewer and software architect. Create a concise summary comparing how well a codebase meets specified criteria."
          },
          {
            role: "user",
            content: `Based on this detailed evaluation:\n\n${evaluationResults}\n\nCreate a concise summary of how well the codebase meets the criteria. Include specific strengths and areas for improvement.`
          }
        ]
      });
      
      console.log('Custom expectations analysis completed successfully');
      return {
        extractedCriteria,
        evaluationResults,
        comparisonSummary: comparisonSummary.choices[0].message.content
      };
    } catch (aiError) {
      console.error(`Error in AI processing: ${aiError.message}`);
      throw new Error(`AI processing failed: ${aiError.message}`);
    }
  } catch (error) {
    console.error(`Error in Custom Expectations Analysis: ${error.message}`);
    console.error(error.stack);
    return {
      error: error.message,
      description: 'Error occurred during custom expectations analysis'
    };
  }
}

/**
 * Format file contents for analysis
 * 
 * @param {object} fileContents - Object containing file contents
 * @returns {string} Formatted file contents
 */
function formatFileContentsForAnalysis(fileContents) {
  let formattedContents = '';
  
  // Get the top-level files and directories
  const topLevel = new Set();
  for (const filePath in fileContents) {
    const parts = filePath.split('/');
    if (parts.length > 0) {
      topLevel.add(parts[0]);
    }
  }
  
  // Format each file with its path and content
  for (const filePath in fileContents) {
    // Skip node_modules, .git, etc.
    if (filePath.includes('node_modules/') || 
        filePath.includes('.git/') ||
        filePath.includes('package-lock.json')) {
      continue;
    }
    
    formattedContents += `\n--- ${filePath} ---\n${fileContents[filePath]}\n\n`;
  }
  
  return formattedContents;
}

module.exports = {
  performCustomExpectationsAnalysis
}; 