const express = require('express');
const multer = require('multer');
const fs = require('fs');
const path = require('path');
const { v4: uuidv4 } = require('uuid');
const { extractTextFromDocx } = require('../utils/docx');
const CodeAnalyzer = require('../CodeAnalyzer');
const { checkRepositoryAccess, cloneRepository, cleanupRepo } = require('./gitUtils');

const router = express.Router();

// Set up storage for uploaded files
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    const uploadDir = path.join(__dirname, '../../temp/uploads');
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    cb(null, uploadDir);
  },
  filename: function (req, file, cb) {
    const uniqueId = uuidv4();
    const fileExtension = path.extname(file.originalname);
    cb(null, `${uniqueId}${fileExtension}`);
  }
});

// Create multer upload instance
const upload = multer({
  storage: storage,
  limits: {
    fileSize: 20 * 1024 * 1024, // 20MB file size limit
  },
  fileFilter: (req, file, cb) => {
    // Only accept docx files
    if (file.mimetype === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') {
      cb(null, true);
    } else {
      cb(new Error('Only DOCX documents are allowed'), false);
    }
  }
});

/**
 * @api {post} /api/analyze-with-expectations Analyze repository against custom expectations
 * @apiName AnalyzeWithExpectations
 * @apiGroup Analysis
 * 
 * @apiParam {String} githubUrl URL of the GitHub repository to analyze
 * @apiParam {File} expectationsDoc DOCX file containing expectations
 * 
 * @apiSuccess {Object} result Analysis results
 */
router.post('/analyze-with-expectations', upload.single('expectationsDoc'), async (req, res) => {
  try {
    const { githubUrl } = req.body;
    
    if (!req.file) {
      return res.status(400).json({
        status: 'error',
        message: 'No expectations document uploaded'
      });
    }
    
    if (!githubUrl) {
      return res.status(400).json({
        status: 'error',
        message: 'GitHub URL is required'
      });
    }
    
    // Extract the text content from the uploaded DOCX file
    const docxText = await extractTextFromDocx(req.file.path);
    
    // Check if repository exists and is accessible
    const isAccessible = await checkRepositoryAccess(githubUrl);
    if (!isAccessible) {
      return res.status(404).json({
        status: 'error',
        message: 'Repository not found or not accessible'
      });
    }
    
    // Clone the repository
    let repoPath = null;
    try {
      repoPath = await cloneRepository(githubUrl);
      
      // Create analyzer instance
      const analyzer = new CodeAnalyzer(repoPath);
      
      // First run initial exploration to get file contents
      await analyzer.performInitialExploration();
      
      // Run custom expectations analysis
      const results = await analyzer.performCustomExpectationsAnalysis(docxText);
      
      // Clean up uploaded file
      if (fs.existsSync(req.file.path)) {
        fs.unlinkSync(req.file.path);
      }
      
      // Send results
      res.json({
        status: 'success',
        repository: githubUrl,
        results
      });
    } catch (error) {
      console.error(`Error in analysis: ${error.message}`);
      
      return res.status(500).json({
        status: 'error',
        message: `Analysis failed: ${error.message}`
      });
    } finally {
      // Clean up repository
      if (repoPath && fs.existsSync(repoPath)) {
        await cleanupRepo(repoPath);
      }
    }
  } catch (error) {
    console.error(`Error in analyze-with-expectations: ${error.message}`);
    
    return res.status(500).json({
      status: 'error',
      message: error.message
    });
  }
});

module.exports = router; 