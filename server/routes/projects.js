const express = require('express');
const router = express.Router();
const db = require('../db');
const { getAuth } = require('@clerk/express');

// Require a signed-in Clerk user for every project operation
router.use((req, res, next) => {
    const { userId } = getAuth(req);

    if (!userId) {
        return res.status(401).json({
            success: false,
            message: 'Please sign in to access projects'
        });
    }

    req.userId = userId;
    next();
});

// Create a notification without interrupting the main operation
const createNotification = (userId, projectId, title, message, type) => {
    const sql = `
        INSERT INTO notifications
        (user_id, project_id, title, message, type)
        VALUES (?, ?, ?, ?, ?)
    `;

    db.query(
        sql,
        [userId, projectId, title, message, type],
        (err) => {
            if (err) {
                console.error('Project notification error:', err);
            }
        }
    );
};

const requireAdmin = (req, res, next) => {
    const sql = `
        SELECT role
        FROM team_members
        WHERE user_id = ?
          AND invitation_status = 'accepted'
        LIMIT 1
    `;

    db.query(sql, [req.userId], (err, rows) => {
        if (err) {
            console.error(err);
            return res.status(500).json({
                success: false,
                message: 'Could not verify user role'
            });
        }

        if (rows.length === 0 || rows[0].role !== 'Admin') {
            return res.status(403).json({
                success: false,
                message: 'Only Admin can perform this operation'
            });
        }

        next();
    });
};

// Get projects for Admin and accepted Team Members
router.get('/', (req, res) => {
    const membershipSql = `
        SELECT owner_user_id, role
        FROM team_members
        WHERE user_id = ?
          AND invitation_status = 'accepted'
        LIMIT 1
    `;

    db.query(membershipSql, [req.userId], (memberErr, members) => {
        if (memberErr) {
            console.error(memberErr);
            return res.status(500).json({
                success: false,
                message: 'Could not verify team membership'
            });
        }

        if (members.length === 0) {
            return res.status(403).json({
                success: false,
                message: 'You are not an accepted team member'
            });
        }

        const ownerId = members[0].role === 'Admin'
            ? req.userId
            : members[0].owner_user_id;

        const projectsSql = `
            SELECT * FROM projects
            WHERE user_id = ?
            ORDER BY id DESC
        `;

        db.query(projectsSql, [ownerId], (err, results) => {
            if (err) {
                console.error(err);
                return res.status(500).json({
                    success: false,
                    message: 'Could not load projects'
                });
            }

            res.json({
                success: true,
                count: results.length,
                role: members[0].role,
                projects: results
            });
        });
    });
});

// Create a project - Admin only
router.post('/', (req, res) => {
    const roleSql = `
        SELECT role
        FROM team_members
        WHERE user_id = ?
          AND invitation_status = 'accepted'
        LIMIT 1
    `;

    db.query(roleSql, [req.userId], (roleErr, roleRows) => {
        if (roleErr) {
            console.error(roleErr);
            return res.status(500).json({
                success: false,
                message: 'Could not verify user role'
            });
        }

        if (roleRows.length === 0 || roleRows[0].role !== 'Admin') {
            return res.status(403).json({
                success: false,
                message: 'Only Admin can create projects'
            });
        }

        const {
            name,
            description,
            progress,
            status,
            category,
            team,
            deadline
        } = req.body;

        if (!name || !name.trim()) {
            return res.status(400).json({
                success: false,
                message: 'Project name is required'
            });
        }

        const sql = `
            INSERT INTO projects
            (user_id, name, description, progress, status, category, team, deadline)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        `;

        const values = [
            req.userId,
            name.trim(),
            description || '',
            progress ?? 0,
            status || 'Planning',
            category || 'General',
            team || 'Not assigned',
            deadline || null
        ];

        db.query(sql, values, (err, result) => {
            if (err) {
                console.error(err);
                return res.status(500).json({
                    success: false,
                    message: 'Could not create project'
                });
            }

            createNotification(
                req.userId,
                result.insertId,
                'Project Created',
                `You created a new project: "${name.trim()}".`,
                'project_created'
            );

            res.status(201).json({
                success: true,
                message: 'Project created successfully',
                id: result.insertId
            });
        });
    });
});

// Update a project
router.put('/:id', requireAdmin, (req, res) => {
    const { id } = req.params;
    const {
        name,
        description,
        progress,
        status,
        category,
        team,
        deadline
    } = req.body;

    if (!name || !name.trim()) {
        return res.status(400).json({
            success: false,
            message: 'Project name is required'
        });
    }

    const sql = `
        UPDATE projects
        SET name = ?, description = ?, progress = ?,
            status = ?, category = ?, team = ?, deadline = ?
        WHERE id = ? AND user_id = ?
    `;

    const values = [
        name.trim(),
        description || '',
        progress ?? 0,
        status || 'Planning',
        category || 'General',
        team || 'Not assigned',
        deadline || null,
        id,
        req.userId
    ];

    db.query(sql, values, (err, result) => {
        if (err) {
            console.error(err);
            return res.status(500).json({
                success: false,
                message: 'Could not update project'
            });
        }

        if (result.affectedRows === 0) {
            return res.status(404).json({
                success: false,
                message: 'Project not found'
            });
        }

        createNotification(
            req.userId,
            id,
            'Project Updated',
            `You updated the project: "${name.trim()}".`,
            'project_updated'
        );

        res.json({
            success: true,
            message: 'Project updated successfully'
        });
    });
});

// Delete a project
router.delete('/:id', requireAdmin, (req, res) => {
    const { id } = req.params;

    // Get the project name before deleting it
    const selectSql = `
        SELECT name FROM projects
        WHERE id = ? AND user_id = ?
    `;

    db.query(selectSql, [id, req.userId], (selectErr, projects) => {
        if (selectErr) {
            console.error(selectErr);
            return res.status(500).json({
                success: false,
                message: 'Could not find project'
            });
        }

        if (projects.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Project not found'
            });
        }

        const projectName = projects[0].name;

        const deleteSql = `
            DELETE FROM projects
            WHERE id = ? AND user_id = ?
        `;

        db.query(deleteSql, [id, req.userId], (err, result) => {
            if (err) {
                console.error(err);
                return res.status(500).json({
                    success: false,
                    message: 'Could not delete project'
                });
            }

            if (result.affectedRows === 0) {
                return res.status(404).json({
                    success: false,
                    message: 'Project not found'
                });
            }

            createNotification(
                req.userId,
                null,
                'Project Deleted',
                `You deleted the project: "${projectName}".`,
                'project_deleted'
            );

            res.json({
                success: true,
                message: 'Project deleted successfully'
            });
        });
    });
});

module.exports = router;
