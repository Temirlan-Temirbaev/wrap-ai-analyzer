const fs = require('fs');
const path = require('path');
const { promisify } = require('util');
const simpleGit = require('simple-git');
const axios = require('axios');
const CodeAnalyzer = require('../../CodeAnalyzer');
const WebSocket = require('ws');
const { v4: uuidv4 } = require('uuid');

// Temporary directory for cloning repositories
const TEMP_DIR = path.join(__dirname, '../../../temp');

// Ensure temp directory exists with proper permissions
if (!fs.existsSync(TEMP_DIR)) {
  try {
    fs.mkdirSync(TEMP_DIR, { recursive: true, mode: 0o755 });
    console.log(`Created temp directory at ${TEMP_DIR} with full permissions`);
  } catch (error) {
    console.error(`Error creating temp directory: ${error.message}`);
  }
} else {
  // Ensure proper permissions on existing directory
  try {
    fs.chmodSync(TEMP_DIR, 0o755);
    console.log(`Updated permissions on temp directory at ${TEMP_DIR}`);
  } catch (error) {
    console.error(`Error updating temp directory permissions: ${error.message}`);
  }
}

// Store active connections
const connections = new Map();

/**
 * Clean up function to remove cloned repositories
 */
const cleanupRepo = async (repoPath) => {
  try {
    const rmdir = promisify(fs.rm);
    await rmdir(repoPath, { recursive: true, force: true });
    console.log(`Cleaned up repository at ${repoPath}`);
  } catch (error) {
    console.error(`Error cleaning up repository: ${error.message}`);
  }
};

/**
 * Function to clone a GitHub repository
 */
const cloneRepository = async (githubUrl) => {
  const urlParts = githubUrl.split('/');
  const repoName = urlParts[urlParts.length - 1].replace('.git', '');
  const repoPath = path.join(TEMP_DIR, repoName + '_' + Date.now());
  
  try {
    const git = simpleGit();
    console.log(`Cloning repository from ${githubUrl} to ${repoPath}...`);
    
    const clonePromise = git.clone(githubUrl, repoPath);
    const timeoutPromise = new Promise((_, reject) => 
      setTimeout(() => reject(new Error('Repository clone timed out')), 120000)
    );
    
    await Promise.race([clonePromise, timeoutPromise]);
    
    console.log('Repository cloned successfully');
    return repoPath;
  } catch (error) {
    console.error(`Error cloning repository: ${error.message}`);
    try {
      if (fs.existsSync(repoPath)) {
        await cleanupRepo(repoPath);
      }
    } catch (cleanupError) {
      console.error(`Error during cleanup after failed clone: ${cleanupError.message}`);
    }
    throw new Error(`Failed to clone repository: ${error.message}`);
  }
};

/**
 * Function to validate GitHub URL
 */
const isValidGithubUrl = (url) => {
  if (!url) return false;
  
  try {
    new URL(url);
  } catch (e) {
    return false;
  }
  
  const githubUrlPattern = /^https?:\/\/(www\.)?github\.com\/[\w-]+\/[\w.-]+(\/?|\.git)?$/;
  return githubUrlPattern.test(url);
};

/**
 * Function to check if repository exists and is accessible
 */
const checkRepositoryAccess = async (githubUrl) => {
  try {
    const apiUrl = githubUrl
      .replace('github.com', 'api.github.com/repos')
      .replace(/\.git$/, '');
    
    const response = await axios.get(apiUrl, { timeout: 5000 });
    return response.status === 200;
  } catch (error) {
    console.error(`Error checking repository access: ${error.message}`);
    return false;
  }
};

/**
 * Validate authentication token with external service
 */
