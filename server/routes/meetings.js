const express = require('express');
const router = express.Router();

const db = require('../db');
const { getAuth } = require('@clerk/express');

const { StreamClient } = require('@stream-io/node-sdk');

const streamClient = new StreamClient(
    process.env.STREAM_API_KEY,
    process.env.STREAM_API_SECRET
);

// ==========================================
// NOTIFICATION HELPER
// ==========================================

const createNotification = (userId, title, message, type) => {
    const sql = `
        INSERT INTO notifications
        (user_id, title, message, type)
        VALUES (?, ?, ?, ?)
    `;

    db.query(sql, [userId, title, message, type], err => {
        if (err) {
            console.error('MEETING NOTIFICATION ERROR:', err.message);
        }
    });
};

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
// GET MEETING INVITATIONS
// ==========================================

router.get('/invitations', (req, res) => {
    const sql = `
        SELECT
            mp.id AS invitation_id,
            mp.meeting_id,
            mp.invitation_status,
            mp.invited_at,
            mp.responded_at,
            m.title,
            m.description,
            m.scheduled_at,
            m.room_id,
            m.status AS meeting_status,
            tm.name AS organizer_name
        FROM meeting_participants mp
        INNER JOIN meetings m
            ON mp.meeting_id = m.id
        INNER JOIN team_members tm
            ON m.owner_user_id = tm.owner_user_id
            AND tm.user_id = m.created_by_user_id
        WHERE mp.user_id = ?
        ORDER BY mp.invited_at DESC
    `;

    db.query(sql, [req.userId], (err, results) => {
        if (err) {
            console.error('GET MEETING INVITATIONS ERROR:', err.message);

            return res.status(500).json({
                success: false,
                message: 'Could not load meeting invitations'
            });
        }

        res.json({
            success: true,
            count: results.length,
            invitations: results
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

    if (typeof title !== 'string' || !title.trim()) {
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

        createNotification(
            req.userId,
            'Meeting Created',
            `You created the meeting "${title.trim()}".`,
            'meeting_created'
        );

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
// INVITE TEAM MEMBERS TO A MEETING
// ==========================================

router.post('/:id/invitations', (req, res) => {
    const meetingId = Number(req.params.id);
    const { team_member_ids } = req.body;

    if (!Number.isInteger(meetingId) || meetingId <= 0) {
        return res.status(400).json({
            success: false,
            message: 'Invalid meeting ID'
        });
    }

    if (!Array.isArray(team_member_ids) || team_member_ids.length === 0) {
        return res.status(400).json({
            success: false,
            message: 'Select at least one team member'
        });
    }

    const memberIds = [...new Set(team_member_ids.map(Number))];

    if (memberIds.some(id => !Number.isInteger(id) || id <= 0)) {
        return res.status(400).json({
            success: false,
            message: 'Invalid team member IDs'
        });
    }

    db.query(
        'SELECT id, title FROM meetings WHERE id = ? AND owner_user_id = ?',
        [meetingId, req.userId],
        (meetingErr, meetingResults) => {
            if (meetingErr) {
                console.error('CHECK MEETING ERROR:', meetingErr.message);

                return res.status(500).json({
                    success: false,
                    message: 'Could not verify meeting'
                });
            }

            if (meetingResults.length === 0) {
                return res.status(404).json({
                    success: false,
                    message: 'Meeting not found'
                });
            }

            const meeting = meetingResults[0];
            const placeholders = memberIds.map(() => '?').join(',');

            const memberSql = `
                SELECT id, user_id, email
                FROM team_members
                WHERE owner_user_id = ?
                AND id IN (${placeholders})
                AND user_id IS NOT NULL
            `;

            db.query(
                memberSql,
                [req.userId, ...memberIds],
                (memberErr, members) => {
                    if (memberErr) {
                        console.error('GET INVITED MEMBERS ERROR:', memberErr.message);

                        return res.status(500).json({
                            success: false,
                            message: 'Could not load team members'
                        });
                    }

                    if (members.length === 0) {
                        return res.status(400).json({
                            success: false,
                            message: 'No accepted team members were selected'
                        });
                    }

                    const userIds = members.map(member => member.user_id);
                    const userPlaceholders = userIds.map(() => '?').join(',');

                    const existingSql = `
                        SELECT user_id
                        FROM meeting_participants
                        WHERE meeting_id = ?
                        AND user_id IN (${userPlaceholders})
                    `;

                    db.query(
                        existingSql,
                        [meetingId, ...userIds],
                        (existingErr, existingRows) => {
                            if (existingErr) {
                                console.error('CHECK EXISTING INVITATIONS ERROR:', existingErr.message);

                                return res.status(500).json({
                                    success: false,
                                    message: 'Could not verify existing invitations'
                                });
                            }

                            const existingUsers = new Set(
                                existingRows.map(row => row.user_id)
                            );

                            const newMembers = members.filter(
                                member => !existingUsers.has(member.user_id)
                            );

                            const values = members.map(member => [
                                meetingId,
                                req.userId,
                                member.id,
                                member.user_id,
                                member.email
                            ]);

                            const insertSql = `
                                INSERT IGNORE INTO meeting_participants
                                (meeting_id, owner_user_id, team_member_id, user_id, invited_email)
                                VALUES ?
                            `;

                            db.query(insertSql, [values], (insertErr, result) => {
                                if (insertErr) {
                                    console.error('CREATE MEETING INVITATIONS ERROR:', insertErr.message);

                                    return res.status(500).json({
                                        success: false,
                                        message: 'Could not send meeting invitations'
                                    });
                                }

                                newMembers.forEach(member => {
                                    createNotification(
                                        member.user_id,
                                        'Meeting Invitation',
                                        `You have been invited to "${meeting.title}".`,
                                        'meeting_invitation'
                                    );
                                });

                                res.status(201).json({
                                    success: true,
                                    message: 'Meeting invitations created successfully',
                                    invited_count: result.affectedRows
                                });
                            });
                        }
                    );
                }
            );
        }
    );
});

// ==========================================
// GET SAVED MEETING MINUTES
// ==========================================

router.get('/:id/minutes', (req, res) => {
    const meetingId = Number(req.params.id);

    if (!Number.isInteger(meetingId) || meetingId <= 0) {
        return res.status(400).json({
            success: false,
            message: 'Invalid meeting ID'
        });
    }

    const sql = `
        SELECT id, title, meeting_minutes
        FROM meetings
        WHERE id = ? AND owner_user_id = ?
    `;

    db.query(sql, [meetingId, req.userId], (err, results) => {
        if (err) {
            console.error('GET MEETING MINUTES ERROR:', err.message);

            return res.status(500).json({
                success: false,
                message: 'Could not retrieve meeting minutes'
            });
        }

        if (results.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Meeting not found'
            });
        }

        res.json({
            success: true,
            meeting: results[0]
        });
    });
});

// ==========================================
// SAVE MEETING MINUTES
// ==========================================

router.put('/:id/minutes', (req, res) => {
    const meetingId = Number(req.params.id);
    const { meeting_minutes } = req.body;

    if (!Number.isInteger(meetingId) || meetingId <= 0) {
        return res.status(400).json({
            success: false,
            message: 'Invalid meeting ID'
        });
    }

    if (
        typeof meeting_minutes !== 'string' ||
        !meeting_minutes.trim()
    ) {
        return res.status(400).json({
            success: false,
            message: 'Meeting minutes cannot be empty'
        });
    }

    if (meeting_minutes.length > 100000) {
        return res.status(400).json({
            success: false,
            message: 'Meeting minutes are too long'
        });
    }

    const sql = `
        UPDATE meetings
        SET meeting_minutes = ?
        WHERE id = ? AND owner_user_id = ?
    `;

    db.query(
        sql,
        [meeting_minutes.trim(), meetingId, req.userId],
        (err, result) => {
            if (err) {
                console.error('SAVE MEETING MINUTES ERROR:', err.message);

                return res.status(500).json({
                    success: false,
                    message: 'Could not save meeting minutes'
                });
            }

            // Check existence separately because MySQL may report
            // zero affected rows when the minutes are unchanged.
            if (result.affectedRows === 0) {
                return db.query(
                    'SELECT id FROM meetings WHERE id = ? AND owner_user_id = ?',
                    [meetingId, req.userId],
                    (checkErr, rows) => {
                        if (checkErr) {
                            console.error('VERIFY MEETING ERROR:', checkErr.message);

                            return res.status(500).json({
                                success: false,
                                message: 'Could not verify meeting'
                            });
                        }

                        if (rows.length === 0) {
                            return res.status(404).json({
                                success: false,
                                message: 'Meeting not found'
                            });
                        }

                        return res.json({
                            success: true,
                            message: 'Meeting minutes saved successfully'
                        });
                    }
                );
            }

            res.json({
                success: true,
                message: 'Meeting minutes saved successfully'
            });
        }
    );
});

// ==========================================
// UPDATE MEETING
// ==========================================

router.put('/:id', (req, res) => {
    const { title, description, scheduled_at, participant_count } = req.body;

    if (
        typeof title !== 'string' ||
        !title.trim() ||
        !scheduled_at ||
        isNaN(Date.parse(scheduled_at))
    ) {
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

        createNotification(
            req.userId,
            'Meeting Updated',
            `You updated the meeting "${title.trim()}".`,
            'meeting_updated'
        );

        res.json({
            success: true,
            message: 'Meeting updated successfully'
        });
    });
});

// ==========================================
// ACCEPT OR DECLINE MEETING INVITATION
// ==========================================

router.patch('/invitations/:id/respond', (req, res) => {
    const invitationId = Number(req.params.id);
    const { status } = req.body;

    if (!Number.isInteger(invitationId) || invitationId <= 0) {
        return res.status(400).json({
            success: false,
            message: 'Invalid invitation ID'
        });
    }

    if (!['Accepted', 'Declined'].includes(status)) {
        return res.status(400).json({
            success: false,
            message: 'Response must be Accepted or Declined'
        });
    }

    const findSql = `
        SELECT mp.id, m.owner_user_id, m.title
        FROM meeting_participants mp
        INNER JOIN meetings m ON mp.meeting_id = m.id
        WHERE mp.id = ?
        AND mp.user_id = ?
        AND mp.invitation_status = 'Pending'
    `;

    db.query(findSql, [invitationId, req.userId], (findErr, rows) => {
        if (findErr) {
            console.error('FIND MEETING INVITATION ERROR:', findErr.message);

            return res.status(500).json({
                success: false,
                message: 'Could not find meeting invitation'
            });
        }

        if (rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Pending invitation not found'
            });
        }

        const invitation = rows[0];

        const updateSql = `
            UPDATE meeting_participants
            SET invitation_status = ?,
                responded_at = NOW()
            WHERE id = ?
            AND user_id = ?
            AND invitation_status = 'Pending'
        `;

        db.query(updateSql, [status, invitationId, req.userId], (err, result) => {
            if (err) {
                console.error('MEETING INVITATION RESPONSE ERROR:', err.message);

                return res.status(500).json({
                    success: false,
                    message: 'Could not update invitation'
                });
            }

            if (result.affectedRows === 0) {
                return res.status(404).json({
                    success: false,
                    message: 'Pending invitation not found'
                });
            }

            createNotification(
                invitation.owner_user_id,
                `Meeting Invitation ${status}`,
                `A team member ${status.toLowerCase()} your invitation to "${invitation.title}".`,
                `meeting_invitation_${status.toLowerCase()}`
            );

            res.json({
                success: true,
                message: `Meeting invitation ${status.toLowerCase()} successfully`
            });
        });
    });
});

// ==========================================
// START MEETING SECURELY
// ==========================================

router.post('/:id/start', (req, res) => {
    const meetingId = Number(req.params.id);

    if (!Number.isInteger(meetingId) || meetingId <= 0) {
        return res.status(400).json({
            success: false,
            message: 'Invalid meeting ID'
        });
    }

    const sql = `
        SELECT id, title, room_id, status, scheduled_at,
               (scheduled_at <= NOW()) AS time_reached
        FROM meetings
        WHERE id = ? AND owner_user_id = ?
    `;

    db.query(sql, [meetingId, req.userId], async (err, rows) => {
        if (err) {
            console.error('START MEETING CHECK ERROR:', err.message);

            return res.status(500).json({
                success: false,
                message: 'Could not verify meeting'
            });
        }

        if (rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Meeting not found'
            });
        }

        const meeting = rows[0];

        if (meeting.status !== 'Scheduled') {
            return res.status(403).json({
                success: false,
                message: 'Only scheduled meetings can be started'
            });
        }

        if (!meeting.time_reached) {
            return res.status(403).json({
                success: false,
                message: 'You cannot start the meeting before its scheduled time'
            });
        }

        db.query(
            `SELECT user_id
             FROM meeting_participants
             WHERE meeting_id = ?
             AND owner_user_id = ?
             AND invitation_status = 'Accepted'
             AND user_id IS NOT NULL`,
            [meetingId, req.userId],
            async (memberErr, members) => {
                if (memberErr) {
                    console.error('GET MEETING MEMBERS ERROR:', memberErr.message);

                    return res.status(500).json({
                        success: false,
                        message: 'Could not load meeting members'
                    });
                }

                try {
                    const callMembers = [
                        { user_id: req.userId, role: 'call_member' },
                        ...members.map(member => ({
                            user_id: member.user_id,
                            role: 'call_member'
                        }))
                    ];

                    const call = streamClient.video.call(
                        'collabai_meeting',
                        meeting.room_id
                    );

                    await call.getOrCreate({
                        data: {
                            created_by_id: req.userId,
                            members: callMembers
                        }
                    });

                    db.query(
                        `UPDATE meetings
                         SET status = 'Live'
                         WHERE id = ?
                         AND owner_user_id = ?
                         AND status = 'Scheduled'
                         AND scheduled_at <= NOW()`,
                        [meetingId, req.userId],
                        (updateErr, result) => {
                            if (updateErr) {
                                console.error('START MEETING UPDATE ERROR:', updateErr.message);

                                return res.status(500).json({
                                    success: false,
                                    message: 'Could not start meeting'
                                });
                            }

                            if (result.affectedRows === 0) {
                                return res.status(409).json({
                                    success: false,
                                    message: 'Meeting status changed. Please refresh.'
                                });
                            }

                            res.json({
                                success: true,
                                message: 'Meeting started successfully',
                                room_id: meeting.room_id
                            });
                        }
                    );
                } catch (streamError) {
                    console.error('STREAM START MEETING ERROR:', streamError.message);

                    res.status(500).json({
                        success: false,
                        message: 'Could not create the secure meeting room'
                    });
                }
            }
        );
    });
});

