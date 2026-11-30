const express = require('express');
const router = express.Router();
const { getAuth } = require('@clerk/express');
const { StreamClient } = require('@stream-io/node-sdk');

const streamClient = new StreamClient(
    process.env.STREAM_API_KEY,
    process.env.STREAM_API_SECRET
);

router.use((req, res, next) => {
    const { userId } = getAuth(req);

    if (!userId) {
        return res.status(401).json({
            success: false,
            message: 'Please sign in to access video calling'
        });
    }

    req.userId = userId;
    next();
});

router.post('/token', (req, res) => {
    try {
        const token = streamClient.generateUserToken({
            user_id: req.userId,
            validity_in_seconds: 3600
        });

        res.json({
            success: true,
            token,
            userId: req.userId,
            apiKey: process.env.STREAM_API_KEY
        });
    } catch (error) {
        console.error('STREAM VIDEO TOKEN ERROR:', error.message);

        res.status(500).json({
            success: false,
            message: 'Could not generate video token'
        });
    }
});

module.exports = router;