async function validateAuthToken(token) {
  try {
    const response = await axios.get(process.env.AUTH_CHECK_URL || 'http://localhost:3001/check-login', {
      headers: {
        'Authorization': `Bearer ${token}`
      }
    });

    console.log(JSON.stringify(response.data, null, 2));
    
    
    if (response.status !== 200) {
      throw new Error('Authentication failed');
    }
    
    const data = response.data;
    
    if (!data.role || !['admin', 'organizer'].includes(data.role)) {
      throw new Error('Insufficient permissions');
    }
    
    return {
      isValid: true,
      role: data.role
    };
  } catch (error) {
    console.error('Auth validation error:', error);
    return {
      isValid: false,
      error: error.message
    };
  }
}

/**
 * Handle analyze request via WebSocket
 */
const handleAnalyzeRequest = async (ws, data, clientId) => {
  const sendMessage = (type, payload) => {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type, ...payload }));
    }
  };
  
  try {
    console.log(data.auth_token);
    
    // Validate auth token for each analysis request
    const authResult = await validateAuthToken(data.auth_token);
    
    if (!authResult.isValid) {
      throw new Error(`Authentication failed: ${authResult.error}`);
    }
    
    const github_url = data.github_url;
    
    if (!github_url) {
      throw new Error('GitHub URL is required');
    }
    
    if (!isValidGithubUrl(github_url)) {
      throw new Error('Invalid GitHub URL format');
    }
    
    // Send initial status
    sendMessage('status', {
      status: 'started',
      message: 'Starting analysis...'
    });
    
    // Check if repository exists and is accessible
    sendMessage('status', { status: 'progress', step: 'repository_check', message: 'Checking repository access...' });
    
    const isAccessible = await checkRepositoryAccess(github_url);
    if (!isAccessible) {
      throw new Error('Repository not found or not accessible');
    }
    
    sendMessage('status', { status: 'progress', step: 'repository_check', message: 'Repository is accessible' });
    
    let repoPath = null;
    
    try {
      // Clone the repository
      sendMessage('status', { status: 'progress', step: 'cloning', message: 'Cloning repository...' });
      repoPath = await cloneRepository(github_url);
      sendMessage('status', { status: 'progress', step: 'cloned', message: 'Repository cloned successfully' });
      
      // Create analyzer instance
      const analyzer = new CodeAnalyzer(repoPath);
      
      // Define analysis steps
      const analysisSteps = [
        { name: 'initialExploration', displayName: 'Initial Exploration' },
        { name: 'dependencyAnalysis', displayName: 'Dependency Analysis' },
        { name: 'architectureUnderstanding', displayName: 'Architecture Understanding' },
        { name: 'codeQualityAssessment', displayName: 'Code Quality Assessment' },
        { name: 'featureIdentification', displayName: 'Feature Identification' },
        { name: 'performanceConsiderations', displayName: 'Performance Considerations' },
        { name: 'securityReview', displayName: 'Security Review' },
        { name: 'testingApproach', displayName: 'Testing Approach' }
      ];
      
      // Run each step individually with progress updates
      sendMessage('status', { status: 'progress', step: 'analysis_started', message: 'Starting code analysis...' });
      
      // First run initial exploration to get file contents
      sendMessage('status', { 
        status: 'progress', 
        step: 'step_started', 
        stepName: 'initialExploration',
        message: 'Performing initial exploration...' 
      });
      
      try {
        // Set a timeout for the initial exploration
        const explorationPromise = analyzer.performInitialExploration();
        const timeoutPromise = new Promise((_, reject) => 
          setTimeout(() => reject(new Error('Initial exploration timed out after 2 minutes')), 120000)
        );
        
        await Promise.race([explorationPromise, timeoutPromise]);
        
        sendMessage('status', { 
          status: 'progress', 
          step: 'step_completed', 
          stepName: 'initialExploration',
          message: 'Initial exploration completed' 
        });
      } catch (error) {
        console.error(`Error in initial exploration: ${error.message}`);
        sendMessage('status', { 
          status: 'progress', 
          step: 'step_error', 
          stepName: 'initialExploration',
          message: `Error in initial exploration: ${error.message}` 
        });
        
        // Try to continue with other steps despite the error
        sendMessage('status', {
          status: 'progress',
          step: 'recovery',
          message: 'Attempting to continue analysis with limited data...'
        });
      }
      
      // Run remaining steps
      for (let i = 1; i < analysisSteps.length; i++) {
        const step = analysisSteps[i];
        
        sendMessage('status', { 
          status: 'progress', 
          step: 'step_started', 
          stepName: step.name,
          message: `Performing ${step.displayName}...` 
        });
        
        try {
          // Set a timeout for each step
          const stepPromise = analyzer[`perform${step.displayName.replace(/\s/g, '')}`]();
          const timeoutPromise = new Promise((_, reject) => 
            setTimeout(() => reject(new Error(`${step.displayName} timed out after 60 seconds`)), 60000)
          );
          
          await Promise.race([stepPromise, timeoutPromise]);
          
          sendMessage('status', { 
            status: 'progress', 
            step: 'step_completed', 
            stepName: step.name,
            message: `${step.displayName} completed` 
          });
        } catch (stepError) {
          console.error(`Error in ${step.displayName}: ${stepError.message}`);
          sendMessage('status', { 
            status: 'progress', 
            step: 'step_error', 
            stepName: step.name,
            message: `Error in ${step.displayName}: ${stepError.message}` 
          });
          // Continue with next step despite error
        }
      }
      
      // Generate final report
      sendMessage('status', { 
        status: 'progress', 
        step: 'generating_report',
        message: 'Generating final report...' 
      });
      
      const report = await analyzer.generateReport();
      
      if (!report || !report.summary) {
        throw new Error('Analysis completed but no report was generated');
      }
      
      // Send final result
      sendMessage('result', {
        status: 'completed',
        success: true,
        repository: github_url,
        report: report.summary,
        detailed_results: report.detailedResults
      });
    } catch (error) {
      console.error(`Error analyzing repository: ${error.message}`);
      console.error(error.stack);
      
      // Send error response
      sendMessage('error', {
        error: 'Failed to analyze repository', 
        message: error.message,
        stack: process.env.NODE_ENV === 'production' ? undefined : error.stack
      });
    } finally {
      // Clean up the cloned repository
      if (repoPath) {
        try {
          await cleanupRepo(repoPath);
        } catch (cleanupError) {
          console.error(`Error cleaning up repository: ${cleanupError.message}`);
        }
      }
      
      // Send completion message
      sendMessage('status', { status: 'finished', message: 'Analysis process finished' });
    }
  } catch (error) {
    console.error('Analysis error:', error);
    sendMessage('error', {
      error: error.message || 'An error occurred during analysis'
    });
  }
};