// ==========================================
// UPDATE MEETING STATUS
// ==========================================
router.patch('/:id/status', (req, res) => {
    const meetingId = Number(req.params.id);
    const { status } = req.body;

    if (!Number.isInteger(meetingId) || meetingId <= 0) {
        return res.status(400).json({
            success: false,
            message: 'Invalid meeting ID'
        });
    }

    if (!['Completed', 'Cancelled'].includes(status)) {
        return res.status(400).json({
            success: false,
            message: 'Only Completed or Cancelled status updates are allowed here'
        });
    }

    const sql = `
        UPDATE meetings
        SET status = ?
        WHERE id = ?
        AND owner_user_id = ?
        AND (
            (status = 'Live' AND ? = 'Completed')
            OR
            (status = 'Scheduled' AND ? = 'Cancelled')
        )
    `;

    db.query(
        sql,
        [status, meetingId, req.userId, status, status],
        (err, result) => {
            if (err) {
                console.error('UPDATE MEETING STATUS ERROR:', err.message);

                return res.status(500).json({
                    success: false,
                    message: 'Could not update meeting status'
                });
            }

            if (result.affectedRows === 0) {
                return res.status(403).json({
                    success: false,
                    message: 'This meeting status transition is not allowed'
                });
            }

            createNotification(
                req.userId,
                'Meeting Status Updated',
                `You changed a meeting's status to "${status}".`,
                'meeting_status_updated'
            );

            res.json({
                success: true,
                message: `Meeting marked as ${status}`
            });
        }
    );
});

