const express = require('express');
const router = express.Router();

console.log('TASKS ROUTE FILE LOADED');
const db = require('../db');

const { getAuth } = require('@clerk/express');

// Require authentication for all task and comment routes
router.use((req, res, next) => {
    const { userId } = getAuth(req);

    if (!userId) {
        return res.status(401).json({
            success: false,
            message: 'Please sign in to access tasks'
        });
    }

    req.userId = userId;
    next();
});

// Get all tasks
router.get('/', (req, res) => {
    const { project_id, status, priority, search } = req.query;

    let sql = `
        SELECT tasks.*, projects.name AS project_name
        FROM tasks
        INNER JOIN projects ON tasks.project_id = projects.id
        WHERE projects.user_id = ?
    `;

    const values = [req.userId];

    if (project_id) {
        sql += ' AND tasks.project_id = ?';
        values.push(project_id);
    }

    if (status) {
        sql += ' AND tasks.status = ?';
        values.push(status);
    }

    if (priority) {
        sql += ' AND tasks.priority = ?';
        values.push(priority);
    }

    if (search) {
        sql += ' AND tasks.title LIKE ?';
        values.push(`%${search}%`);
    }

    sql += ' ORDER BY tasks.id DESC';

    db.query(sql, values, (err, results) => {
        if (err) {
            console.error('Get tasks error:', err.message);
            return res.status(500).json({
                success: false,
                message: 'Could not load tasks'
            });
        }

        res.json({
            success: true,
            count: results.length,
            tasks: results
        });
    });
});


// Create a new task
router.post('/', (req, res) => {
    const {
        project_id,
        title,
        description,
        assigned_to,
        priority,
        status,
        due_date
    } = req.body;

    if (!project_id || !title || !title.trim()) {
        return res.status(400).json({
            success: false,
            message: 'Project ID and task title are required'
        });
    }

    const allowedPriorities = ['Low', 'Medium', 'High'];
    const allowedStatuses = ['To Do', 'In Progress', 'Completed'];

    const taskPriority = priority || 'Medium';
    const taskStatus = status || 'To Do';

    if (!allowedPriorities.includes(taskPriority)) {
        return res.status(400).json({
            success: false,
            message: 'Invalid task priority'
        });
    }

    if (!allowedStatuses.includes(taskStatus)) {
        return res.status(400).json({
            success: false,
            message: 'Invalid task status'
        });
    }

        db.query(
        'SELECT id FROM projects WHERE id = ? AND user_id = ?',
        [project_id, req.userId],
        (projectErr, projects) => {
            if (projectErr) {
                console.error('Project ownership check error:', projectErr.message);
                return res.status(500).json({
                    success: false,
                    message: 'Could not verify project'
                });
            }

            if (projects.length === 0) {
                return res.status(403).json({
                    success: false,
                    message: 'You do not have access to this project'
                });
            }

            // Existing task INSERT code will go here.
        }
    );
    
    const sql = `
        INSERT INTO tasks
        (project_id, title, description, assigned_to,
         priority, status, due_date)
        VALUES (?, ?, ?, ?, ?, ?, ?)
    `;

    const values = [
        project_id,
        title.trim(),
        description || '',
        assigned_to || null,
        taskPriority,
        taskStatus,
        due_date || null
    ];

    db.query(sql, values, (err, result) => {
        if (err) {
            console.error('Create task error:', err.message);
            return res.status(500).json({
                success: false,
                message: 'Could not create task'
            });
        }

        res.status(201).json({
            success: true,
            message: 'Task created successfully',
            id: result.insertId
        });
    });
});


// Update a task
router.put('/:id', (req, res) => {
    const { id } = req.params;

    const {
        project_id,
        title,
        description,
        assigned_to,
        priority,
        status,
        due_date
    } = req.body;

    if (!project_id || !title || !title.trim()) {
        return res.status(400).json({
            success: false,
            message: 'Project ID and task title are required'
        });
    }

    const allowedPriorities = ['Low', 'Medium', 'High'];
    const allowedStatuses = ['To Do', 'In Progress', 'Completed'];

    if (!allowedPriorities.includes(priority)) {
        return res.status(400).json({
            success: false,
            message: 'Invalid task priority'
        });
    }

    if (!allowedStatuses.includes(status)) {
        return res.status(400).json({
            success: false,
            message: 'Invalid task status'
        });
    }

    const sql = `
        UPDATE tasks
        SET project_id = ?,
            title = ?,
            description = ?,
            assigned_to = ?,
            priority = ?,
            status = ?,
            due_date = ?
        WHERE id = ?
    `;

    const values = [
        project_id,
        title.trim(),
        description || '',
        assigned_to || null,
        priority,
        status,
        due_date || null,
        id
    ];

    db.query(sql, values, (err, result) => {
        if (err) {
            console.error('Update task error:', err.message);
            return res.status(500).json({
                success: false,
                message: 'Could not update task'
            });
        }

        if (result.affectedRows === 0) {
            return res.status(404).json({
                success: false,
                message: 'Task not found'
            });
        }

        res.json({
            success: true,
            message: 'Task updated successfully'
        });
    });
});