/**
 * Handle analyze request with custom expectations via WebSocket
 */
const handleAnalyzeWithExpectationsRequest = async (ws, data, clientId) => {
  const sendMessage = (type, payload) => {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type, ...payload }));
    }
  };
  
  // Temporary file path for potential DOCX file
  let tempFilePath = null;
  
  try {
    // Validate auth token for each analysis request
    const authResult = await validateAuthToken(data.auth_token);
    
    if (!authResult.isValid) {
      throw new Error(`Authentication failed: ${authResult.error}`);
    }
    
    const github_url = data.github_url;
    let expectations_text;
    
    // Check if we received base64 content or plain text
    if (data.expectations_content) {
      try {
        // Decode base64 content
        const decodedContent = Buffer.from(data.expectations_content, 'base64');
        
        sendMessage('status', { 
          status: 'progress', 
          step: 'processing_file', 
          message: 'Processing uploaded file...' 
        });
        
        // Check if it seems like a DOCX file (extremely basic check)
        const isDocxFile = data.expectations_text.toLowerCase().endsWith('.docx');
        
        if (isDocxFile) {
          // Import mammoth only when needed
          const mammoth = require('mammoth');
          const fs = require('fs');
          const path = require('path');
          
          // Save the file to temp directory
          const uniqueId = Date.now().toString();
          const fileName = `expectations_${uniqueId}.docx`;
          const uploadDir = path.join(TEMP_DIR, 'uploads');
          
          // Ensure upload directory exists
          if (!fs.existsSync(uploadDir)) {
            fs.mkdirSync(uploadDir, { recursive: true });
          }
          
          tempFilePath = path.join(uploadDir, fileName);
          
          // Write the file
          fs.writeFileSync(tempFilePath, decodedContent);
          
          // Extract text using mammoth
          const extractResult = await mammoth.extractRawText({ path: tempFilePath });
          expectations_text = extractResult.value || '';
          
          if (!expectations_text.trim()) {
            console.warn('Extracted text from DOCX is empty or only whitespace');
            expectations_text = `No readable text found in document: ${data.expectations_text}\n\nPlease analyze the codebase for standard best practices, code quality, architecture, and performance.`;
          }
          
          sendMessage('status', { 
            status: 'progress', 
            step: 'file_processed', 
            message: 'Document processed successfully' 
          });
        } else {
          // Treat as plain text
          expectations_text = decodedContent.toString('utf-8');
        }
        
        console.log(`Processed document: ${data.expectations_text || 'unnamed file'}`);
      } catch (fileError) {
        console.error('Error processing file:', fileError);
        expectations_text = `Error processing document: ${fileError.message}\n\nPlease analyze the codebase for standard best practices, code quality, architecture, and performance.`;
      }
    } else if (data.expectations_text) {
      expectations_text = data.expectations_text;
      console.log('Using provided expectations text directly');
    } else {
      throw new Error('Expectations content is required');
    }
    
    if (!github_url) {
      throw new Error('GitHub URL is required');
    }
    
    if (!expectations_text) {
      throw new Error('Expectations text is required');
    }
    
    if (!isValidGithubUrl(github_url)) {
      throw new Error('Invalid GitHub URL format');
    }
    
    // Send initial status
    sendMessage('status', {
      status: 'started',
      message: 'Starting analysis with custom expectations...'
    });
    
    // Check if repository exists and is accessible
    sendMessage('status', { 
      status: 'progress', 
      step: 'repository_check', 
      message: 'Checking repository access...' 
    });
    
    const isAccessible = await checkRepositoryAccess(github_url);
    if (!isAccessible) {
      throw new Error('Repository not found or not accessible');
    }
    
    sendMessage('status', { 
      status: 'progress', 
      step: 'repository_check', 
      message: 'Repository is accessible' 
    });
    
    let repoPath = null;
    
    try {
      // Clone the repository
      sendMessage('status', { 
        status: 'progress', 
        step: 'cloning', 
        message: 'Cloning repository...' 
      });
      
      repoPath = await cloneRepository(github_url);
      
      sendMessage('status', { 
        status: 'progress', 
        step: 'cloned', 
        message: 'Repository cloned successfully' 
      });
      
      // Create analyzer instance
      const analyzer = new CodeAnalyzer(repoPath);
      
      // First run initial exploration to get file contents
      sendMessage('status', { 
        status: 'progress', 
        step: 'initial_exploration', 
        message: 'Performing initial exploration...' 
      });
      
      await analyzer.performInitialExploration();
      
      sendMessage('status', { 
        status: 'progress', 
        step: 'custom_expectations', 
        message: 'Analyzing against custom expectations...' 
      });
      
      // Run custom expectations analysis
      const results = await analyzer.performCustomExpectationsAnalysis(expectations_text);
      
      // Send final result
      sendMessage('result', {
        status: 'completed',
        success: true,
        repository: github_url,
        custom_analysis: results
      });
    } catch (error) {
      console.error(`Error in analysis: ${error.message}`);
      sendMessage('error', {
        error: `Analysis failed: ${error.message}`
      });
    } finally {
      // Clean up repository
      if (repoPath) {
        try {
          await cleanupRepo(repoPath);
        } catch (cleanupError) {
          console.error(`Error cleaning up repository: ${cleanupError.message}`);
        }
      }
      
      // Clean up temp file if created
      if (tempFilePath && fs.existsSync(tempFilePath)) {
        try {
          fs.unlinkSync(tempFilePath);
          console.log(`Temporary file removed: ${tempFilePath}`);
        } catch (unlinkError) {
          console.error(`Error removing temporary file: ${unlinkError.message}`);
        }
      }
    }
  } catch (error) {
    console.error(`WebSocket error: ${error.message}`);
    
    // Clean up temp file if created
    if (tempFilePath && fs.existsSync(tempFilePath)) {
      try {
        fs.unlinkSync(tempFilePath);
      } catch (unlinkError) {
        console.error(`Error removing temporary file: ${unlinkError.message}`);
      }
    }
    
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({
        type: 'error',
        error: error.message
      }));
    }
  }
};

