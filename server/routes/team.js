const express = require('express');
const router = express.Router();

const db = require('../db');
const { getAuth, clerkClient } = require('@clerk/express');

// ==========================================
// AUTHENTICATION
// ==========================================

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

// ==========================================
// GET TEAM MEMBERS
// ==========================================

router.get('/', (req, res) => {
    const sql = `
        SELECT
            id,
            name,
            email,
            role,
            user_id,
            invitation_id,
            invitation_status,
            invited_at,
            joined_at,
            department,
            designation,
            phone,
            joining_date,
            employment_status,
            profile_image,
            created_at
        FROM team_members
        WHERE owner_user_id = ?
        ORDER BY id ASC
    `;

    db.query(sql, [req.userId], (err, results) => {
        if (err) {
            console.error('GET TEAM ERROR:', err.message);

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

// ==========================================
// ADD TEAM MEMBER
// ==========================================

router.post('/', (req, res) => {
    const {
        name,
        email,
        role,
        department,
        designation,
        phone,
        joining_date,
        employment_status,
        profile_image
    } = req.body;

    if (!name || !name.trim()) {
        return res.status(400).json({
            success: false,
            message: 'Member name is required'
        });
    }

    const sql = `
        INSERT INTO team_members
        (
            owner_user_id,
            name,
            email,
            role,
            department,
            designation,
            phone,
            joining_date,
            employment_status,
            profile_image
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;

    const values = [
        req.userId,
        name.trim(),
        email && email.trim()
            ? email.trim().toLowerCase()
            : null,
        role || 'Member',
        department?.trim() || null,
        designation?.trim() || null,
        phone?.trim() || null,
        joining_date || null,
        employment_status || 'Active',
        profile_image?.trim() || null
    ];

    db.query(sql, values, (err, result) => {
        if (err) {
            console.error('ADD TEAM MEMBER ERROR:', err.message);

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

// ==========================================
// UPDATE TEAM MEMBER
// ==========================================

router.put('/:id', (req, res) => {
    const { id } = req.params;
        const {
        name,
        email,
        role,
        department,
        designation,
        phone,
        joining_date,
        employment_status,
        profile_image
    } = req.body;

    if (!name || !name.trim()) {
        return res.status(400).json({
            success: false,
            message: 'Member name is required'
        });
    }

    const sql = `
        UPDATE team_members
        SET
            name = ?,
            email = ?,
            role = ?,
            department = ?,
            designation = ?,
            phone = ?,
            joining_date = ?,
            employment_status = ?,
            profile_image = ?
        WHERE id = ? AND owner_user_id = ?
    `;  

    const values = [
        name.trim(),
        email && email.trim()
            ? email.trim().toLowerCase()
            : null,
        role || 'Member',
        department?.trim() || null,
        designation?.trim() || null,
        phone?.trim() || null,
        joining_date || null,
        employment_status || 'Active',
        profile_image?.trim() || null,
        id,
        req.userId
    ];

    db.query(sql, values, (err, result) => {
        if (err) {
            console.error('UPDATE TEAM MEMBER ERROR:', err.message);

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

// ==========================================
// SEND TEAM INVITATION
// ==========================================

router.post('/:id/invite', async (req, res) => {
    const { id } = req.params;

    try {
        const sql = `
            SELECT
                id,
                name,
                email,
                role,
                user_id,
                invitation_status
            FROM team_members
            WHERE id = ?
              AND owner_user_id = ?
            LIMIT 1
        `;

        db.query(sql, [id, req.userId], async (err, results) => {
            if (err) {
                console.error('INVITATION LOOKUP ERROR:', err.message);

                return res.status(500).json({
                    success: false,
                    message: 'Could not find team member'
                });
            }

            if (results.length === 0) {
                return res.status(404).json({
                    success: false,
                    message: 'Team member not found'
                });
            }

            const member = results[0];

            if (!member.email) {
                return res.status(400).json({
                    success: false,
                    message: 'Add an email address before inviting this member'
                });
            }

            if (member.user_id) {
                return res.status(409).json({
                    success: false,
                    message: 'This member already has a connected account'
                });
            }

            if (member.invitation_status === 'pending') {
                return res.status(409).json({
                    success: false,
                    message: 'An invitation is already pending'
                });
            }

            try {
                const invitation =
                    await clerkClient.invitations.createInvitation({
                        emailAddress: member.email,

                        notify: true,
                        expiresInDays: 30,
                        ignoreExisting: false,

                        publicMetadata: {
                            collabaiOwnerUserId: req.userId,
                            collabaiTeamMemberId: member.id,
                            collabaiRole: member.role
                        },

                        ...(process.env.CLERK_INVITATION_REDIRECT_URL
                            ? {
                                redirectUrl:
                                    process.env.CLERK_INVITATION_REDIRECT_URL
                            }
                            : {})
                    });

                const updateSql = `
                    UPDATE team_members
                    SET invitation_id = ?,
                        invitation_status = 'pending',
                        invited_at = CURRENT_TIMESTAMP
                    WHERE id = ?
                      AND owner_user_id = ?
                `;

                db.query(
                    updateSql,
                    [invitation.id, member.id, req.userId],
                    (updateErr) => {
                        if (updateErr) {
                            console.error(
                                'SAVE INVITATION ERROR:',
                                updateErr.message
                            );

                            return res.status(500).json({
                                success: false,
                                message: 'Invitation sent, but status could not be saved. Please contact support.'
                            });
                        }

                        res.status(201).json({
                            success: true,
                            message: `Invitation sent to ${member.email}`,
                            invitation: {
                                id: invitation.id,
                                email: member.email,
                                status: 'pending'
                            }
                        });
                    }
                );

            } catch (invitationError) {
                console.error(
                    'CLERK INVITATION ERROR:',
                    invitationError.message
                );

                res.status(400).json({
                    success: false,
                    message:
                        invitationError.errors?.[0]?.message ||
                        'Could not send invitation. Check the email address and Clerk configuration.'
                });
            }
        });

    } catch (error) {
        console.error('INVITATION ERROR:', error.message);

        res.status(500).json({
            success: false,
            message: 'Invitation operation failed'
        });
    }
});

// ==========================================
// REVOKE TEAM INVITATION
// ==========================================

router.post('/:id/revoke-invitation', (req, res) => {
    const { id } = req.params;

    const sql = `
        SELECT invitation_id
        FROM team_members
        WHERE id = ?
          AND owner_user_id = ?
        LIMIT 1
    `;

    db.query(sql, [id, req.userId], async (err, results) => {
        if (err) {
            console.error('FIND INVITATION ERROR:', err.message);

            return res.status(500).json({
                success: false,
                message: 'Could not find invitation'
            });
        }

        if (results.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Team member not found'
            });
        }

        const invitationId = results[0].invitation_id;

        if (!invitationId) {
            return res.status(400).json({
                success: false,
                message: 'No invitation exists for this member'
            });
        }

        try {
            await clerkClient.invitations.revokeInvitation(
                invitationId
            );

            const updateSql = `
                UPDATE team_members
                SET invitation_status = 'revoked',
                    invitation_id = NULL
                WHERE id = ?
                  AND owner_user_id = ?
            `;

            db.query(updateSql, [id, req.userId], (updateErr) => {
                if (updateErr) {
                    console.error(
                        'REVOKE STATUS ERROR:',
                        updateErr.message
                    );

                    return res.status(500).json({
                        success: false,
                        message: 'Invitation revoked, but database status could not be updated'
                    });
                }

                res.json({
                    success: true,
                    message: 'Invitation revoked successfully'
                });
            });

        } catch (revokeError) {
            console.error(
                'CLERK REVOKE ERROR:',
                revokeError.message
            );

            res.status(400).json({
                success: false,
                message:
                    revokeError.errors?.[0]?.message ||
                    'Could not revoke invitation'
            });
        }
    });
});

// ==========================================
// DELETE TEAM MEMBER
// ==========================================

router.delete('/:id', (req, res) => {
    const { id } = req.params;

    const sql = `
        DELETE FROM team_members
        WHERE id = ?
          AND owner_user_id = ?
    `;

    db.query(sql, [id, req.userId], (err, result) => {
        if (err) {
            console.error('DELETE TEAM MEMBER ERROR:', err.message);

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

// ==========================================
// ACCEPT TEAM INVITATION AND LINK ACCOUNT
// ==========================================

router.post('/accept-invitation', async (req, res) => {
    try {
        // Get the authenticated Clerk user
        const user = await clerkClient.users.getUser(req.userId);

        const metadata = user.publicMetadata || {};

        const ownerUserId = metadata.collabaiOwnerUserId;
        const teamMemberId = metadata.collabaiTeamMemberId;

        // Check invitation metadata
        if (!ownerUserId || !teamMemberId) {
            return res.json({
                success: true,
                linked: false,
                message: 'No pending team invitation found'
            });
        }

        // Find the primary email
        const primaryEmail = user.emailAddresses.find(
            email => email.id === user.primaryEmailAddressId
        );

        if (!primaryEmail) {
            return res.status(400).json({
                success: false,
                message: 'Primary email address not found'
            });
        }

        // Require verified email
        if (primaryEmail.verification?.status !== 'verified') {
            return res.status(403).json({
                success: false,
                message: 'Please verify your email before joining the team'
            });
        }

        const email = primaryEmail.emailAddress.toLowerCase();

        // Verify invitation against the database
        const findSql = `
            SELECT id, owner_user_id, email, role, invitation_status
            FROM team_members
            WHERE id = ?
              AND owner_user_id = ?
              AND LOWER(email) = ?
              AND invitation_status = 'pending'
              AND invitation_id IS NOT NULL
              AND user_id IS NULL
            LIMIT 1
        `;

        db.query(
            findSql,
            [teamMemberId, ownerUserId, email],
            (err, results) => {
                if (err) {
                    console.error('ACCEPT INVITATION LOOKUP ERROR:', err.message);

                    return res.status(500).json({
                        success: false,
                        message: 'Could not verify team invitation'
                    });
                }

                if (results.length === 0) {
                    return res.status(404).json({
                        success: false,
                        message: 'No matching pending invitation found'
                    });
                }

                const member = results[0];

                // Link the verified Clerk account
                const updateSql = `
                    UPDATE team_members
                    SET user_id = ?,
                        invitation_status = 'accepted',
                        joined_at = CURRENT_TIMESTAMP
                    WHERE id = ?
                      AND owner_user_id = ?
                      AND user_id IS NULL
                      AND invitation_status = 'pending'
                `;

                db.query(
                    updateSql,
                    [req.userId, member.id, ownerUserId],
                    (updateErr, result) => {
                        if (updateErr) {
                            console.error('LINK TEAM ACCOUNT ERROR:', updateErr.message);

                            return res.status(500).json({
                                success: false,
                                message: 'Could not link team account'
                            });
                        }

                        if (result.affectedRows === 0) {
                            return res.status(409).json({
                                success: false,
                                message: 'Invitation has already been accepted'
                            });
                        }

                        res.json({
                            success: true,
                            linked: true,
                            message: 'You have successfully joined the team',
                            member: {
                                id: member.id,
                                role: member.role
                            }
                        });
                    }
                );
            }
        );

    } catch (error) {
        console.error('ACCEPT INVITATION ERROR:', error.message);

        res.status(500).json({
            success: false,
            message: 'Could not accept team invitation'
        });
    }
});

module.exports = router;
