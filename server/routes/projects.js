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

// Get only the signed-in user's projects
router.get('/', (req, res) => {
    const sql = `
        SELECT * FROM projects
        WHERE user_id = ?
        ORDER BY id DESC
    `;

    db.query(sql, [req.userId], (err, results) => {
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
            projects: results
        });
    });
});

// Create a project for the signed-in user
router.post('/', (req, res) => {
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

    console.log('CREATE PROJECT - Clerk User ID:', req.userId);
    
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

        res.status(201).json({
            success: true,
            message: 'Project created successfully',
            id: result.insertId
        });
    });
});

// Update only the signed-in user's project
router.put('/:id', (req, res) => {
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

        res.json({
            success: true,
            message: 'Project updated successfully'
        });
    });
});

// Delete only the signed-in user's project
router.delete('/:id', (req, res) => {
    const { id } = req.params;

    const sql = `
        DELETE FROM projects
        WHERE id = ? AND user_id = ?
    `;

    db.query(sql, [id, req.userId], (err, result) => {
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

        res.json({
            success: true,
            message: 'Project deleted successfully'
        });
    });
});

module.exports = router;