/**
 * Handle WebSocket messages
 */
async function handleMessage(ws, message, clientId) {
  try {
    const data = message;
    
    const connection = connections.get(clientId);
    
    // Handle authentication message
    if (data.type === 'authenticate') {
      console.log(data.auth_token);
      
      const authResult = await validateAuthToken(data.auth_token);
      
      if (!authResult.isValid) {
        ws.send(JSON.stringify({
          type: 'error',
          error: `Authentication failed: ${authResult.error}`
        }));
        ws.close();
        return;
      }
      
      // Update connection with auth info
      connections.set(clientId, {
        ...connection,
        isAuthenticated: true,
        role: authResult.role,
        userId: authResult.userId
      });
      
      ws.send(JSON.stringify({
        type: 'authenticated',
        role: authResult.role
      }));
      return;
    }
    
    // Check authentication for other message types
    if (!connection.isAuthenticated) {
      ws.send(JSON.stringify({
        type: 'error',
        error: 'Not authenticated'
      }));
      return;
    }
    
    // Handle other message types
    switch (data.type) {
      case 'analyze':
        await handleAnalyzeRequest(ws, data, clientId);
        break;
        
      case 'analyze_with_expectations':
        await handleAnalyzeWithExpectationsRequest(ws, data, clientId);
        break;
        
      default:
        console.log('Unknown message type:', data.type);
    }
  } catch (error) {
    console.error('Error handling message:', error);
    ws.send(JSON.stringify({
      type: 'error',
      error: error.message || 'An error occurred'
    }));
  }
}

