#!/usr/bin/env node

/**
 * Manual cleanup script for the temp directory
 * Run with: node cleanup-temp.js
 */

const { cleanupTempDirectory } = require('./src/utils/cleanup');

console.log('Starting manual cleanup of temp directory...');

cleanupTempDirectory()
  .then(() => {
    console.log('Manual cleanup completed successfully');
    process.exit(0);
  })
  .catch(error => {
    console.error('Error during manual cleanup:', error);
    process.exit(1);
  }); 