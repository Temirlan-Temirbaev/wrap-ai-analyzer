document.addEventListener('DOMContentLoaded', () => {
  const analyzeBtn = document.getElementById('analyze-btn');
  const githubUrlInput = document.getElementById('github-url');
  const loadingEl = document.getElementById('loading');
  const resultEl = document.getElementById('result');
  const progressContainerEl = document.getElementById('progress-container');
  const progressStepsEl = document.getElementById('progress-steps');
  const connectionStatusEl = document.getElementById('connection-status');
  const standardTabBtn = document.getElementById('standard-tab');
  const customTabBtn = document.getElementById('custom-tab');
  const standardContentEl = document.getElementById('standard-content');
  const customContentEl = document.getElementById('custom-content');
  const expectationsDocInput = document.getElementById('expectations-doc');
  
  // Track current analysis mode
  let analysisMode = 'standard';
  
  // Tab switching functionality
  standardTabBtn.addEventListener('click', () => {
    standardTabBtn.classList.add('active');
    customTabBtn.classList.remove('active');
    standardContentEl.style.display = 'block';
    customContentEl.style.display = 'none';
    analysisMode = 'standard';
  });
  
  customTabBtn.addEventListener('click', () => {
    customTabBtn.classList.add('active');
    standardTabBtn.classList.remove('active');
    customContentEl.style.display = 'block';
    standardContentEl.style.display = 'none';
    analysisMode = 'custom';
  });
  
  // Get authToken from URL parameters
  const urlParams = new URLSearchParams(window.location.search);
  const authToken = urlParams.get('authToken');
  
  if (!authToken) {
    handleError({ error: 'Authentication token is required' });
    analyzeBtn.disabled = true;
    return;
  }
  
  // WebSocket connection
  let socket = null;
  let connectionId = null;
  let reconnectAttempts = 0;
  const maxReconnectAttempts = 5;
  
  // Store authentication status
  let isAuthenticated = false;
  let userRole = null;
  
  
  /**
   * Parse markdown report into structured HTML
   */
  function parseMarkdownReport(markdownText) {
    if (!markdownText) return '<p>No report data available</p>';
    
    const lines = markdownText.split('\n');
    let html = '<div class="parsed-report">';
    let inSection = false;
    let inSubsection = false;
    let inList = false;
    let currentListType = '';
    
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();
      
      if (!line) {
        if (inList) {
          html += '</ul>';
          inList = false;
        }
        continue;
      }
      
      // Parse title
      if (line.startsWith('# ')) {
        const title = line.substring(2).trim();
        html += `<h1 class="report-title">${title}</h1>`;
        continue;
      }
      
      // Parse main sections (##)
      if (line.startsWith('## ')) {
        if (inList) {
          html += '</ul>';
          inList = false;
        }
        
        if (inSection) {
          html += '</div>'; // Close previous section
        }
        
        const sectionTitle = line.substring(3).trim();
        html += `<div class="report-section">
                  <h2>${sectionTitle}</h2>`;
        inSection = true;
        inSubsection = false;
        continue;
      }
      
      // Parse subsections (###)
      if (line.startsWith('### ')) {
        if (inList) {
          html += '</ul>';
          inList = false;
        }
        
        if (inSubsection) {
          html += '</div>'; // Close previous subsection
        }
        
        const subsectionTitle = line.substring(4).trim();
        html += `<div class="report-subsection">
                  <h3>${subsectionTitle}</h3>`;
        inSubsection = true;
        continue;
      }
      
      // Parse list items
      if (line.startsWith('- ')) {
        const item = line.substring(2).trim();
        let listClass = 'general-list';
        
        // Determine list type based on content
        if (line.toLowerCase().includes('strength') || 
            (inSection && html.includes('<h2>Strengths</h2>'))) {
          listClass = 'strengths-list';
        } else if (line.toLowerCase().includes('weakness') || 
                  line.toLowerCase().includes('improvement') ||
                  (inSection && (html.includes('<h2>Weaknesses</h2>') || 
                                html.includes('<h2>Areas for Improvement</h2>')))) {
          listClass = 'weaknesses-list';
        } else if (line.toLowerCase().includes('recommendation') || 
                  (inSection && html.includes('<h2>Recommendations</h2>'))) {
          listClass = 'recommendations-list';
        }
        
        if (!inList || currentListType !== listClass) {
          if (inList) {
            html += '</ul>';
          }
          html += `<ul class="${listClass}">`;
          inList = true;
          currentListType = listClass;
        }
        
        html += `<li>${item}</li>`;
        continue;
      }
      
      // Regular paragraph
      if (inList) {
        html += '</ul>';
        inList = false;
      }
      
      html += `<p>${line}</p>`;
    }
    
    // Close any open tags
    if (inList) {
      html += '</ul>';
    }
    
    if (inSubsection) {
      html += '</div>';
    }
    
    if (inSection) {
      html += '</div>';
    }
    
    html += '</div>';
    return html;
  }
  
  /**
   * Parse custom expectations analysis results into structured HTML
   */
  function parseCustomAnalysisResults(results) {
    if (!results) return '<p>No analysis results available</p>';
    
    let html = '<div class="parsed-report">';
    
    // Add title
    html += '<h1 class="report-title">Custom Expectations Analysis Results</h1>';
    
    // Add extracted criteria section
    if (results.extractedCriteria) {
      html += `<div class="report-section">
                <h2>Extracted Evaluation Criteria</h2>
                <div class="criteria-content">
                  ${formatMarkdown(results.extractedCriteria)}
                </div>
              </div>`;
    }
    
    // Add comparison summary
    if (results.comparisonSummary) {
      html += `<div class="report-section">
                <h2>Summary Comparison</h2>
                <div class="summary-content">
                  ${formatMarkdown(results.comparisonSummary)}
                </div>
              </div>`;
    }
    
    // Add detailed results
    if (results.evaluationResults) {
      html += `<div class="report-section">
                <h2>Detailed Evaluation</h2>
                <div class="evaluation-content">
                  ${formatMarkdown(results.evaluationResults)}
                </div>
              </div>`;
    }
    
    html += '</div>';
    return html;
  }
  
  /**
   * Format markdown text to HTML
   */
  function formatMarkdown(text) {
    if (!text) return '';
    
    // Replace headers
    text = text.replace(/^### (.*$)/gm, '<h3>$1</h3>');
    text = text.replace(/^## (.*$)/gm, '<h2>$1</h2>');
    text = text.replace(/^# (.*$)/gm, '<h1>$1</h1>');
    
    // Replace lists
    text = text.replace(/^\* (.*$)/gm, '<li>$1</li>');
    text = text.replace(/^- (.*$)/gm, '<li>$1</li>');
    
    // Wrap lists in <ul> tags
    let inList = false;
    const lines = text.split('\n');
    let formattedText = '';
    
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      
      if (line.startsWith('<li>')) {
        if (!inList) {
          formattedText += '<ul>';
          inList = true;
        }
        formattedText += line;
      } else {
        if (inList) {
          formattedText += '</ul>';
          inList = false;
        }
        formattedText += line + (line.startsWith('<h') ? '' : '<br>');
      }
    }
    
    if (inList) {
      formattedText += '</ul>';
    }
    
    return formattedText;
  }
  
  // Function to connect to WebSocket
  function connectWebSocket() {
    // Close existing connection if any
    if (socket) {
      socket.close();
    }
    
    // Update connection status
    connectionStatusEl.textContent = 'Connecting...';
    connectionStatusEl.className = 'connection-status connecting';
    
    // Create new WebSocket connection
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.hostname}:4001`; /* @TO-DO CHANGE URL */
    
    // Create WebSocket connection
    socket = new WebSocket(wsUrl);
    
    // Connection opened
    socket.addEventListener('open', async (event) => {
      console.log('WebSocket connection established');
      connectionStatusEl.textContent = 'Authenticating...';
      connectionStatusEl.className = 'connection-status connecting';
      
      // Send authentication message immediately after connection
      socket.send(JSON.stringify({
        type: 'authenticate',
        auth_token: authToken
      }));
    });
    
    // Connection closed
    socket.addEventListener('close', (event) => {
      console.log('WebSocket connection closed', event);
      connectionStatusEl.textContent = 'Disconnected';
      connectionStatusEl.className = 'connection-status disconnected';
      isAuthenticated = false;
      
      // Try to reconnect
      if (reconnectAttempts < maxReconnectAttempts) {
        reconnectAttempts++;
        const delay = Math.min(1000 * Math.pow(2, reconnectAttempts), 30000);
        console.log(`Reconnecting in ${delay}ms (attempt ${reconnectAttempts}/${maxReconnectAttempts})...`);
        setTimeout(connectWebSocket, delay);
      } else {
        console.error('Max reconnect attempts reached');
        connectionStatusEl.textContent = 'Disconnected (max attempts reached)';
      }
    });
    
    // Connection error
    socket.addEventListener('error', (event) => {
      console.error('WebSocket error:', event);
      connectionStatusEl.textContent = 'Connection Error';
      connectionStatusEl.className = 'connection-status disconnected';
      isAuthenticated = false;
    });
    
    // Listen for messages
    socket.addEventListener('message', (event) => {
      try {
        const data = JSON.parse(event.data);
        console.log('WebSocket message:', data);
        
        // Handle different message types
        switch (data.type) {
          case 'connection':
            connectionId = data.id;
            console.log(`Connection ID: ${connectionId}`);
            break;
            
          case 'authenticated':
            isAuthenticated = true;
            userRole = data.role;
            connectionStatusEl.textContent = `Connected (${userRole})`;
            connectionStatusEl.className = 'connection-status connected';
            analyzeBtn.disabled = false;
            break;
            
          case 'status':
            handleStatusUpdate(data);
            break;
            
          case 'result':
            handleResult(data);
            break;
            
          case 'error':
            handleError(data);
            break;
            
          default:
            console.log('Unknown message type:', data.type);
        }
      } catch (error) {
        console.error('Error parsing WebSocket message:', error);
      }
    });
  }
  
  // Function to add a progress step
  function addProgressStep(message, status = '') {
    const stepEl = document.createElement('div');
    stepEl.className = `progress-step ${status}`;
    stepEl.textContent = message;
    progressStepsEl.appendChild(stepEl);
    progressStepsEl.scrollTop = progressStepsEl.scrollHeight;
    return stepEl;
  }
  
  // Function to update a progress step
  function updateProgressStep(stepEl, message, status) {
    stepEl.textContent = message;
    stepEl.className = `progress-step ${status}`;
  }
  
  // Function to handle status updates
  function handleStatusUpdate(data) {
    if (data.status === 'started') {
      // Analysis started
      const initialStep = addProgressStep('Analysis started', 'active');
    } else if (data.status === 'progress') {
      // Progress update
      if (data.step === 'repository_check') {
        addProgressStep(data.message, 'completed');
      } else if (data.step === 'cloning') {
        addProgressStep('Cloning repository...', 'active');
      } else if (data.step === 'cloned') {
        addProgressStep('Repository cloned successfully', 'completed');
      } else if (data.step === 'analysis_started') {
        addProgressStep('Starting code analysis...', 'active');
      } else if (data.step === 'step_started') {
        addProgressStep(`${data.message}`, 'active');
      } else if (data.step === 'step_completed') {
        addProgressStep(`${data.message}`, 'completed');
      } else if (data.step === 'step_error') {
        addProgressStep(`${data.message}`, 'error');
      } else if (data.step === 'generating_report') {
        addProgressStep('Generating final report...', 'active');
      }
    } else if (data.status === 'finished') {
      // Analysis finished
      addProgressStep('Analysis process finished', 'completed');
      loadingEl.classList.remove('active');
      analyzeBtn.disabled = false;
    }
  }
  
  /**
   * Handle result data from WebSocket
   */
  function handleResult(data) {
    loadingEl.classList.remove('active');
    analyzeBtn.disabled = false;
    
    if (data.success) {
      const repoName = data.repository.split('/').pop().replace('.git', '');
      
      // Check if this is a standard analysis or custom expectations analysis
      if (data.report) {
        // Standard analysis
        resultEl.innerHTML = parseMarkdownReport(data.report);
      } else if (data.custom_analysis) {
        // Custom expectations analysis
        resultEl.innerHTML = parseCustomAnalysisResults(data.custom_analysis);
      }
      
      resultEl.style.display = 'block';
      progressContainerEl.classList.remove('active');
    } else {
      handleError(data);
    }
  }
  
  // Function to handle error
  function handleError(data) {
    const errorMessage = data.error || data.message || 'Unknown error';
    addProgressStep(`Error: ${errorMessage}`, 'error');
    resultEl.textContent = `Error: ${errorMessage}`;
    resultEl.style.display = 'block';
    resultEl.classList.add('error');
    loadingEl.classList.remove('active');
    analyzeBtn.disabled = !isAuthenticated; // Only enable if authenticated
  }
  
  // Handle analyze button click
  analyzeBtn.addEventListener('click', () => {
    const githubUrl = githubUrlInput.value.trim();
    
    if (!isAuthenticated) {
      alert('You must be authenticated to analyze repositories');
      return;
    }
    
    if (!githubUrl) {
      alert('Please enter a GitHub repository URL');
      return;
    }
    
    // Validate GitHub URL format
    const githubUrlPattern = /^https?:\/\/(www\.)?github\.com\/[\w-]+\/[\w.-]+(\/?|\.git)?$/;
    if (!githubUrlPattern.test(githubUrl)) {
      alert('Please enter a valid GitHub repository URL (e.g., https://github.com/username/repository)');
      return;
    }
    
    // Check if WebSocket is connected
    if (!socket || socket.readyState !== WebSocket.OPEN) {
      alert('WebSocket connection is not established. Please wait or refresh the page.');
      return;
    }
    
    // Reset UI
    analyzeBtn.disabled = true;
    loadingEl.classList.add('active');
    resultEl.style.display = 'none';
    resultEl.classList.remove('error');
    progressContainerEl.classList.add('active');
    progressStepsEl.innerHTML = '';
    
    if (analysisMode === 'standard') {
      // Standard analysis
      socket.send(JSON.stringify({
        type: 'analyze',
        github_url: githubUrl,
        auth_token: authToken
      }));
      
      // Add initial progress step
      addProgressStep('Sending standard analysis request...', 'active');
    } else {
      // Custom expectations analysis
      if (!expectationsDocInput.files || expectationsDocInput.files.length === 0) {
        alert('Please upload an expectations document');
        analyzeBtn.disabled = false;
        loadingEl.classList.remove('active');
        progressContainerEl.classList.remove('active');
        return;
      }
      
      const expectationsFile = expectationsDocInput.files[0];
      
      // Check file type
      if (!expectationsFile.name.toLowerCase().endsWith('.docx')) {
        alert('Please upload a DOCX document');
        analyzeBtn.disabled = false;
        loadingEl.classList.remove('active');
        progressContainerEl.classList.remove('active');
        return;
      }
      
      // Add progress step indicating we're processing the file
      addProgressStep('Reading expectations document...', 'active');
      
      // Read the file content
      const reader = new FileReader();
      
      // Handle file read errors
      reader.onerror = function(event) {
        console.error("File read error:", event);
        alert('Error reading file: ' + (event.target.error?.message || 'Unknown error'));
        analyzeBtn.disabled = false;
        loadingEl.classList.remove('active');
        progressContainerEl.classList.remove('active');
      };
      
      reader.onload = function(event) {
        try {
          // Convert file to base64
          const base64Content = event.target.result.split(',')[1];
          
          if (!base64Content) {
            throw new Error('Failed to encode file content');
          }
          
          addProgressStep('Expectations document loaded successfully', 'completed');
          addProgressStep('Sending analysis request...', 'active');
          
          // Send via WebSocket
          socket.send(JSON.stringify({
            type: 'analyze_with_expectations',
            github_url: githubUrl,
            expectations_text: expectationsFile.name,
            expectations_content: base64Content,
            auth_token: authToken
          }));
        } catch (error) {
          console.error('Error processing file:', error);
          handleError({ error: 'Failed to process file: ' + error.message });
          analyzeBtn.disabled = false;
          loadingEl.classList.remove('active');
        }
      };
      
      // Read the file as a data URL which will give us base64
      reader.readAsDataURL(expectationsFile);
    }
  });
  
  // Connect to WebSocket on page load
  connectWebSocket();
}); 