// ==========================================
// SECURE MEETING ACCESS
// ==========================================

router.post('/:id/join', (req, res) => {
    const meetingId = Number(req.params.id);

    if (!Number.isInteger(meetingId) || meetingId <= 0) {
        return res.status(400).json({
            success: false,
            message: 'Invalid meeting ID'
        });
    }

    const sql = `
        SELECT
            m.id,
            m.room_id,
            m.status,
            m.scheduled_at,
            CASE
                WHEN m.owner_user_id = ? THEN 1
                ELSE 0
            END AS is_organizer,
            CASE
                WHEN mp.user_id IS NOT NULL THEN 1
                ELSE 0
            END AS is_accepted
        FROM meetings m
        LEFT JOIN meeting_participants mp
            ON mp.meeting_id = m.id
            AND mp.user_id = ?
            AND mp.invitation_status = 'Accepted'
        WHERE m.id = ?
    `;

    db.query(
        sql,
        [req.userId, req.userId, meetingId],
        (err, rows) => {
            if (err) {
                console.error('JOIN MEETING CHECK ERROR:', err.message);

                return res.status(500).json({
                    success: false,
                    message: 'Could not verify meeting access'
                });
            }

            if (rows.length === 0) {
                return res.status(404).json({
                    success: false,
                    message: 'Meeting not found'
                });
            }

            const meeting = rows[0];

            if (!meeting.is_organizer && !meeting.is_accepted) {
                return res.status(403).json({
                    success: false,
                    message: 'You are not authorized to join this meeting'
                });
            }

            if (meeting.status !== 'Live') {
                return res.status(403).json({
                    success: false,
                    message: 'This meeting is not currently Live'
                });
            }

            if (new Date(meeting.scheduled_at).getTime() > Date.now()) {
                return res.status(403).json({
                    success: false,
                    message: 'The scheduled meeting time has not arrived'
                });
            }

            res.json({
                success: true,
                message: 'Meeting access approved',
                room_id: meeting.room_id
            });
        }
    );
});