// Delete a task
router.delete('/:id', (req, res) => {
    const { id } = req.params;

    db.query(
        'DELETE FROM tasks WHERE id = ?',
        [id],
        (err, result) => {
            if (err) {
                console.error('Delete task error:', err.message);
                return res.status(500).json({
                    success: false,
                    message: 'Could not delete task'
                });
            }

            if (result.affectedRows === 0) {
                return res.status(404).json({
                    success: false,
                    message: 'Task not found'
                });
            }

            res.json({
                success: true,
                message: 'Task deleted successfully'
            });
        }
    );
});


// Get comments for a task
router.get('/:id/comments', (req, res) => {
    const { id } = req.params;

    const sql = `
        SELECT task_comments.*
        FROM task_comments
        INNER JOIN tasks ON task_comments.task_id = tasks.id
        INNER JOIN projects ON tasks.project_id = projects.id
        WHERE task_comments.task_id = ?
        AND projects.user_id = ?
        ORDER BY task_comments.created_at ASC`;

    db.query(sql, [id, req.userId], (err, results) => {
        if (err) {
            console.error('Get comments error:', err.message);
            return res.status(500).json({
                success: false,
                message: 'Could not load comments'
            });
        }

        res.json({
            success: true,
            count: results.length,
            comments: results
        });
    });
});


// Add a comment to a task
router.post('/:id/comments', (req, res) => {
    const { id } = req.params;
    const { comment, author_name } = req.body;

    if (!comment || !comment.trim()) {
        return res.status(400).json({
            success: false,
            message: 'Comment cannot be empty'
        });
    }

    db.query(
        `
        SELECT tasks.id
        FROM tasks
        INNER JOIN projects ON tasks.project_id = projects.id
        WHERE tasks.id = ? AND projects.user_id = ?
        `,
        [id, req.userId],

        (err, tasks) => {
            if (err) {
                console.error('Check task error:', err.message);
                return res.status(500).json({
                    success: false,
                    message: 'Could not verify task'
                });
            }

            if (tasks.length === 0) {
                return res.status(404).json({
                    success: false,
                    message: 'Task not found'
                });
            }

            const sql = `
                INSERT INTO task_comments
                (task_id, author_name, comment)
                VALUES (?, ?, ?)
            `;

            db.query(
                sql,
                [id, author_name || 'You', comment.trim()],
                (err, result) => {
                    if (err) {
                        console.error('Add comment error:', err.message);
                        return res.status(500).json({
                            success: false,
                            message: 'Could not add comment'
                        });
                    }

                    res.status(201).json({
                        success: true,
                        message: 'Comment added successfully',
                        id: result.insertId
                    });
                }
            );
        }
    );
});


// Delete a comment
router.delete('/:taskId/comments/:commentId', (req, res) => {
    const { taskId, commentId } = req.params;

    const sql = `
        DELETE task_comments
        FROM task_comments
        INNER JOIN tasks ON task_comments.task_id = tasks.id
        INNER JOIN projects ON tasks.project_id = projects.id
        WHERE task_comments.id = ?
        AND task_comments.task_id = ?
        AND projects.user_id = ?
    `;

    db.query(sql, [commentId, taskId, req.userId], (err, result) => {
        if (err) {
            console.error('Delete comment error:', err.message);
            return res.status(500).json({
                success: false,
                message: 'Could not delete comment'
            });
        }

        if (result.affectedRows === 0) {
            return res.status(404).json({
                success: false,
                message: 'Comment not found'
            });
        }

        res.json({
            success: true,
            message: 'Comment deleted successfully'
        });
    });
});

router.get('/test-comments', (req, res) => {
    res.json({
        success: true,
        message: 'Task comments route is working!'
    });
});

module.exports = router;
