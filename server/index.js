require('dotenv').config();

console.log('Publishable key length:', process.env.CLERK_PUBLISHABLE_KEY?.length);
console.log('Publishable key prefix:', process.env.CLERK_PUBLISHABLE_KEY?.substring(0, 7));
console.log('Secret key exists:', !!process.env.CLERK_SECRET_KEY);

const express = require('express');
const { clerkMiddleware, getAuth } = require('@clerk/express');
const cors = require('cors');

const app = express();
const PORT = 5000;

console.log('Clerk publishable key loaded:', !!process.env.CLERK_PUBLISHABLE_KEY);
console.log('Clerk secret key loaded:', !!process.env.CLERK_SECRET_KEY);

const clerkKey = process.env.CLERK_PUBLISHABLE_KEY;

// Clerk key availability check
app.use((req, res, next) => {
    console.log('Clerk key available at request:', !!clerkKey);
    console.log('Clerk key length at request:', clerkKey?.length);
    next();
});

// Common middleware
app.use(cors());

// Clerk authentication middleware
app.use(clerkMiddleware({
    publishableKey: clerkKey
}));

app.use(express.json());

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

// Home route
app.get('/', (req, res) => {
    res.json({
        success: true,
        message: 'Welcome to CollabAI Backend!'
    });
});

// Protected route - requires Clerk login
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
        userId: userId
    });
});

// Health check
app.get('/api/health', (req, res) => {
    res.json({
        success: true,
        message: 'CollabAI API is working!'
    });
});

// Projects API - support both URLs
app.use('/api/projects', projectsRoute);

// Tasks API
app.use('/api/tasks', tasksRoute);

// Activity Feed API
app.use('/api/activity', activityRoute);

// Notifications API
app.use('/api/notifications', notificationsRoute);

// Team Route API
app.use('/api/team', teamRoute);

//Analytics Route API
app.use('/api/analytics', analyticsRoute);

//Video Route API
app.use('/api/video', videoRoute);

//Chat Route API
app.use('/api/chat', chatRoute);

//Meetings Route API
app.use('/api/meetings', meetingsRoute);

//AIRoute Route API
app.use('/api/ai', aiRoute);

// Direct task test route
app.get('/api/tasks/test-direct', (req, res) => {
    res.json({
        success: true,
        message: 'Direct test route is working!'
    });
});

// Start server
app.listen(PORT, () => {
    console.log(`CollabAI server running at http://127.0.0.1:${PORT}`);
});
