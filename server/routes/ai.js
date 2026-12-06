const express = require('express');
const router = express.Router();
const { GoogleGenAI } = require('@google/genai');
const { getAuth } = require('@clerk/express');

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

// Gemini chat endpoint
router.post('/chat', async (req, res) => {
    try {
        const { message, history = [] } = req.body;

        if (!process.env.GEMINI_API_KEY) {
            return res.status(503).json({
                success: false,
                message: 'Gemini API key is not configured.'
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
                    role: item.role === 'assistant' ? 'model' : 'user',
                    parts: [{ text: item.content.slice(0, 5000) }]
                }))
            : [];

        const ai = new GoogleGenAI({
            apiKey: process.env.GEMINI_API_KEY
        });

        const chat = ai.chats.create({
            model: process.env.GEMINI_MODEL || 'gemini-2.5-flash',
            history: safeHistory,
            config: {
                systemInstruction: `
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
`
            }
        });

        const response = await chat.sendMessage({
            message: message.trim()
        });

        return res.json({
            success: true,
            reply: response.text
        });

    } catch (error) {
        console.error('Gemini Assistant error:', error.message);

        return res.status(500).json({
            success: false,
            message: 'Unable to generate an AI response. Please try again.'
        });
    }
});


// AI Meeting Minutes endpoint
router.post('/meeting-minutes', async (req, res) => {
    try {
        const { transcript } = req.body;

        if (!process.env.GEMINI_API_KEY) {
            return res.status(503).json({
                success: false,
                message: 'Gemini API key is not configured.'
            });
        }

        if (
            !transcript ||
            typeof transcript !== 'string' ||
            !transcript.trim()
        ) {
            return res.status(400).json({
                success: false,
                message: 'Please provide meeting notes or a transcript.'
            });
        }

        if (transcript.length > 30000) {
            return res.status(400).json({
                success: false,
                message: 'Meeting transcript is too long. Please shorten it.'
            });
        }

        const ai = new GoogleGenAI({
            apiKey: process.env.GEMINI_API_KEY
        });

        const prompt = `
You are CollabAI's professional AI Meeting Minutes Assistant.

Analyze the following meeting transcript and generate clear, structured meeting minutes.

Use exactly these sections:

# Meeting Summary
Provide a concise summary of the meeting.

# Key Discussion Points
List the important topics discussed.

# Decisions Made
List decisions explicitly made during the meeting.

# Action Items
List tasks or follow-up actions. Include the responsible person and deadline only when explicitly mentioned.

# Unresolved Questions
List questions or issues that remain unresolved.

Important rules:
- Use only information provided in the transcript.
- Never invent names, decisions, deadlines, or action items.
- If a section has no available information, write "Not specified".
- Keep the minutes professional, readable, and concise.

MEETING TRANSCRIPT:
${transcript.trim()}
`;

        const response = await ai.models.generateContent({
            model: process.env.GEMINI_MODEL || 'gemini-2.5-flash',
            contents: prompt
        });

        return res.json({
            success: true,
            minutes: response.text
        });

    } catch (error) {
        console.error('AI Meeting Minutes error:', error.message);

        return res.status(500).json({
            success: false,
            message: 'Unable to generate meeting minutes. Please try again.'
        });
    }
});


// AI ACTION ITEM EXTRACTION endpoint
router.post('/extract-action-items', async (req, res) => {
    try {
        const { transcript } = req.body;

        if (!process.env.GEMINI_API_KEY) {
            return res.status(503).json({
                success: false,
                message: 'Gemini API key is not configured.'
            });
        }

        if (
            !transcript ||
            typeof transcript !== 'string' ||
            !transcript.trim()
        ) {
            return res.status(400).json({
                success: false,
                message: 'Please provide a meeting transcript.'
            });
        }

        if (transcript.length > 30000) {
            return res.status(400).json({
                success: false,
                message: 'Transcript is too long. Please shorten it.'
            });
        }

        const ai = new GoogleGenAI({
            apiKey: process.env.GEMINI_API_KEY
        });

        const prompt = `
You are CollabAI's AI Task Extraction Assistant.

Extract actionable tasks from this meeting transcript.

Return ONLY valid JSON in this exact structure:

{
  "actionItems": [
    {
      "title": "Short task title",
      "description": "Task details",
      "assignee": "Person's name or Not assigned",
      "deadline": "YYYY-MM-DD or null",
      "priority": "High, Medium, or Low"
    }
  ]
}

Rules:
- Extract only explicitly discussed tasks or follow-up actions.
- Never invent task titles, people, or deadlines.
- Use null when no deadline is specified.
- Use "Not assigned" when no responsible person is mentioned.
- Choose priority based on explicit urgency. Otherwise use "Medium".
- If there are no action items, return an empty array.
- Do not include Markdown or explanations.

MEETING TRANSCRIPT:
${transcript.trim()}
`;

        const response = await ai.models.generateContent({
            model: process.env.GEMINI_MODEL || 'gemini-2.5-flash',
            contents: prompt
        });

        const rawText = response.text || '';
        const jsonText = rawText
            .replace(/```json/gi, '')
            .replace(/```/g, '')
            .trim();

        const result = JSON.parse(jsonText);

        if (!Array.isArray(result.actionItems)) {
            throw new Error('Invalid action items response.');
        }

        return res.json({
            success: true,
            actionItems: result.actionItems
        });

    } catch (error) {
        console.error('AI Action Item Extraction error:', error.message);

        return res.status(500).json({
            success: false,
            message: 'Unable to extract action items. Please try again.'
        });
    }
});

module.exports = router;