// ==========================================
// GET MEETING ATTENDANCE
// ==========================================

router.get('/:id/attendance', (req, res) => {
    const meetingId = Number(req.params.id);

    if (!Number.isInteger(meetingId) || meetingId <= 0) {
        return res.status(400).json({
            success: false,
            message: 'Invalid meeting ID'
        });
    }

    db.query(
        'SELECT id, title FROM meetings WHERE id = ? AND owner_user_id = ?',
        [meetingId, req.userId],
        (meetingErr, meetingRows) => {
            if (meetingErr) {
                console.error('CHECK ATTENDANCE MEETING ERROR:', meetingErr.message);

                return res.status(500).json({
                    success: false,
                    message: 'Could not verify meeting'
                });
            }

            if (meetingRows.length === 0) {
                return res.status(404).json({
                    success: false,
                    message: 'Meeting not found'
                });
            }

            const sql = `
                SELECT
                    mp.id AS participant_id,
                    mp.team_member_id,
                    mp.user_id,
                    mp.invited_email,
                    mp.invitation_status,
                    mp.attendance_status,
                    mp.checked_in_at,
                    tm.name AS participant_name
                FROM meeting_participants mp
                LEFT JOIN team_members tm
                    ON tm.id = mp.team_member_id
                    AND tm.owner_user_id = mp.owner_user_id
                WHERE mp.meeting_id = ?
                AND mp.owner_user_id = ?
                ORDER BY tm.name ASC
            `;

            db.query(sql, [meetingId, req.userId], (err, results) => {
                if (err) {
                    console.error('GET MEETING ATTENDANCE ERROR:', err.message);

                    return res.status(500).json({
                        success: false,
                        message: 'Could not retrieve attendance'
                    });
                }

                res.json({
                    success: true,
                    meeting: meetingRows[0],
                    count: results.length,
                    attendance: results
                });
            });
        }
    );
});

