require('dotenv').config();
const http = require('http');
const app = require('./src/server');
const { initWebSocket } = require('./src/server/websocket');
const { cleanupTempDirectory } = require('./src/utils/cleanup');

// Global error handling for uncaught exceptions
process.on('uncaughtException', (error) => {
  // Don't exit for EADDRINUSE errors, we'll handle those
  if (error.code !== 'EADDRINUSE') {
    console.error('UNCAUGHT EXCEPTION! 💥 Shutting down...');
    console.error(error.name, error.message);
    console.error(error.stack);
    process.exit(1);
  }
});

// Global error handling for unhandled promise rejections
process.on('unhandledRejection', (error) => {
  console.error('UNHANDLED REJECTION! 💥 Shutting down...');
  console.error(error.name, error.message);
  console.error(error.stack);
  process.exit(1);
});

// Create HTTP server
const server = http.createServer(app);

// Schedule daily cleanup of temp directory
function scheduleDailyCleanup() {
  // Run cleanup immediately on startup
  cleanupTempDirectory();
  
  // Calculate time until midnight
  const now = new Date();
  const night = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + 1, // tomorrow
    0, 0, 0 // midnight
  );
  const msUntilMidnight = night.getTime() - now.getTime();
  
  console.log(`Scheduled temp directory cleanup in ${Math.round(msUntilMidnight / 1000 / 60)} minutes`);
  
  // Schedule first cleanup at midnight
  setTimeout(() => {
    cleanupTempDirectory();
    
    // Then schedule it every 24 hours
    setInterval(cleanupTempDirectory, 24 * 60 * 60 * 1000);
  }, msUntilMidnight);
}

// Start the server
async function startServer() {
  try {
    // Use a different port for WebSocket to avoid conflicts
    const HTTP_PORT = process.env.PORT || 4000;
    const WS_PORT = process.env.WS_PORT || 4001;
    
    // Initialize WebSocket server with authentication
    console.log('\n🔌 Initializing WebSocket server...');
    
    // Create a separate HTTP server for WebSocket
    const wsServer = http.createServer();
    const wss = initWebSocket(wsServer);
    
    // Export WebSocket server for use in other modules
    app.set('wss', wss);
    
    // Start the HTTP server
    server.listen(HTTP_PORT, () => {
      console.log('\n🚀 HTTP Server Status:');
      console.log('------------------');
      console.log(`HTTP server running on port ${HTTP_PORT}`);
      console.log(`Web interface: http://localhost:${HTTP_PORT}/`);
      console.log(`Health check: http://localhost:${HTTP_PORT}/health`);
      console.log('------------------\n');
    });
    
    // Start the WebSocket server on a different port
    wsServer.listen(WS_PORT, () => {
      console.log('\n🔌 WebSocket Server Status:');
      console.log('------------------');
      console.log(`WebSocket server running on port ${WS_PORT}`);
      console.log(`WebSocket endpoint: ws://localhost:${WS_PORT}`);
      console.log('------------------\n');
      
      // Schedule daily cleanup after servers are started
      scheduleDailyCleanup();
    });
  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
}

// Start the server
startServer(); 