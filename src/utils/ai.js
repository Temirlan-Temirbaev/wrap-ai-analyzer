const { OpenAI } = require('openai');

// Initialize OpenAI client with proper configuration
let openai;
try {
  openai = new OpenAI({
    apiKey: process.env.OPENAI_API_KEY,
    timeout: 120000, // 2 minutes timeout
    maxRetries: 3,
  });
  console.log('OpenAI client initialized successfully');
} catch (error) {
  console.error('Failed to initialize OpenAI client:', error);
  // Create a dummy client that will return error messages
  openai = {
    chat: {
      completions: {
        create: async () => {
          throw new Error('OpenAI client initialization failed');
        }
      }
    }
  };
}

/**
 * Get the initialized OpenAI client
 * @returns {OpenAI} The OpenAI client instance
 */
function getOpenAIClient() {
  return openai;
}

// Maximum number of retries for API calls
const MAX_RETRIES = 3;
// Delay between retries (in ms)
const RETRY_DELAY = 1000;

/**
 * Sleep function for retry delay
 */
const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

/**
 * Helper method to analyze text with OpenAI
 */
async function analyzeWithAI(prompt, content, retries = 0) {
  try {
    console.log(`Analyzing with AI (attempt ${retries + 1}/${MAX_RETRIES + 1})...`);
    
    // Truncate content if it's too large
    const truncatedContent = content.length > 100000 
      ? content.substring(0, 100000) + "... [content truncated due to size]" 
      : content;
    
    // Log the API call (without the full content for brevity)
    console.log(`Calling OpenAI API with prompt: ${prompt.substring(0, 100)}...`);
    
    const response = await openai.chat.completions.create({
      model: "gpt-3.5-turbo", // Fallback to a more reliable model
      messages: [
        { role: "system", content: "You are a code analysis expert. Provide detailed, insightful analysis of code and project structure." },
        { role: "user", content: `${prompt}\n\n${truncatedContent}` }
      ],
      temperature: 0.2,
      max_tokens: 2000
    });
    
    if (!response.choices || response.choices.length === 0) {
      throw new Error('Empty response from OpenAI API');
    }
    
    console.log('Successfully received response from OpenAI');
    return response.choices[0].message.content;
  } catch (error) {
    console.error(`Error calling OpenAI API (attempt ${retries + 1}/${MAX_RETRIES + 1}):`, error);
    
    // Check if we should retry
    if (retries < MAX_RETRIES) {
      // Exponential backoff
      const delay = RETRY_DELAY * Math.pow(2, retries);
      console.log(`Retrying in ${delay}ms...`);
      await sleep(delay);
      return analyzeWithAI(prompt, content, retries + 1);
    }
    
    // If we've exhausted retries or it's not a retryable error
    if (error.response) {
      // OpenAI API error
      const status = error.response.status;
      const message = error.response.data?.error?.message || error.message;
      
      if (status === 401) {
        return `Error: Invalid API key. Please check your OpenAI API key configuration.`;
      } else if (status === 429) {
        return `Error: Rate limit exceeded. Please try again later.`;
      } else if (status === 500) {
        return `Error: OpenAI server error. Please try again later.`;
      } else {
        return `Error analyzing with AI (${status}): ${message}`;
      }
    } else if (error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT') {
      return `Error: Request to OpenAI timed out. Please try again later.`;
    } else {
      // For any other error, return a simplified analysis to avoid blocking the entire process
      return `Error analyzing with AI: ${error.message}\n\nSimplified analysis: The code appears to be a ${detectLanguage(content)} project.`;
    }
  }
}

/**
 * Simple function to detect programming language from content
 */
function detectLanguage(content) {
  const patterns = {
    javascript: /\b(const|let|var|function|import|export|require)\b/,
    python: /\b(def|import|class|if __name__ == ['"]__main__['"]:)\b/,
    java: /\b(public|private|class|interface|extends|implements)\b/,
    csharp: /\b(using|namespace|class|public|private|void)\b/,
    php: /(<\?php|\$[a-zA-Z_])/,
    ruby: /\b(def|class|require|include|attr_accessor)\b/,
    go: /\b(package|import|func|type|struct)\b/
  };
  
  for (const [lang, pattern] of Object.entries(patterns)) {
    if (pattern.test(content)) {
      return lang;
    }
  }
  
  return 'unknown';
}

module.exports = {
  analyzeWithAI,
  getOpenAIClient
}; 