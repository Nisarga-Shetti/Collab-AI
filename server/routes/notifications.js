
const express = require('express')
const router = express.Router()
const db = require('../db')
const { getAuth } = require('@clerk/express')

// Protect all notification routes with Clerk authentication
router.use((req, res, next) => {
    const { userId } = getAuth(req)

    if (!userId) {
        return res.status(401).json({
            success: false,
            message: 'Please sign in to access notifications'
        })
    }

    req.userId = userId
    next()
})

// Get notifications for the signed-in user
router.get('/', (req, res) => {
    const sql = `
        SELECT *
        FROM notifications
        WHERE user_id = ?
        ORDER BY created_at DESC
        LIMIT 100
    `

    db.query(sql, [req.userId], (err, results) => {
        if (err) {
            console.error('Notifications error:', err.message)

            return res.status(500).json({
                success: false,
                message: 'Could not load notifications'
            })
        }

        const unreadCount = results.filter(
            notification => !notification.is_read
        ).length

        res.json({
            success: true,
            count: results.length,
            unreadCount,
            notifications: results
        })
    })
})

// Mark one notification as read
router.patch('/:id/read', (req, res) => {
    const notificationId = parseInt(req.params.id, 10)

    if (!Number.isInteger(notificationId) || notificationId < 1) {
        return res.status(400).json({
            success: false,
            message: 'Invalid notification ID'
        })
    }

    const sql = `
        UPDATE notifications
        SET is_read = 1
        WHERE id = ? AND user_id = ?
    `

    db.query(sql, [notificationId, req.userId], (err, result) => {
        if (err) {
            console.error('Mark notification error:', err.message)

            return res.status(500).json({
                success: false,
                message: 'Could not update notification'
            })
        }

        if (result.affectedRows === 0) {
            return res.status(404).json({
                success: false,
                message: 'Notification not found'
            })
        }

        res.json({
            success: true,
            message: 'Notification marked as read'
        })
    })
})

// Mark all notifications as read
router.patch('/read-all', (req, res) => {
    const sql = `
        UPDATE notifications
        SET is_read = 1
        WHERE user_id = ? AND is_read = 0
    `

    db.query(sql, [req.userId], (err, result) => {
        if (err) {
            console.error('Mark all notifications error:', err.message)

            return res.status(500).json({
                success: false,
                message: 'Could not update notifications'
            })
        }

        res.json({
            success: true,
            message: 'All notifications marked as read',
            updated: result.affectedRows
        })
    })
})

module.exports = router
