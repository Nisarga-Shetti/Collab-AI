
const express = require('express');
const router = express.Router();
const OpenAI = require('openai');
const { getAuth } = require('@clerk/express');

// OpenAI client
const openai = new OpenAI({
    apiKey: process.env.OPENAI_API_KEY
});

// Require signed-in Clerk user
router.use((req, res, next) => {
    const { userId } = getAuth(req);

    if (!userId) {
        return res.status(401).json({
            success: false,
            message: 'Please sign in to use the AI Assistant.'
        });
    }

    next();
});

// AI chat endpoint
router.post('/chat', async (req, res) => {
    try {
        const { message, history = [] } = req.body;

        if (!process.env.OPENAI_API_KEY) {
            return res.status(503).json({
                success: false,
                message: 'OpenAI API key is not configured.'
            });
        }

        if (!message || typeof message !== 'string' || !message.trim()) {
            return res.status(400).json({
                success: false,
                message: 'Please enter a message.'
            });
        }

        if (message.length > 10000) {
            return res.status(400).json({
                success: false,
                message: 'Message is too long. Please shorten it.'
            });
        }

        const safeHistory = Array.isArray(history)
            ? history
                .filter(item =>
                    item &&
                    ['user', 'assistant'].includes(item.role) &&
                    typeof item.content === 'string'
                )
                .slice(-10)
                .map(item => ({
                    role: item.role,
                    content: item.content.slice(0, 5000)
                }))
            : [];

        const response = await openai.responses.create({
            model: process.env.OPENAI_MODEL || 'gpt-5.5',
            instructions: `
You are CollabAI Assistant, an AI assistant inside a team collaboration platform.

Help users with:
- Project planning and project management
- Task breakdowns and prioritization
- Team productivity and collaboration
- Meeting preparation and summaries
- Brainstorming and project ideas
- Programming and technical questions

Be professional, friendly, clear, and practical.
Use headings and bullet points when helpful.
Never claim to have accessed project or team data unless it was provided.
`,
            input: [
                ...safeHistory,
                {
                    role: 'user',
                    content: message.trim()
                }
            ],
            max_output_tokens: 1200
        });

        return res.json({
            success: true,
            reply: response.output_text
        });

    } catch (error) {
        console.error('AI Assistant error:', error.message);

        return res.status(500).json({
            success: false,
            message: 'Unable to generate an AI response. Please try again.'
        });
    }
});

module.exports = router;
