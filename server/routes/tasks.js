const express = require('express');
const router = express.Router();

console.log('TASKS ROUTE FILE LOADED');

const db = require('../db');
const { getAuth } = require('@clerk/express');

// ==========================================
// ACTIVITY LOGGING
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
// NOTIFICATION HELPER
// ==========================================

function createNotification(userId, projectId, taskId, title, message, type) {
    if (!userId) return;

    const sql = `
        INSERT INTO notifications
        (user_id, project_id, task_id, title, message, type)
        VALUES (?, ?, ?, ?, ?, ?)
    `;

    db.query(
        sql,
        [userId, projectId, taskId || null, title, message, type],
        (err) => {
            if (err) {
                console.error('Notification error:', err.message);
            }
        }
    );
}

// ==========================================
// GET ACCEPTED TEAM MEMBERSHIP
// ==========================================

function getMembership(userId, callback) {
    const sql = `
        SELECT id, user_id, name, role, owner_user_id
        FROM team_members
        WHERE user_id = ?
          AND invitation_status = 'accepted'
        LIMIT 1
    `;

    db.query(sql, [userId], (err, rows) => {
        if (err) {
            return callback(err);
        }

        if (!rows.length) {
            return callback(null, null);
        }

        callback(null, rows[0]);
    });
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
// Admin: All tasks in owned projects
// Member: Only tasks assigned to them
// ==========================================

router.get('/', (req, res) => {
    getMembership(req.userId, (roleErr, member) => {
        if (roleErr) {
            console.error('Membership lookup error:', roleErr.message);

            return res.status(500).json({
                success: false,
                message: 'Could not verify user role'
            });
        }

        if (!member) {
            return res.status(403).json({
                success: false,
                message: 'No accepted team membership found'
            });
        }

        const isAdmin = member.role === 'Admin';
        const ownerId = isAdmin ? req.userId : member.owner_user_id;

        if (!ownerId) {
            return res.status(403).json({
                success: false,
                message: 'Team owner not found'
            });
        }

        let sql = `
            SELECT
                tasks.*,
                projects.name AS project_name
            FROM tasks
            INNER JOIN projects
                ON tasks.project_id = projects.id
            WHERE projects.user_id = ?
        `;

        const values = [ownerId];

        if (!isAdmin) {
            sql += ' AND tasks.assigned_to = ?';
            values.push(member.name);
        }

        const { project_id, status, priority, search } = req.query;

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
            sql += `
                AND (
                    tasks.title LIKE ?
                    OR tasks.description LIKE ?
                )
            `;

            values.push(`%${search}%`, `%${search}%`);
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
                role: member.role,
                count: results.length,
                tasks: results
            });
        });
    });
});

// ==========================================
// CREATE TASK
// ADMIN ONLY
// ==========================================

