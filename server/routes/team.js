const express = require('express');
const router = express.Router();
const db = require('../db');
const { getAuth } = require('@clerk/express');

// Require signed-in user
router.use((req, res, next) => {
    const { userId } = getAuth(req);

    if (!userId) {
        return res.status(401).json({
            success: false,
            message: 'Please sign in to access team members'
        });
    }

    req.userId = userId;
    next();
});

// Get team members belonging to the signed-in user
router.get('/', (req, res) => {
    const sql = `
        SELECT id, name, email, role, user_id, created_at
        FROM team_members
        WHERE owner_user_id = ?
        ORDER BY id ASC
    `;

    db.query(sql, [req.userId], (err, results) => {
        if (err) {
            console.error('GET TEAM ERROR:', err);

            return res.status(500).json({
                success: false,
                message: 'Could not load team members'
            });
        }

        res.json({
            success: true,
            count: results.length,
            members: results
        });
    });
});

// Add a team member placeholder
router.post('/', (req, res) => {
    const { name, email, role } = req.body;

    if (!name || !name.trim()) {
        return res.status(400).json({
            success: false,
            message: 'Member name is required'
        });
    }

    const sql = `
        INSERT INTO team_members
        (owner_user_id, name, email, role)
        VALUES (?, ?, ?, ?)
    `;

    const values = [
        req.userId,
        name.trim(),
        email && email.trim() ? email.trim() : null,
        role || 'Member'
    ];

    db.query(sql, values, (err, result) => {
        if (err) {
            console.error('ADD TEAM MEMBER ERROR:', err);

            return res.status(500).json({
                success: false,
                message: 'Could not add team member'
            });
        }

        res.status(201).json({
            success: true,
            message: 'Team member added successfully',
            id: result.insertId
        });
    });
});

// Update a team member
router.put('/:id', (req, res) => {
    const { id } = req.params;
    const { name, email, role } = req.body;

    if (!name || !name.trim()) {
        return res.status(400).json({
            success: false,
            message: 'Member name is required'
        });
    }

    const sql = `
        UPDATE team_members
        SET name = ?, email = ?, role = ?
        WHERE id = ? AND owner_user_id = ?
    `;

    const values = [
        name.trim(),
        email && email.trim() ? email.trim() : null,
        role || 'Member',
        id,
        req.userId
    ];

    db.query(sql, values, (err, result) => {
        if (err) {
            console.error('UPDATE TEAM MEMBER ERROR:', err);

            return res.status(500).json({
                success: false,
                message: 'Could not update team member'
            });
        }

        if (result.affectedRows === 0) {
            return res.status(404).json({
                success: false,
                message: 'Team member not found'
            });
        }

        res.json({
            success: true,
            message: 'Team member updated successfully'
        });
    });
});

// Delete a team member
router.delete('/:id', (req, res) => {
    const { id } = req.params;

    const sql = `
        DELETE FROM team_members
        WHERE id = ? AND owner_user_id = ?
    `;

    db.query(sql, [id, req.userId], (err, result) => {
        if (err) {
            console.error('DELETE TEAM MEMBER ERROR:', err);

            return res.status(500).json({
                success: false,
                message: 'Could not delete team member'
            });
        }

        if (result.affectedRows === 0) {
            return res.status(404).json({
                success: false,
                message: 'Team member not found'
            });
        }

        res.json({
            success: true,
            message: 'Team member deleted successfully'
        });
    });
});

module.exports = router;