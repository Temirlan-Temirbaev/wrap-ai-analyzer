const { analyzeWithAI } = require('./ai');
const { saveJsonToFile } = require('./file');
const path = require('path');

/**
 * Generate the final analysis report
 */
async function generateReport(analysisResults) {
  console.log('📊 Generating final report...');
  
  const reportPrompt = `
    Generate a comprehensive code analysis report based on the following analysis results.
    Structure the report according to the 8 steps of code analysis:
    1. Initial Exploration
    2. Dependency Analysis
    3. Architecture Understanding
    4. Code Quality Assessment
    5. Feature Identification
    6. Performance Considerations
    7. Security Review
    8. Testing Approach
    
    For each section, provide key findings, strengths, areas for improvement, and actionable recommendations.
    Conclude with an overall assessment and prioritized next steps.
  `;
  
  const report = await analyzeWithAI(
    reportPrompt,
    JSON.stringify(analysisResults, null, 2)
  );
  
  return {
    summary: report,
    detailedResults: analysisResults
  };
}

/**
 * Save the report to a file and display summary
 */
function saveReport(report, outputPath = null) {
  // Output the report
  console.log('\n📝 CODE ANALYSIS REPORT');
  console.log('======================\n');
  console.log(report.summary);
  
  // Save the report to a file
  const reportPath = outputPath || path.join(process.cwd(), 'code-analysis-report.json');
  const success = saveJsonToFile(reportPath, report.detailedResults);
  
  if (success) {
    console.log(`\n✅ Detailed analysis saved to: ${reportPath}`);
  } else {
    console.error(`\n❌ Failed to save detailed analysis to: ${reportPath}`);
  }
  
  return reportPath;
}

module.exports = {
  generateReport,
  saveReport
}; 