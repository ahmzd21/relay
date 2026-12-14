import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import authRoutes from './routes/auth.js';
import workspaceRoutes from './routes/workspaces.js';
import inviteRoutes from './routes/invites.js';
import notificationRoutes from './routes/notifications.js';
import meetingsRoutes from './routes/meetings.js';
import externalMeetingsRoutes from './routes/external-meetings.js';
import channelRoutes from './routes/channels.js';
import statisticsRoutes from './routes/statistics.js';

const app = express();
const FRONTEND_URL = process.env.FRONTEND_URL || 'http://localhost:3000';

// Middleware
app.use(cors({
  origin: FRONTEND_URL,
  credentials: true,
}));
app.use(express.json());
app.use(cookieParser());

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/workspaces', workspaceRoutes);
app.use('/api/invites', inviteRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/meetings', meetingsRoutes);
app.use('/api/meetings/external', externalMeetingsRoutes);
app.use('/api/channels', channelRoutes);
app.use('/api/statistics', statisticsRoutes);

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

export default app;