// ==========================================
// UPDATE MEETING ATTENDANCE
// ==========================================
router.patch('/:id/attendance/:participantId', (req, res) => {
    const meetingId = Number(req.params.id);
    const participantId = Number(req.params.participantId);
    const { attendance_status } = req.body;

    if (
        !Number.isInteger(meetingId) || meetingId <= 0 ||
        !Number.isInteger(participantId) || participantId <= 0
    ) {
        return res.status(400).json({
            success: false,
            message: 'Invalid meeting or participant ID'
        });
    }

    const allowedStatuses = ['Present', 'Absent', 'Late'];

    if (!allowedStatuses.includes(attendance_status)) {
        return res.status(400).json({
            success: false,
            message: 'Attendance must be Present, Absent, or Late'
        });
    }

    // Verify that the meeting is Live and its scheduled time has arrived.
    const meetingSql = `
        SELECT id, status, scheduled_at,
               (scheduled_at <= NOW()) AS time_reached
        FROM meetings
        WHERE id = ? AND owner_user_id = ?
    `;

    db.query(meetingSql, [meetingId, req.userId], (meetingErr, meetings) => {
        if (meetingErr) {
            console.error('CHECK ATTENDANCE MEETING ERROR:', meetingErr.message);

            return res.status(500).json({
                success: false,
                message: 'Could not verify meeting'
            });
        }

        if (meetings.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Meeting not found'
            });
        }

        const meeting = meetings[0];

        if (meeting.status !== 'Live') {
            return res.status(403).json({
                success: false,
                message: 'Attendance can only be marked while the meeting is Live'
            });
        }

        if (!meeting.time_reached) {
            return res.status(403).json({
                success: false,
                message: 'Attendance cannot be marked before the scheduled meeting time'
            });
        }

        const updateSql = `
            UPDATE meeting_participants
            SET attendance_status = ?,
                checked_in_at = CASE
                    WHEN ? IN ('Present', 'Late') THEN NOW()
                    ELSE NULL
                END
            WHERE id = ?
            AND meeting_id = ?
            AND owner_user_id = ?
            AND invitation_status = 'Accepted'
        `;

        db.query(
            updateSql,
            [
                attendance_status,
                attendance_status,
                participantId,
                meetingId,
                req.userId
            ],
            (err, result) => {
                if (err) {
                    console.error('UPDATE ATTENDANCE ERROR:', err.message);

                    return res.status(500).json({
                        success: false,
                        message: 'Could not update attendance'
                    });
                }

                if (result.affectedRows === 0) {
                    return db.query(
                        `SELECT id FROM meeting_participants
                         WHERE id = ?
                         AND meeting_id = ?
                         AND owner_user_id = ?
                         AND invitation_status = 'Accepted'`,
                        [participantId, meetingId, req.userId],
                        (checkErr, rows) => {
                            if (checkErr) {
                                return res.status(500).json({
                                    success: false,
                                    message: 'Could not verify participant'
                                });
                            }

                            if (rows.length === 0) {
                                return res.status(404).json({
                                    success: false,
                                    message: 'Accepted meeting participant not found'
                                });
                            }

                            return res.json({
                                success: true,
                                message: 'Attendance updated successfully'
                            });
                        }
                    );
                }

                res.json({
                    success: true,
                    message: 'Attendance updated successfully'
                });
            }
        );
    });
});

// ==========================================
// DELETE MEETING
// ==========================================

router.delete('/:id', (req, res) => {
    db.query(
        'SELECT title FROM meetings WHERE id = ? AND owner_user_id = ?',
        [req.params.id, req.userId],
        (findErr, rows) => {
            if (findErr) {
                console.error('FIND MEETING ERROR:', findErr.message);

                return res.status(500).json({
                    success: false,
                    message: 'Could not find meeting'
                });
            }

            if (rows.length === 0) {
                return res.status(404).json({
                    success: false,
                    message: 'Meeting not found'
                });
            }

            const meetingTitle = rows[0].title;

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

                createNotification(
                    req.userId,
                    'Meeting Deleted',
                    `You deleted the meeting "${meetingTitle}".`,
                    'meeting_deleted'
                );

                res.json({
                    success: true,
                    message: 'Meeting deleted successfully'
                });
            });
        }
    );
});

module.exports = router;
