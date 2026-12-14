require('dotenv').config();

const express = require('express');
const { clerkMiddleware, getAuth } = require('@clerk/express');
const cors = require('cors');

const app = express();
const PORT = process.env.PORT || 5000;

// CORS configuration
const allowedOrigins = (
    process.env.CLIENT_URL || 'http://localhost:5173'
)
    .split(',')
    .map(origin => origin.trim());

app.use(cors({
    origin: (origin, callback) => {
        if (!origin || allowedOrigins.includes(origin)) {
            return callback(null, true);
        }

        return callback(new Error('Origin not allowed by CORS'));
    }
}));

// Common middleware
app.use(express.json());

// Clerk authentication
app.use(clerkMiddleware({
    publishableKey: process.env.CLERK_PUBLISHABLE_KEY
}));

// API request logging
app.use((req, res, next) => {
    console.log('API REQUEST:', req.method, req.originalUrl);
    next();
});

// Import routes
const projectsRoute = require('./routes/projects');
const tasksRoute = require('./routes/tasks');
const activityRoute = require('./routes/activity');
const notificationsRoute = require('./routes/notifications');
const teamRoute = require('./routes/team');
const analyticsRoute = require('./routes/analytics');
const videoRoute = require('./routes/video');
const chatRoute = require('./routes/chat');
const meetingsRoute = require('./routes/meetings');
const aiRoute = require('./routes/ai');

require('./routes/taskReminders');

// Home route
app.get('/', (req, res) => {
    res.json({
        success: true,
        message: 'Welcome to CollabAI Backend!'
    });
});

// Protected route
app.get('/api/protected', (req, res) => {
    const { userId } = getAuth(req);

    if (!userId) {
        return res.status(401).json({
            success: false,
            message: 'Unauthorized. Please log in.'
        });
    }

    res.json({
        success: true,
        message: 'Clerk authentication successful!',
        userId
    });
});

// Health check
app.get('/api/health', (req, res) => {
    res.json({
        success: true,
        message: 'CollabAI API is working!'
    });
});

// Register API routes
app.use('/api/projects', projectsRoute);
app.use('/api/tasks', tasksRoute);
app.use('/api/activity', activityRoute);
app.use('/api/notifications', notificationsRoute);
app.use('/api/team', teamRoute);
app.use('/api/analytics', analyticsRoute);
app.use('/api/video', videoRoute);
app.use('/api/chat', chatRoute);
app.use('/api/meetings', meetingsRoute);
app.use('/api/ai', aiRoute);

// Start server
app.listen(PORT, '127.0.0.1', () => {
    console.log(`CollabAI server running on port ${PORT}`);
});
