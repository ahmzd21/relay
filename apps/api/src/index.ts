import { createServer } from 'http';
import app from './app.js';
import { initWebSocketServer } from './lib/ws.js';
import { cleanupStaleMeetings } from './lib/cleanup.js';

const PORT = process.env.PORT || 4000;

// Create HTTP server and attach WebSocket
const server = createServer(app);
initWebSocketServer(server);

server.listen(PORT, () => {
  console.log(`[API] Server running on http://localhost:${PORT}`);
  console.log(`[WS] WebSocket server running on ws://localhost:${PORT}/ws`);

  // Run cleanup immediately on server startup
  cleanupStaleMeetings().catch((err) => {
    console.warn('[Startup] Initial cleanup error:', err);
  });
});

// Periodic cleanup of abandoned/stale meetings (every 2 minutes)
setInterval(() => {
  cleanupStaleMeetings().catch((err) => {
    console.warn('[Periodic] Cleanup error:', err);
  });
}, 2 * 60 * 1000);
