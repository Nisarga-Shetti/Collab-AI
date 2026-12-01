const express = require('express');
const router = express.Router();
const db = require('../db');
const { getAuth, clerkClient } = require('@clerk/express');
const { StreamClient } = require('@stream-io/node-sdk');

const streamClient = new StreamClient(
    process.env.STREAM_API_KEY,
    process.env.STREAM_API_SECRET
);

// Authentication middleware
router.use((req, res, next) => {
    const { userId } = getAuth(req);

    if (!userId) {
        return res.status(401).json({
            success: false,
            message: 'Please sign in to access chat'
        });
    }

    req.userId = userId;
    next();
});

// Generate Stream Chat token
router.post('/token', (req, res) => {
    try {
        const token = streamClient.generateUserToken({
            user_id: req.userId
        });

        res.json({
            success: true,
            token,
            userId: req.userId,
            apiKey: process.env.STREAM_API_KEY
        });
    } catch (error) {
        console.error('STREAM CHAT TOKEN ERROR:', error.message);

        res.status(500).json({
            success: false,
            message: 'Could not generate chat token'
        });
    }
});

// Register authenticated user with Stream Chat
router.post('/users', async (req, res) => {
    try {
        const user = await clerkClient.users.getUser(req.userId);

        const primaryEmail = user.emailAddresses.find(
            email => email.id === user.primaryEmailAddressId
        );

        const name = [
            user.firstName,
            user.lastName
        ].filter(Boolean).join(' ') || 'CollabAI Member';

        await streamClient.upsertUsers([{
            id: req.userId,
            name,
            ...(primaryEmail
                ? { email: primaryEmail.emailAddress }
                : {}),
            ...(user.imageUrl
                ? { image: user.imageUrl }
                : {})
        }]);

        res.json({
            success: true,
            message: 'Stream Chat user registered',
            user: {
                id: req.userId,
                name
            }
        });

    } catch (error) {
        console.error('STREAM CHAT USER ERROR:', error.message);

        res.status(500).json({
            success: false,
            message: 'Could not register Stream Chat user'
        });
    }
});

// Get accepted CollabAI team contacts
router.get('/contacts', async (req, res) => {
    try {
        const sql = `
            SELECT
                tm.user_id,
                tm.owner_user_id,
                tm.name,
                tm.email,
                tm.role,
                owner.name AS owner_name
            FROM team_members tm
            LEFT JOIN team_members owner
                ON owner.user_id = tm.owner_user_id
            AND owner.owner_user_id = owner.user_id
            WHERE tm.invitation_status = 'accepted'
            AND (
                tm.owner_user_id = ?
                OR tm.user_id = ?
            )
        `;

        db.query(sql, [req.userId, req.userId], async (err, rows) => {
            if (err) {
                console.error('CHAT CONTACTS DB ERROR:', err.message);

                return res.status(500).json({
                    success: false,
                    message: 'Could not load chat contacts'
                });
            }

            try {
                const contactIds = new Set();

                rows.forEach(row => {
                    if (row.owner_user_id !== req.userId) {
                        contactIds.add(row.owner_user_id);
                    }

                    if (row.user_id && row.user_id !== req.userId) {
                        contactIds.add(row.user_id);
                    }
                });

                const contacts = await Promise.all(
                    [...contactIds].map(async id => {
                        const user = await clerkClient.users.getUser(id);

                        const contactRow = rows.find(
                            row => row.user_id === id || row.owner_user_id === id
                        );

                        const databaseName = contactRow
                            ? (
                                contactRow.user_id === id
                                    ? contactRow.name
                                    : contactRow.owner_name
                            )
                            : null;

                        const clerkName = [
                            user.firstName,
                            user.lastName
                        ].filter(Boolean).join(' ');

                        const name = databaseName?.trim() ||
                            clerkName ||
                            'CollabAI Member';

                        return {
                            id,
                            name,
                            image: user.imageUrl || null
                        };
                    })
                );

                if (contacts.length) {
                    await streamClient.upsertUsers(
                        contacts.map(contact => ({
                            id: contact.id,
                            name: contact.name,
                            ...(contact.image
                                ? { image: contact.image }
                                : {})
                        }))
                    );
                }

                res.json({
                    success: true,
                    contacts
                });

            } catch (error) {
                console.error('CHAT CONTACT PROFILE ERROR:', error.message);

                res.status(500).json({
                    success: false,
                    message: 'Could not load contact profiles'
                });
            }
        });

    } catch (error) {
        console.error('CHAT CONTACTS ERROR:', error.message);

        res.status(500).json({
            success: false,
            message: 'Could not load chat contacts'
        });
    }
});

module.exports = router;