router.post('/', (req, res) => {
    getMembership(req.userId, (roleErr, member) => {
        if (roleErr) {
            console.error(roleErr.message);

            return res.status(500).json({
                success: false,
                message: 'Could not verify user role'
            });
        }

        if (!member || member.role !== 'Admin') {
            return res.status(403).json({
                success: false,
                message: 'Only Admin can create tasks'
            });
        }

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

        // Verify that the project belongs to this Admin
        db.query(
            'SELECT id FROM projects WHERE id = ? AND user_id = ?',
            [project_id, req.userId],
            (projectErr, projects) => {
                if (projectErr) {
                    console.error(projectErr.message);

                    return res.status(500).json({
                        success: false,
                        message: 'Could not verify project'
                    });
                }

                if (!projects.length) {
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
                        due_date,
                        completed_at
                    )
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                `;

                const values = [
                    project_id,
                    title.trim(),
                    description || '',
                    assigned_to || null,
                    taskPriority,
                    taskStatus,
                    due_date || null,
                    taskStatus === 'Completed' ? new Date() : null
                ];

                db.query(sql, values, (err, result) => {
                    if (err) {
                        console.error('Create task error:', err.message);

                        return res.status(500).json({
                            success: false,
                            message: 'Could not create task'
                        });
                    }

                    const taskId = result.insertId;

                    logActivity(
                        req.userId,
                        project_id,
                        taskId,
                        'task_created',
                        `Created task "${title.trim()}"`
                    );

                    createNotification(
                        req.userId,
                        project_id,
                        taskId,
                        'New Task Created',
                        `You created a new task: "${title.trim()}"`,
                        'task_created'
                    );

                    // Notify the actual accepted assignee
                    if (assigned_to) {
                        const assigneeSql = `
                            SELECT user_id
                            FROM team_members
                            WHERE owner_user_id = ?
                              AND name = ?
                              AND invitation_status = 'accepted'
                              AND user_id IS NOT NULL
                            LIMIT 1
                        `;

                        db.query(
                            assigneeSql,
                            [req.userId, assigned_to],
                            (assigneeErr, assignees) => {
                                if (assigneeErr) {
                                    console.error(
                                        'Assignee lookup error:',
                                        assigneeErr.message
                                    );
                                } else if (assignees.length) {
                                    createNotification(
                                        assignees[0].user_id,
                                        project_id,
                                        taskId,
                                        'Task Assigned',
                                        `A task was assigned to you: "${title.trim()}"`,
                                        'task_assigned'
                                    );
                                }
                            }
                        );
                    }

                    return res.status(201).json({
                        success: true,
                        message: 'Task created successfully',
                        id: taskId
                    });
                });
            }
        );
    });
});

// ==========================================
// UPDATE TASK
// Admin: Edit all task details
// Member: Update status of assigned tasks only
// ==========================================

router.put('/:id', (req, res) => {
    console.log('TASK PUT ROUTE HIT:', req.params.id, req.body);
    const { id } = req.params;

    getMembership(req.userId, (roleErr, member) => {
        if (roleErr) {
            console.error(roleErr.message);

            return res.status(500).json({
                success: false,
                message: 'Could not verify user role'
            });
        }

        if (!member) {
            return res.status(403).json({
                success: false,
                message: 'No accepted team membership found'
            });
        }

        const isAdmin = member.role === 'Admin';
        const ownerId = isAdmin ? req.userId : member.owner_user_id;

        if (!ownerId) {
            return res.status(403).json({
                success: false,
                message: 'Team owner not found'
            });
        }

        const { status } = req.body;
        const allowedStatuses = ['To Do', 'In Progress', 'Completed'];

        if (!allowedStatuses.includes(status)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid task status'
            });
        }

        // ==========================================
        // TEAM MEMBER: STATUS UPDATE ONLY
        // ==========================================

        if (!isAdmin) {
            const checkSql = `
                SELECT tasks.id, tasks.project_id, tasks.title, tasks.status
                FROM tasks
                INNER JOIN projects
                    ON tasks.project_id = projects.id
                WHERE tasks.id = ?
                  AND projects.user_id = ?
                  AND tasks.assigned_to = ?
            `;

            db.query(
                checkSql,
                [id, ownerId, member.name],
                (checkErr, tasks) => {
                    if (checkErr) {
                        console.error(checkErr.message);

                        return res.status(500).json({
                            success: false,
                            message: 'Could not verify assigned task'
                        });
                    }

                    if (!tasks.length) {
                        return res.status(403).json({
                            success: false,
                            message: 'You can only update tasks assigned to you'
                        });
                    }

                    const task = tasks[0];

                    const updateSql = `
                        UPDATE tasks
                        SET status = ?,
                            completed_at = CASE
                                WHEN ? = 'Completed'
                                THEN COALESCE(completed_at, CURRENT_TIMESTAMP)
                                ELSE NULL
                            END
                        WHERE id = ?
                    `;

                    db.query(
                        updateSql,
                        [status, status, id],
                        (updateErr, result) => {
                            if (updateErr) {
                                console.error(updateErr.message);

                                return res.status(500).json({
                                    success: false,
                                    message: 'Could not update task status'
                                });
                            }

                            if (!result.affectedRows) {
                                return res.status(404).json({
                                    success: false,
                                    message: 'Task not found'
                                });
                            }

                            if (task.status !== status) {
                                logActivity(
                                    req.userId,
                                    task.project_id,
                                    id,
                                    'task_status_changed',
                                    `Changed status from "${task.status}" to "${status}" for task "${task.title}"`
                                );
                            }

                            createNotification(
                                ownerId,
                                task.project_id,
                                id,
                                'Task Status Updated',
                                `${member.name} updated "${task.title}" to ${status}`,
                                'task_updated'
                            );

                            return res.json({
                                success: true,
                                message: 'Task status updated successfully'
                            });
                        }
                    );
                }
            );

            return;
        }

        // ==========================================
        // ADMIN: UPDATE ALL TASK DETAILS
        // ==========================================

        const {
            project_id,
            title,
            description,
            assigned_to,
            priority,
            due_date
        } = req.body;

        if (!project_id || !title || !title.trim()) {
            return res.status(400).json({
                success: false,
                message: 'Project ID and task title are required'
            });
        }

        const allowedPriorities = ['Low', 'Medium', 'High'];

        if (!allowedPriorities.includes(req.body.priority)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid task priority'
            });
        }

        const previousSql = `
            SELECT
                tasks.project_id,
                tasks.title,
                tasks.assigned_to,
                tasks.priority,
                tasks.status,
                tasks.due_date
            FROM tasks
            INNER JOIN projects
                ON projects.id = tasks.project_id
            WHERE tasks.id = ?
            AND projects.user_id = ?
        `;
        
        db.query(
            previousSql,
            [id, req.userId],
            (previousErr, previousRows) => {
                if (previousErr) {
                    console.error(previousErr.message);

                    return res.status(500).json({
                        success: false,
                        message: 'Could not retrieve previous task details'
                    });
                }

                if (!previousRows.length) {
                    return res.status(404).json({
                        success: false,
                        message: 'Task not found'
                    });
                }

                // Verify destination project belongs to Admin
                db.query(
                    'SELECT id FROM projects WHERE id = ? AND user_id = ?',
                    [project_id, req.userId],
                    (projectErr, projects) => {
                        if (projectErr) {
                            console.error(projectErr.message);

                            return res.status(500).json({
                                success: false,
                                message: 'Could not verify destination project'
                            });
                        }

                        if (!projects.length) {
                            return res.status(403).json({
                                success: false,
                                message: 'You do not have access to the destination project'
                            });
                        }

                        const previousTask = previousRows[0];

                        const previousAssignee = previousTask.assigned_to || null;
                        const newAssignee = assigned_to || null;

                        const normalizeDate = (value) => {
                            if (!value) return null;

                            if (value instanceof Date) {
                                return value.toISOString().slice(0, 10);
                            }

                            return String(value).slice(0, 10);
                        };

                        const previousDueDate = normalizeDate(previousTask.due_date);
                        const newDueDate = normalizeDate(due_date);

                        const updateSql = `
                            UPDATE tasks
                            SET project_id = ?,
                                title = ?,
                                description = ?,
                                assigned_to = ?,
                                priority = ?,
                                status = ?,
                                completed_at = CASE
                                    WHEN ? = 'Completed'
                                    THEN COALESCE(completed_at, CURRENT_TIMESTAMP)
                                    ELSE NULL
                                END,
                                due_date = ?
                            WHERE id = ?
                              AND project_id IN (
                                  SELECT id
                                  FROM projects
                                  WHERE user_id = ?
                              )
                        `;

                        const values = [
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

                        db.query(
                            updateSql,
                            values,
                            (updateErr, result) => {
                                if (updateErr) {
                                    console.error(updateErr.message);

                                    return res.status(500).json({
                                        success: false,
                                        message: 'Could not update task'
                                    });
                                }

                                if (!result.affectedRows) {
                                    return res.status(404).json({
                                        success: false,
                                        message: 'Task not found'
                                    });
                                }

                                let hasTrackedChanges = false;

                                console.log('TASK CHANGE DEBUG:', {
                                    oldStatus: previousTask.status,
                                    newStatus: status,
                                    oldPriority: previousTask.priority,
                                    newPriority: priority
                                });

                                if (previousTask.status !== status) {
                                    logActivity(
                                        req.userId,
                                        project_id,
                                        id,
                                        'task_status_changed',
                                        `Changed status from "${previousTask.status}" to "${status}" for task "${title.trim()}"`
                                    );
                                    hasTrackedChanges = true;
                                }

                                if (previousTask.priority !== priority) {
                                    logActivity(
                                        req.userId,
                                        project_id,
                                        id,
                                        'task_priority_changed',
                                        `Changed priority from "${previousTask.priority}" to "${priority}" for task "${title.trim()}"`
                                    );
                                    hasTrackedChanges = true;
                                }

                                if (previousAssignee !== newAssignee) {
                                    logActivity(
                                        req.userId,
                                        project_id,
                                        id,
                                        'task_assigned',
                                        `Changed assignee from "${previousAssignee || 'Unassigned'}" to "${newAssignee || 'Unassigned'}" for task "${title.trim()}"`
                                    );
                                    hasTrackedChanges = true;
                                }

                                if (previousDueDate !== newDueDate) {
                                    logActivity(
                                        req.userId,
                                        project_id,
                                        id,
                                        'task_due_date_changed',
                                        `Changed due date from "${previousDueDate || 'No due date'}" to "${newDueDate || 'No due date'}" for task "${title.trim()}"`
                                    );
                                    hasTrackedChanges = true;
                                }

                                if (!hasTrackedChanges) {
                                    logActivity(
                                        req.userId,
                                        project_id,
                                        id,
                                        'task_updated',
                                        `Updated task "${title.trim()}"`
                                    );
                                }

                                createNotification(
                                    req.userId,
                                    project_id,
                                    id,
                                    'Task Updated',
                                    `You updated the task: "${title.trim()}"`,
                                    'task_updated'
                                );

                                // Notify the new assignee if assignment changed
                                if (
                                    previousAssignee !== newAssignee &&
                                    newAssignee
                                ) {
                                    const assigneeSql = `
                                        SELECT user_id
                                        FROM team_members
                                        WHERE owner_user_id = ?
                                          AND name = ?
                                          AND invitation_status = 'accepted'
                                          AND user_id IS NOT NULL
                                        LIMIT 1
                                    `;

                                    db.query(
                                        assigneeSql,
                                        [req.userId, newAssignee],
                                        (assigneeErr, assignees) => {
                                            if (assigneeErr) {
                                                console.error(
                                                    assigneeErr.message
                                                );
                                            } else if (assignees.length) {
                                                createNotification(
                                                    assignees[0].user_id,
                                                    project_id,
                                                    id,
                                                    'Task Assigned',
                                                    `A task was assigned to you: "${title.trim()}"`,
                                                    'task_assigned'
                                                );
                                            }
                                        }
                                    );
                                }

                                return res.json({
                                    success: true,
                                    message: 'Task updated successfully'
                                });
                            }
                        );
                    }
                );
            }
        );
    });
});

// ==========================================
// DELETE TASK
// ADMIN ONLY
// ==========================================

router.delete('/:id', (req, res) => {
    const { id } = req.params;

    getMembership(req.userId, (roleErr, member) => {
        if (roleErr) {
            console.error(roleErr.message);

            return res.status(500).json({
                success: false,
                message: 'Could not verify user role'
            });
        }

        if (!member || member.role !== 'Admin') {
            return res.status(403).json({
                success: false,
                message: 'Only Admin can delete tasks'
            });
        }

        const selectSql = `
            SELECT tasks.project_id, tasks.title
            FROM tasks
            INNER JOIN projects
                ON tasks.project_id = projects.id
            WHERE tasks.id = ?
              AND projects.user_id = ?
        `;

        db.query(
            selectSql,
            [id, req.userId],
            (selectErr, tasks) => {
                if (selectErr) {
                    console.error(selectErr.message);

                    return res.status(500).json({
                        success: false,
                        message: 'Could not find task'
                    });
                }

                if (!tasks.length) {
                    return res.status(404).json({
                        success: false,
                        message: 'Task not found'
                    });
                }

                const task = tasks[0];

                const deleteSql = `
                    DELETE FROM tasks
                    WHERE id = ?
                      AND project_id IN (
                          SELECT id
                          FROM projects
                          WHERE user_id = ?
                      )
                `;

                db.query(
                    deleteSql,
                    [id, req.userId],
                    (err, result) => {
                        if (err) {
                            console.error(err.message);

                            return res.status(500).json({
                                success: false,
                                message: 'Could not delete task'
                            });
                        }

                        if (!result.affectedRows) {
                            return res.status(404).json({
                                success: false,
                                message: 'Task not found'
                            });
                        }

                        logActivity(
                            req.userId,
                            task.project_id,
                            id,
                            'task_deleted',
                            `Deleted task "${task.title}"`
                        );

                        createNotification(
                            req.userId,
                            task.project_id,
                            id,
                            'Task Deleted',
                            `You deleted the task: "${task.title}"`,
                            'task_deleted'
                        );

                        return res.json({
                            success: true,
                            message: 'Task deleted successfully'
                        });
                    }
                );
            }
        );
    });
});

// ==========================================
// GET TASK COMMENTS
// Admin: All tasks in owned projects
// Member: Assigned tasks only
// ==========================================

router.get('/:id/comments', (req, res) => {
    const { id } = req.params;

    getMembership(req.userId, (roleErr, member) => {
        if (roleErr) {
            console.error(roleErr.message);

            return res.status(500).json({
                success: false,
                message: 'Could not verify user role'
            });
        }

        if (!member) {
            return res.status(403).json({
                success: false,
                message: 'No accepted team membership found'
            });
        }

        const ownerId = member.role === 'Admin'
            ? req.userId
            : member.owner_user_id;

        let sql = `
            SELECT task_comments.*
            FROM task_comments
            INNER JOIN tasks
                ON task_comments.task_id = tasks.id
            INNER JOIN projects
                ON tasks.project_id = projects.id
            WHERE task_comments.task_id = ?
              AND projects.user_id = ?
        `;

        const values = [id, ownerId];

        if (member.role !== 'Admin') {
            sql += ' AND tasks.assigned_to = ?';
            values.push(member.name);
        }

        sql += ' ORDER BY task_comments.created_at ASC';

        db.query(sql, values, (err, results) => {
            if (err) {
                console.error(err.message);

                return res.status(500).json({
                    success: false,
                    message: 'Could not load comments'
                });
            }

            return res.json({
                success: true,
                count: results.length,
                comments: results
            });
        });
    });
});

// ==========================================
// ADD TASK COMMENT
// Admin: Any task in owned projects
// Member: Assigned tasks only
// ==========================================

router.post('/:id/comments', (req, res) => {
    const { id } = req.params;
    const { comment } = req.body;

    if (!comment || !comment.trim()) {
        return res.status(400).json({
            success: false,
            message: 'Comment cannot be empty'
        });
    }

    getMembership(req.userId, (roleErr, member) => {
        if (roleErr) {
            console.error(roleErr.message);

            return res.status(500).json({
                success: false,
                message: 'Could not verify user role'
            });
        }

        if (!member) {
            return res.status(403).json({
                success: false,
                message: 'No accepted team membership found'
            });
        }

        const ownerId = member.role === 'Admin'
            ? req.userId
            : member.owner_user_id;

        let checkSql = `
            SELECT tasks.id, tasks.project_id
            FROM tasks
            INNER JOIN projects
                ON tasks.project_id = projects.id
            WHERE tasks.id = ?
              AND projects.user_id = ?
        `;

        const checkValues = [id, ownerId];

        if (member.role !== 'Admin') {
            checkSql += ' AND tasks.assigned_to = ?';
            checkValues.push(member.name);
        }

        db.query(checkSql, checkValues, (err, tasks) => {
            if (err) {
                console.error(err.message);

                return res.status(500).json({
                    success: false,
                    message: 'Could not verify task'
                });
            }

            if (!tasks.length) {
                return res.status(403).json({
                    success: false,
                    message: 'You do not have access to this task'
                });
            }

            const task = tasks[0];

            const insertSql = `
                INSERT INTO task_comments
                (task_id, author_name, comment)
                VALUES (?, ?, ?)
            `;

            db.query(
                insertSql,
                [id, member.name, comment.trim()],
                (insertErr, result) => {
                    if (insertErr) {
                        console.error(insertErr.message);

                        return res.status(500).json({
                            success: false,
                            message: 'Could not add comment'
                        });
                    }

                    logActivity(
                        req.userId,
                        task.project_id,
                        id,
                        'comment_added',
                        `Added a comment to task ID ${id}`
                    );

                    createNotification(
                        ownerId,
                        task.project_id,
                        id,
                        'New Comment Added',
                        `${member.name} added a comment to task ID ${id}`,
                        'comment_added'
                    );

                    return res.status(201).json({
                        success: true,
                        message: 'Comment added successfully',
                        id: result.insertId
                    });
                }
            );
        });
    });
});

// ==========================================
// DELETE COMMENT
// ADMIN ONLY
// ==========================================

router.delete('/:taskId/comments/:commentId', (req, res) => {
    const { taskId, commentId } = req.params;

    getMembership(req.userId, (roleErr, member) => {
        if (roleErr) {
            console.error(roleErr.message);

            return res.status(500).json({
                success: false,
                message: 'Could not verify user role'
            });
        }

        if (!member || member.role !== 'Admin') {
            return res.status(403).json({
                success: false,
                message: 'Only Admin can delete comments'
            });
        }

        const selectSql = `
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
        `;

        db.query(
            selectSql,
            [commentId, taskId, req.userId],
            (selectErr, comments) => {
                if (selectErr) {
                    console.error(selectErr.message);

                    return res.status(500).json({
                        success: false,
                        message: 'Could not find comment'
                    });
                }

                if (!comments.length) {
                    return res.status(404).json({
                        success: false,
                        message: 'Comment not found'
                    });
                }

                const commentData = comments[0];

                const deleteSql = `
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
                    deleteSql,
                    [commentId, taskId, req.userId],
                    (err, result) => {
                        if (err) {
                            console.error(err.message);

                            return res.status(500).json({
                                success: false,
                                message: 'Could not delete comment'
                            });
                        }

                        if (!result.affectedRows) {
                            return res.status(404).json({
                                success: false,
                                message: 'Comment not found'
                            });
                        }

                        logActivity(
                            req.userId,
                            commentData.project_id,
                            taskId,
                            'comment_deleted',
                            `Deleted a comment from task ID ${taskId}`
                        );

                        createNotification(
                            req.userId,
                            commentData.project_id,
                            taskId,
                            'Comment Deleted',
                            `You deleted a comment from task ID ${taskId}`,
                            'comment_deleted'
                        );

                        return res.json({
                            success: true,
                            message: 'Comment deleted successfully'
                        });
                    }
                );
            }
        );
    });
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
