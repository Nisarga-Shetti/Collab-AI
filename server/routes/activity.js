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

// Get activities belonging to the signed-in user's team
router.get('/', (req, res) => {
    const requestedLimit = parseInt(req.query.limit, 10) || 20;
    const limit = Math.min(Math.max(requestedLimit, 1), 100);

    const taskId = req.query.taskId
        ? parseInt(req.query.taskId, 10)
        : null;

    if (
        req.query.taskId &&
        (!Number.isInteger(taskId) || taskId <= 0)
    ) {
        return res.status(400).json({
            success: false,
            message: 'Invalid task ID'
        });
    }

    const taskFilter = taskId
        ? 'AND activity_logs.task_id = ?'
        : '';

    // Find whether the signed-in user belongs to another user's team
    const membershipSql = `
        SELECT owner_user_id
        FROM team_members
        WHERE user_id = ?
          AND invitation_status = 'accepted'
        LIMIT 1
    `;

    db.query(membershipSql, [req.userId], (memberErr, members) => {
        if (memberErr) {
            console.error('Activity membership error:', memberErr.message);

            return res.status(500).json({
                success: false,
                message: 'Could not verify team membership'
            });
        }

        const ownerId =
            members.length > 0 && members[0].owner_user_id
                ? members[0].owner_user_id
                : req.userId;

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
                tasks.title AS task_title,
                COALESCE(
                    team_members.name,
                    CASE
                        WHEN activity_logs.user_id = ? THEN 'Admin'
                        ELSE 'Team member'
                    END
                ) AS actor_name
            FROM activity_logs
            INNER JOIN projects
                ON activity_logs.project_id = projects.id
            LEFT JOIN tasks
                ON activity_logs.task_id = tasks.id
            LEFT JOIN team_members
                ON team_members.user_id = activity_logs.user_id
                AND team_members.owner_user_id = projects.user_id
                AND team_members.invitation_status = 'accepted'
            WHERE projects.user_id = ?
            ${taskFilter}
            ORDER BY activity_logs.created_at DESC
            LIMIT ?
        `;

        const queryParams = taskId
            ? [ownerId, ownerId, taskId, limit]
            : [ownerId, ownerId, limit];

        db.query(sql, queryParams, (err, results) => {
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
        });
    });
});

module.exports = router;
