const { analyzeWithAI } = require('../utils/ai');

/**
 * Step 5: Feature Identification
 * Map main functionalities and features
 */
async function performFeatureIdentification(projectStructure, fileContents) {
  console.log('🔎 Step 5: Feature Identification');
  
  // Use AI to identify features based on code and structure
  const featureAnalysis = await analyzeWithAI(
    'Based on the project structure and code samples, identify the main features and functionalities of this application. Map user flows and business logic:',
    JSON.stringify({
      structure: projectStructure,
      keyFiles: fileContents
    }, null, 2)
  );
  
  return {
    aiAnalysis: featureAnalysis
  };
}

module.exports = {
  performFeatureIdentification
}; 