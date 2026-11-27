
const express = require('express');
const router = express.Router();
const db = require('../db');
const { getAuth } = require('@clerk/express');

// Protect Activity Feed with Clerk authentication
router.use((req, res, next) => {
    const { userId } = getAuth(req);

    if (!userId) {
        return res.status(401).json({
            success: false,
            message: 'Please sign in to access activities'
        });
    }

    req.userId = userId;
    next();
});

// Get activities belonging only to the signed-in user
router.get('/', (req, res) => {
    const requestedLimit = parseInt(req.query.limit, 10) || 20;
    const limit = Math.min(Math.max(requestedLimit, 1), 100);

    const sql = `
        SELECT
            activity_logs.id,
            activity_logs.user_id,
            activity_logs.project_id,
            activity_logs.task_id,
            activity_logs.action,
            activity_logs.description,
            activity_logs.created_at,
            projects.name AS project_name,
            tasks.title AS task_title
        FROM activity_logs
        INNER JOIN projects
            ON activity_logs.project_id = projects.id
        LEFT JOIN tasks
            ON activity_logs.task_id = tasks.id
        WHERE activity_logs.user_id = ?
          AND projects.user_id = ?
        ORDER BY activity_logs.created_at DESC
        LIMIT ?
    `;

    db.query(
        sql,
        [req.userId, req.userId, limit],
        (err, results) => {
            if (err) {
                console.error('Activity Feed error:', err.message);

                return res.status(500).json({
                    success: false,
                    message: 'Could not load activities'
                });
            }

            res.json({
                success: true,
                count: results.length,
                activities: results
            });
        }
    );
});

module.exports = router;
