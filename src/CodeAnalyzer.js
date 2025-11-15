const { performInitialExploration } = require('./analyzers/initialExploration');
const { performDependencyAnalysis } = require('./analyzers/dependencyAnalysis');
const { performArchitectureUnderstanding } = require('./analyzers/architectureUnderstanding');
const { performCodeQualityAssessment } = require('./analyzers/codeQualityAssessment');
const { performFeatureIdentification } = require('./analyzers/featureIdentification');
const { performPerformanceConsiderations } = require('./analyzers/performanceConsiderations');
const { performSecurityReview } = require('./analyzers/securityReview');
const { performTestingApproach } = require('./analyzers/testingApproach');
const { performCustomExpectationsAnalysis } = require('./analyzers/customExpectationsAnalysis');
const { generateReport, saveReport } = require('./utils/reportGenerator');

/**
 * Code Analyzer - Performs an 8-step analysis of a codebase using AI
 */
class CodeAnalyzer {
  constructor(projectPath) {
    this.projectPath = projectPath;
    this.analysisResults = {
      initialExploration: {},
      dependencyAnalysis: {},
      architectureUnderstanding: {},
      codeQualityAssessment: {},
      featureIdentification: {},
      performanceConsiderations: {},
      securityReview: {},
      testingApproach: {},
      customExpectationsAnalysis: {},
    };
    this.ignoreDirs = ['node_modules', '.git', 'dist', 'build', '.next', 'out'];
    this.fileContents = {};
  }

  /**
   * Run the complete analysis
   */
  async analyzeProject() {
    console.log('🔍 Starting code analysis...');
    
    // Step 1: Initial Exploration
    await this.performInitialExploration();
    
    // Step 2: Dependency Analysis
    await this.performDependencyAnalysis();
    
    // Step 3: Architecture Understanding
    await this.performArchitectureUnderstanding();
    
    // Step 4: Code Quality Assessment
    await this.performCodeQualityAssessment();
    
    // Step 5: Feature Identification
    await this.performFeatureIdentification();
    
    // Step 6: Performance Considerations
    await this.performPerformanceConsiderations();
    
    // Step 7: Security Review
    await this.performSecurityReview();
    
    // Step 8: Testing Approach
    await this.performTestingApproach();
    
    // Generate final report
    return this.generateReport();
  }

  /**
   * Run only specific steps of the analysis
   */
  async analyzeProjectSteps(steps) {
    console.log('🔍 Starting selective code analysis...');
    
    const stepFunctions = {
      initialExploration: this.performInitialExploration.bind(this),
      dependencyAnalysis: this.performDependencyAnalysis.bind(this),
      architectureUnderstanding: this.performArchitectureUnderstanding.bind(this),
      codeQualityAssessment: this.performCodeQualityAssessment.bind(this),
      featureIdentification: this.performFeatureIdentification.bind(this),
      performanceConsiderations: this.performPerformanceConsiderations.bind(this),
      securityReview: this.performSecurityReview.bind(this),
      testingApproach: this.performTestingApproach.bind(this)
    };
    
    // Always run initial exploration first if not explicitly included
    if (!steps.includes('initialExploration')) {
      await this.performInitialExploration();
    }
    
    // Run the requested steps
    for (const step of steps) {
      if (stepFunctions[step]) {
        await stepFunctions[step]();
      } else {
        console.warn(`⚠️ Unknown analysis step: ${step}`);
      }
    }
    
    // Generate report
    return this.generateReport();
  }

  /**
   * Step 1: Initial Exploration
   */
  async performInitialExploration() {
    try {
      console.log('📂 Step 1: Initial Exploration');
      const results = await performInitialExploration(this.projectPath, this.ignoreDirs);
      this.analysisResults.initialExploration = results;
      this.fileContents = results.fileContents;
      return results;
    } catch (error) {
      console.error(`Error in Initial Exploration: ${error.message}`);
      this.analysisResults.initialExploration = {
        error: error.message,
        description: 'Error occurred during initial exploration'
      };
      return this.analysisResults.initialExploration;
    }
  }

  /**
   * Step 2: Dependency Analysis
   */
  async performDependencyAnalysis() {
    try {
      console.log('📦 Step 2: Dependency Analysis');
      const results = await performDependencyAnalysis(this.projectPath, this.fileContents);
      this.analysisResults.dependencyAnalysis = results;
      return results;
    } catch (error) {
      console.error(`Error in Dependency Analysis: ${error.message}`);
      this.analysisResults.dependencyAnalysis = {
        error: error.message,
        description: 'Error occurred during dependency analysis'
      };
      return this.analysisResults.dependencyAnalysis;
    }
  }

