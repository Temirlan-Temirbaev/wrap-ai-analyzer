const fs = require('fs');
const path = require('path');
const { promisify } = require('util');
const simpleGit = require('simple-git');
const axios = require('axios');
const { v4: uuidv4 } = require('uuid');

// Temporary directory for cloning repositories
const TEMP_DIR = path.join(__dirname, '../../temp');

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

/**
 * Clean up function to remove cloned repositories
 * 
 * @param {string} repoPath - Path to the repository
 * @returns {Promise<void>}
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
 * 
 * @param {string} githubUrl - URL of the GitHub repository
 * @returns {Promise<string>} Path to the cloned repository
 */
const cloneRepository = async (githubUrl) => {
  const uniqueId = uuidv4().substring(0, 8);
  const urlParts = githubUrl.split('/');
  const repoName = urlParts[urlParts.length - 1].replace('.git', '');
  const repoPath = path.join(TEMP_DIR, `${repoName}_${uniqueId}`);
  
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
 * 
 * @param {string} url - URL to validate
 * @returns {boolean} Whether the URL is valid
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
 * 
 * @param {string} githubUrl - URL of the GitHub repository
 * @returns {Promise<boolean>} Whether the repository is accessible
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

module.exports = {
  cleanupRepo,
  cloneRepository,
  isValidGithubUrl,
  checkRepositoryAccess
}; 