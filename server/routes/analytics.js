const express = require('express');
const router = express.Router();

const db = require('../db');
const { getAuth } = require('@clerk/express');

// GET TEAM COMPLETION TRENDS
router.get('/completion-trends', (req, res) => {
    const { userId } = getAuth(req);

    if (!userId) {
        return res.status(401).json({
            success: false,
            message: 'Please sign in to access analytics'
        });
    }

    const sql = `
        SELECT
            DATE(tasks.completed_at) AS completion_date,
            COUNT(*) AS completed_tasks
        FROM tasks
        INNER JOIN projects
            ON projects.id = tasks.project_id
        WHERE projects.user_id = ?
          AND tasks.status = 'Completed'
          AND tasks.completed_at IS NOT NULL
          AND tasks.completed_at >= DATE_SUB(CURDATE(), INTERVAL 30 DAY)
        GROUP BY DATE(tasks.completed_at)
        ORDER BY completion_date ASC
    `;

    db.query(sql, [userId], (err, results) => {
        if (err) {
            console.error('Completion trends error:', err.message);

            return res.status(500).json({
                success: false,
                message: 'Could not load completion trends'
            });
        }

        res.json({
            success: true,
            trends: results
        });
    });
});

module.exports = router;
