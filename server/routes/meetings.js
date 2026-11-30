const express = require('express');
const router = express.Router();

const db = require('../db');
const { getAuth } = require('@clerk/express');

// ==========================================
// AUTHENTICATION
// ==========================================

router.use((req, res, next) => {
    const { userId } = getAuth(req);

    if (!userId) {
        return res.status(401).json({
            success: false,
            message: 'Please sign in to access meetings'
        });
    }

    req.userId = userId;
    next();
});

// ==========================================
// GET ALL MEETINGS
// ==========================================

router.get('/', (req, res) => {
    const sql = `
        SELECT *
        FROM meetings
        WHERE owner_user_id = ?
        ORDER BY scheduled_at ASC
    `;

    db.query(sql, [req.userId], (err, results) => {
        if (err) {
            console.error('GET MEETINGS ERROR:', err.message);

            return res.status(500).json({
                success: false,
                message: 'Could not load meetings'
            });
        }

        res.json({
            success: true,
            count: results.length,
            meetings: results
        });
    });
});

// ==========================================
// CREATE MEETING
// ==========================================

router.post('/', (req, res) => {
    const {
        title,
        description,
        scheduled_at,
        participant_count
    } = req.body;

    if (!title || !title.trim()) {
        return res.status(400).json({
            success: false,
            message: 'Meeting title is required'
        });
    }

    if (!scheduled_at || isNaN(Date.parse(scheduled_at))) {
        return res.status(400).json({
            success: false,
            message: 'A valid meeting date and time are required'
        });
    }

    const roomId = `collabai-${require('crypto').randomUUID()}`;

    const sql = `
        INSERT INTO meetings
        (
            owner_user_id,
            created_by_user_id,
            title,
            description,
            scheduled_at,
            participant_count,
            room_id
        )
        VALUES (?, ?, ?, ?, ?, ?, ?)
    `;

    const values = [
        req.userId,
        req.userId,
        title.trim(),
        description || null,
        scheduled_at,
        Math.max(1, Number(participant_count) || 1),
        roomId
    ];

    db.query(sql, values, (err, result) => {
        if (err) {
            console.error('CREATE MEETING ERROR:', err.message);

            return res.status(500).json({
                success: false,
                message: 'Could not create meeting'
            });
        }

        res.status(201).json({
            success: true,
            message: 'Meeting created successfully',
            meeting: {
                id: result.insertId,
                title: title.trim(),
                room_id: roomId,
                scheduled_at,
                status: 'Scheduled'
            }
        });
    });
});

// ==========================================
// UPDATE MEETING
// ==========================================

router.put('/:id', (req, res) => {
    const { title, description, scheduled_at, participant_count } = req.body;

    if (!title || !title.trim() || !scheduled_at || isNaN(Date.parse(scheduled_at))) {
        return res.status(400).json({
            success: false,
            message: 'Valid meeting title and date are required'
        });
    }

    const sql = `
        UPDATE meetings
        SET title = ?,
            description = ?,
            scheduled_at = ?,
            participant_count = ?
        WHERE id = ? AND owner_user_id = ?
    `;

    db.query(sql, [
        title.trim(),
        description || null,
        scheduled_at,
        Math.max(1, Number(participant_count) || 1),
        req.params.id,
        req.userId
    ], (err, result) => {
        if (err) {
            console.error('UPDATE MEETING ERROR:', err.message);

            return res.status(500).json({
                success: false,
                message: 'Could not update meeting'
            });
        }

        if (result.affectedRows === 0) {
            return res.status(404).json({
                success: false,
                message: 'Meeting not found'
            });
        }

        res.json({
            success: true,
            message: 'Meeting updated successfully'
        });
    });
});

// ==========================================
// UPDATE MEETING STATUS
// ==========================================

router.patch('/:id/status', (req, res) => {
    const allowedStatuses = ['Scheduled', 'Live', 'Completed', 'Cancelled'];
    const { status } = req.body;

    if (!allowedStatuses.includes(status)) {
        return res.status(400).json({
            success: false,
            message: 'Invalid meeting status'
        });
    }

    const sql = `
        UPDATE meetings
        SET status = ?
        WHERE id = ? AND owner_user_id = ?
    `;

    db.query(sql, [status, req.params.id, req.userId], (err, result) => {
        if (err) {
            console.error('UPDATE MEETING STATUS ERROR:', err.message);

            return res.status(500).json({
                success: false,
                message: 'Could not update meeting status'
            });
        }

        if (result.affectedRows === 0) {
            return res.status(404).json({
                success: false,
                message: 'Meeting not found'
            });
        }

        res.json({
            success: true,
            message: 'Meeting status updated successfully'
        });
    });
});

// ==========================================
// DELETE MEETING
// ==========================================

router.delete('/:id', (req, res) => {
    const sql = `
        DELETE FROM meetings
        WHERE id = ? AND owner_user_id = ?
    `;

    db.query(sql, [req.params.id, req.userId], (err, result) => {
        if (err) {
            console.error('DELETE MEETING ERROR:', err.message);

            return res.status(500).json({
                success: false,
                message: 'Could not delete meeting'
            });
        }

        if (result.affectedRows === 0) {
            return res.status(404).json({
                success: false,
                message: 'Meeting not found'
            });
        }

        res.json({
            success: true,
            message: 'Meeting deleted successfully'
        });
    });
});

module.exports = router;
