const express = require('express');
const router = express.Router();

console.log('TASKS ROUTE FILE LOADED');

const db = require('../db');
const { getAuth } = require('@clerk/express');

// ==========================================
// ACTIVITY LOGGING FUNCTION
// ==========================================

function logActivity(userId, projectId, taskId, action, description) {
    const sql = `
        INSERT INTO activity_logs
        (user_id, project_id, task_id, action, description)
        VALUES (?, ?, ?, ?, ?)
    `;

    db.query(
        sql,
        [userId, projectId, taskId || null, action, description],
        (err) => {
            if (err) {
                console.error('Activity log error:', err.message);
            }
        }
    );
}

// ==========================================
// AUTHENTICATION
// ==========================================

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

// ==========================================
// GET ALL TASKS
// ==========================================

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

// ==========================================
// CREATE TASK
// ==========================================

router.post('/', (req, res) => {
    console.log('CREATE TASK ROUTE EXECUTED');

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

    // Verify project ownership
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

            const sql = `
                INSERT INTO tasks
                (
                    project_id,
                    title,
                    description,
                    assigned_to,
                    priority,
                    status,
                    due_date
                )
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

                // Log task creation
                logActivity(
                    req.userId,
                    project_id,
                    result.insertId,
                    'task_created',
                    `Created task "${title.trim()}"`
                );

                // ==========================================
                // CREATE TASK NOTIFICATION
                // ==========================================

                console.log(
                    'Creating task notification for user:',
                    req.userId
                );

                const notificationSql = `
                    INSERT INTO notifications
                    (user_id, project_id, task_id, title, message, type)
                    VALUES (?, ?, ?, ?, ?, ?)
                `;

                const notificationValues = [
                    req.userId,
                    project_id,
                    result.insertId,
                    'New Task Created',
                    `You created a new task: "${title.trim()}"`,
                    'task_created'
                ];

                db.query(
                    notificationSql,
                    notificationValues,
                    (notificationErr, notificationResult) => {
                        if (notificationErr) {
                            console.error(
                                'Notification creation error:',
                                notificationErr.message
                            );
                        } else {
                            console.log(
                                'Task notification inserted. ID:',
                                notificationResult.insertId
                            );
                        }
                    }
                );

                // Create assignment notification
                if (assigned_to) {
                    const assignmentSql = `
                        INSERT INTO notifications
                        (user_id, project_id, task_id, title, message, type)
                        VALUES (?, ?, ?, ?, ?, ?)
                    `;

                    const assignmentValues = [
                        req.userId,
                        project_id,
                        result.insertId,
                        'Task Assigned',
                        `You assigned "${title.trim()}" to ${assigned_to}.`,
                        'task_assigned'
                    ];

                    db.query(assignmentSql, assignmentValues, (err) => {
                        if (err) {
                            console.error('Assignment notification error:', err.message);
                        } else {
                            console.log('Assignment notification created for:', assigned_to);
                        }
                    });
                }

                // Send task creation response
                res.status(201).json({
                    success: true,
                    message: 'Task created successfully',
                    id: result.insertId
                });
            });
        }
    );
});


// ==========================================
// UPDATE TASK
// ==========================================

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

    // Get previous assignee before updating
    const previousSql = `
        SELECT tasks.assigned_to
        FROM tasks
        INNER JOIN projects
            ON projects.id = tasks.project_id
        WHERE tasks.id = ?
          AND projects.user_id = ?
    `;

    db.query(previousSql, [id, req.userId], (previousErr, previousRows) => {
        if (previousErr) {
            console.error('Previous assignee lookup error:', previousErr.message);

            return res.status(500).json({
                success: false,
                message: 'Could not retrieve previous task details'
            });
        }

        if (previousRows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Task not found'
            });
        }

        const previousAssignee = previousRows[0].assigned_to || null;
        const newAssignee = assigned_to || null;

        const sql = `
            UPDATE tasks
            INNER JOIN projects AS destination_project
                ON destination_project.id = ?
                AND destination_project.user_id = ?
            SET tasks.project_id = ?,
                tasks.title = ?,
                tasks.description = ?,
                tasks.assigned_to = ?,
                tasks.priority = ?,
                tasks.status = ?,
                tasks.completed_at = CASE
                    WHEN ? = 'Completed'
                    THEN COALESCE(tasks.completed_at, CURRENT_TIMESTAMP)
                    ELSE NULL
                END,
                tasks.due_date = ?
            WHERE tasks.id = ?
              AND EXISTS (
                  SELECT 1
                  FROM projects AS current_project
                  WHERE current_project.id = tasks.project_id
                    AND current_project.user_id = ?
              )
        `;

        const values = [
            project_id,
            req.userId,
            project_id,
            title.trim(),
            description || '',
            newAssignee,
            priority,
            status,
            status,
            due_date || null,
            id,
            req.userId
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

            logActivity(
                req.userId,
                project_id,
                id,
                'task_updated',
                `Updated task "${title.trim()}"`
            );

            // Create task update notification
            const notificationSql = `
                INSERT INTO notifications
                (user_id, project_id, task_id, title, message, type)
                VALUES (?, ?, ?, ?, ?, ?)
            `;

            const notificationValues = [
                req.userId,
                project_id,
                id,
                'Task Updated',
                `You updated the task: "${title.trim()}"`,
                'task_updated'
            ];

            db.query(
                notificationSql,
                notificationValues,
                (notificationErr, notificationResult) => {
                    if (notificationErr) {
                        console.error(
                            'Task update notification error:',
                            notificationErr.message
                        );
                    } else {
                        console.log(
                            'Task update notification inserted. ID:',
                            notificationResult.insertId
                        );
                    }
                }
            );

            // Create reassignment notification only if assignee changed
            if (previousAssignee !== newAssignee && newAssignee) {
                const assignmentSql = `
                    INSERT INTO notifications
                    (user_id, project_id, task_id, title, message, type)
                    VALUES (?, ?, ?, ?, ?, ?)
                `;

                const assignmentValues = [
                    req.userId,
                    project_id,
                    id,
                    'Task Reassigned',
                    `You reassigned "${title.trim()}" from ${
                        previousAssignee || 'Unassigned'
                    } to ${newAssignee}.`,
                    'task_reassigned'
                ];

                db.query(assignmentSql, assignmentValues, (assignmentErr) => {
                    if (assignmentErr) {
                        console.error(
                            'Task reassignment notification error:',
                            assignmentErr.message
                        );
                    } else {
                        console.log(
                            'Task reassignment notification created for:',
                            newAssignee
                        );
                    }
                });
            }

            res.json({
                success: true,
                message: 'Task updated successfully'
            });
        });
    });
});

// ==========================================
// DELETE TASK
// ==========================================

router.delete('/:id', (req, res) => {
    const { id } = req.params;

    // Retrieve task details before deletion
    db.query(
        `
        SELECT tasks.project_id, tasks.title
        FROM tasks
        INNER JOIN projects ON tasks.project_id = projects.id
        WHERE tasks.id = ?
          AND projects.user_id = ?
        `,
        [id, req.userId],
        (selectErr, tasks) => {
            if (selectErr) {
                console.error('Find task error:', selectErr.message);

                return res.status(500).json({
                    success: false,
                    message: 'Could not find task'
                });
            }

            if (tasks.length === 0) {
                return res.status(404).json({
                    success: false,
                    message: 'Task not found'
                });
            }

            const task = tasks[0];

            db.query(
                `
                DELETE tasks
                FROM tasks
                INNER JOIN projects ON tasks.project_id = projects.id
                WHERE tasks.id = ?
                  AND projects.user_id = ?
                `,
                [id, req.userId],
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

                    // Log task deletion
                logActivity(
                    req.userId,
                    task.project_id,
                    id,
                    'task_deleted',
                    `Deleted task "${task.title}"`
                );

                // Create task deletion notification
                const notificationSql = `
                    INSERT INTO notifications
                    (user_id, project_id, task_id, title, message, type)
                    VALUES (?, ?, ?, ?, ?, ?)
                `;

                const notificationValues = [
                    req.userId,
                    task.project_id,
                    id,
                    'Task Deleted',
                    `You deleted the task: "${task.title}"`,
                    'task_deleted'
                ];

                db.query(
                    notificationSql,
                    notificationValues,
                    (notificationErr, notificationResult) => {
                        if (notificationErr) {
                            console.error(
                                'Task deletion notification error:',
                                notificationErr.message
                            );
                        } else {
                            console.log(
                                'Task deletion notification inserted. ID:',
                                notificationResult.insertId
                            );
                        }
                    }
                );

                res.json({
                    success: true,
                    message: 'Task deleted successfully'
                });
                }
            );
        }
    );
});

// ==========================================
// GET COMMENTS
// ==========================================

router.get('/:id/comments', (req, res) => {
    const { id } = req.params;

    const sql = `
        SELECT task_comments.*
        FROM task_comments
        INNER JOIN tasks
            ON task_comments.task_id = tasks.id
        INNER JOIN projects
            ON tasks.project_id = projects.id
        WHERE task_comments.task_id = ?
          AND projects.user_id = ?
        ORDER BY task_comments.created_at ASC
    `;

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

// ==========================================
// ADD COMMENT
// ==========================================


router.post('/:id/comments', (req, res) => {
    const { id } = req.params;
    const { comment, author_name } = req.body;

    if (!comment || !comment.trim()) {
        return res.status(400).json({
            success: false,
            message: 'Comment cannot be empty'
        });
    }

    // Verify task ownership and retrieve project ID
    db.query(
        `
        SELECT tasks.id, tasks.project_id
        FROM tasks
        INNER JOIN projects
            ON tasks.project_id = projects.id
        WHERE tasks.id = ?
          AND projects.user_id = ?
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

                    logActivity(
                        req.userId,
                        tasks[0].project_id,
                        id,
                        'comment_added',
                        `Added a comment to task ID ${id}`
                    );

                    // Create comment notification
                    const notificationSql = `
                        INSERT INTO notifications
                        (user_id, project_id, task_id, title, message, type)
                        VALUES (?, ?, ?, ?, ?, ?)
                    `;

                    const notificationValues = [
                        req.userId,
                        tasks[0].project_id,
                        id,
                        'New Comment Added',
                        `You added a comment to task ID ${id}`,
                        'comment_added'
                    ];

                    db.query(
                        notificationSql,
                        notificationValues,
                        (notificationErr, notificationResult) => {
                            if (notificationErr) {
                                console.error(
                                    'Comment notification error:',
                                    notificationErr.message
                                );
                            } else {
                                console.log(
                                    'Comment notification inserted. ID:',
                                    notificationResult.insertId
                                );
                            }
                        }
                    );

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

// ==========================================
// DELETE COMMENT
// ==========================================


router.delete('/:taskId/comments/:commentId', (req, res) => {
    const { taskId, commentId } = req.params;

    // Retrieve comment and project details before deletion
    db.query(
        `
        SELECT
            task_comments.comment,
            tasks.project_id
        FROM task_comments
        INNER JOIN tasks
            ON task_comments.task_id = tasks.id
        INNER JOIN projects
            ON tasks.project_id = projects.id
        WHERE task_comments.id = ?
          AND task_comments.task_id = ?
          AND projects.user_id = ?
        `,
        [commentId, taskId, req.userId],
        (selectErr, comments) => {
            if (selectErr) {
                console.error('Find comment error:', selectErr.message);

                return res.status(500).json({
                    success: false,
                    message: 'Could not find comment'
                });
            }

            if (comments.length === 0) {
                return res.status(404).json({
                    success: false,
                    message: 'Comment not found'
                });
            }

            const commentData = comments[0];

            const sql = `
                DELETE task_comments
                FROM task_comments
                INNER JOIN tasks
                    ON task_comments.task_id = tasks.id
                INNER JOIN projects
                    ON tasks.project_id = projects.id
                WHERE task_comments.id = ?
                  AND task_comments.task_id = ?
                  AND projects.user_id = ?
            `;

            db.query(
                sql,
                [commentId, taskId, req.userId],
                (err, result) => {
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

                    // Log comment deletion
                    logActivity(
                        req.userId,
                        commentData.project_id,
                        taskId,
                        'comment_deleted',
                        `Deleted a comment from task ID ${taskId}`
                    );

                    // Create comment deletion notification
                    const notificationSql = `
                        INSERT INTO notifications
                        (user_id, project_id, task_id, title, message, type)
                        VALUES (?, ?, ?, ?, ?, ?)
                    `;

                    const notificationValues = [
                        req.userId,
                        commentData.project_id,
                        taskId,
                        'Comment Deleted',
                        `You deleted a comment from task ID ${taskId}`,
                        'comment_deleted'
                    ];

                    db.query(
                        notificationSql,
                        notificationValues,
                        (notificationErr, notificationResult) => {
                            if (notificationErr) {
                                console.error(
                                    'Comment deletion notification error:',
                                    notificationErr.message
                                );
                            } else {
                                console.log(
                                    'Comment deletion notification inserted. ID:',
                                    notificationResult.insertId
                                );
                            }
                        }
                    );

                    res.json({
                        success: true,
                        message: 'Comment deleted successfully'
                    });
                }
            );
        }
    );
});

// ==========================================
// TEST COMMENTS ROUTE
// ==========================================

router.get('/test-comments', (req, res) => {
    res.json({
        success: true,
        message: 'Task comments route is working!'
    });
});

module.exports = router;