  /**
   * Step 3: Architecture Understanding
   */
  async performArchitectureUnderstanding() {
    try {
      console.log('🏗️ Step 3: Architecture Understanding');
      const results = await performArchitectureUnderstanding(this.projectPath, this.fileContents);
      this.analysisResults.architectureUnderstanding = results;
      return results;
    } catch (error) {
      console.error(`Error in Architecture Understanding: ${error.message}`);
      this.analysisResults.architectureUnderstanding = {
        error: error.message,
        description: 'Error occurred during architecture understanding'
      };
      return this.analysisResults.architectureUnderstanding;
    }
  }

  /**
   * Step 4: Code Quality Assessment
   */
  async performCodeQualityAssessment() {
    try {
      console.log('🔍 Step 4: Code Quality Assessment');
      const results = await performCodeQualityAssessment(this.projectPath, this.fileContents);
      this.analysisResults.codeQualityAssessment = results;
      return results;
    } catch (error) {
      console.error(`Error in Code Quality Assessment: ${error.message}`);
      this.analysisResults.codeQualityAssessment = {
        error: error.message,
        description: 'Error occurred during code quality assessment'
      };
      return this.analysisResults.codeQualityAssessment;
    }
  }

  /**
   * Step 5: Feature Identification
   */
  async performFeatureIdentification() {
    try {
      console.log('🔎 Step 5: Feature Identification');
      const results = await performFeatureIdentification(
        this.analysisResults.initialExploration.structure,
        this.fileContents
      );
      this.analysisResults.featureIdentification = results;
      return results;
    } catch (error) {
      console.error(`Error in Feature Identification: ${error.message}`);
      this.analysisResults.featureIdentification = {
        error: error.message,
        description: 'Error occurred during feature identification'
      };
      return this.analysisResults.featureIdentification;
    }
  }

  /**
   * Step 6: Performance Considerations
   */
  async performPerformanceConsiderations() {
    try {
      console.log('⚡ Step 6: Performance Considerations');
      const results = await performPerformanceConsiderations(this.projectPath, this.fileContents);
      this.analysisResults.performanceConsiderations = results;
      return results;
    } catch (error) {
      console.error(`Error in Performance Considerations: ${error.message}`);
      this.analysisResults.performanceConsiderations = {
        error: error.message,
        description: 'Error occurred during performance considerations'
      };
      return this.analysisResults.performanceConsiderations;
    }
  }

  /**
   * Step 7: Security Review
   */
  async performSecurityReview() {
    try {
      console.log('🔒 Step 7: Security Review');
      const results = await performSecurityReview(this.projectPath, this.fileContents);
      this.analysisResults.securityReview = results;
      return results;
    } catch (error) {
      console.error(`Error in Security Review: ${error.message}`);
      this.analysisResults.securityReview = {
        error: error.message,
        description: 'Error occurred during security review'
      };
      return this.analysisResults.securityReview;
    }
  }

  /**
   * Step 8: Testing Approach
   */
  async performTestingApproach() {
    try {
      console.log('🧪 Step 8: Testing Approach');
      let packageJson = '{}';
      if (this.analysisResults.dependencyAnalysis.content && 
          this.analysisResults.dependencyAnalysis.content['package.json']) {
        packageJson = this.analysisResults.dependencyAnalysis.content['package.json'];
      }
      
      const results = await performTestingApproach(this.projectPath, this.fileContents, packageJson);
      this.analysisResults.testingApproach = results;
      return results;
    } catch (error) {
      console.error(`Error in Testing Approach: ${error.message}`);
      this.analysisResults.testingApproach = {
        error: error.message,
        description: 'Error occurred during testing approach analysis'
      };
      return this.analysisResults.testingApproach;
    }
  }

  /**
   * Run custom expectations analysis
   */
  async performCustomExpectationsAnalysis(expectationsText) {
    try {
      console.log('📝 Custom Expectations Analysis');
      
      // Make sure we have file contents
      if (Object.keys(this.fileContents).length === 0) {
        await this.performInitialExploration();
      }
      
      const results = await performCustomExpectationsAnalysis(
        this.projectPath, 
        this.fileContents,
        expectationsText
      );
      
      this.analysisResults.customExpectationsAnalysis = results;
      return results;
    } catch (error) {
      console.error(`Error in Custom Expectations Analysis: ${error.message}`);
      this.analysisResults.customExpectationsAnalysis = {
        error: error.message,
        description: 'Error occurred during custom expectations analysis'
      };
      return this.analysisResults.customExpectationsAnalysis;
    }
  }

  /**
   * Generate the final analysis report
   */
  async generateReport() {
    try {
      console.log('📊 Generating final report');
      return generateReport(this.analysisResults);
    } catch (error) {
      console.error(`Error generating report: ${error.message}`);
      saveReport(this.analysisResults, `temp/report-${Math.random().toString(36).substring(2, 15)}.json`);
      return {
        summary: `Error generating report: ${error.message}`,
        detailedResults: this.analysisResults
      };
    }
  }

  /**
   * Save the report to a file
   */
  saveReport(report, outputPath = null) {
    return saveReport(report, outputPath);
  }
}

module.exports = CodeAnalyzer; 