/**
 * Initialize WebSocket server
 */
function initWebSocket(server) {
  console.log('Creating WebSocket server instance...');
  const wss = new WebSocket.Server({ server });
  console.log('WebSocket server instance created');
  
  wss.on('connection', (ws, req) => {
    const clientId = uuidv4();
    console.log(`New WebSocket connection from ${req.socket.remoteAddress} (ID: ${clientId})`);
    
    // Store initial connection info
    connections.set(clientId, {
      ws,
      isAuthenticated: false,
      connectedAt: new Date()
    });
    
    // Send connection confirmation
    ws.send(JSON.stringify({
      type: 'connection',
      id: clientId
    }));
    
    // Handle messages
    ws.on('message', async (message) => {
      try {
        const data = JSON.parse(message.toString());
        await handleMessage(ws, data, clientId);
      } catch (error) {
        console.error('Error handling message:', error);
        ws.send(JSON.stringify({
          type: 'error',
          error: error.message || 'An error occurred'
        }));
      }
    });
    
    // Handle connection close
    ws.on('close', () => {
      console.log(`WebSocket connection closed (ID: ${clientId})`);
      connections.delete(clientId);
    });
    
    // Handle errors
    ws.on('error', (error) => {
      console.error(`WebSocket error for client ${clientId}:`, error);
      connections.delete(clientId);
    });
  });
  
  console.log('WebSocket server setup completed');
  return wss;
}

module.exports = {
  initWebSocket
}; 