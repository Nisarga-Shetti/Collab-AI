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

app.use((req, res, next) => {
  console.log('Clerk key available at request:', !!clerkKey);
  console.log('Clerk key length at request:', clerkKey?.length);
  next();
});

app.use(clerkMiddleware({
  publishableKey: clerkKey
}));

app.use(cors());
app.use(express.json());

app.use((req, res, next) => {
    console.log('API REQUEST:', req.method, req.originalUrl);
    next();
});

const projectsRoute = require('./routes/projects');
const tasksRoute = require('./routes/tasks');

const activityRoute = require('./routes/activity');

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
app.use('/api/project', projectsRoute);
app.use('/api/tasks', tasksRoute);
app.use('/api/activity', activityRoute);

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