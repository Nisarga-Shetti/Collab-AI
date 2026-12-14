require('dotenv').config();
const db = require('./db');

const sql = `
    SELECT
        t.id,
        t.title,
        DATE_FORMAT(t.due_date, '%Y-%m-%d') AS due_date,
        t.status,
        m.name AS member_name,
        m.user_id AS assignee_user_id
    FROM tasks t
    INNER JOIN projects p ON p.id = t.project_id
    LEFT JOIN team_members m
        ON m.owner_user_id = p.user_id
        AND m.name = t.assigned_to
        AND m.invitation_status = 'accepted'
    WHERE t.title = 'Reminder Automation Test'
`;

db.query(sql, (err, rows) => {
    if (err) console.error(err.message);
    else console.table(rows);
    db.end();
});