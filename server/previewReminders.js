require('dotenv').config();

const db = require('./db');

const sql = `
    SELECT
        t.id,
        t.title,
        t.assigned_to,
        DATE_FORMAT(t.due_date, '%Y-%m-%d') AS due_date,
        t.status,
        p.user_id AS owner_user_id,
        m.user_id AS assignee_user_id
    FROM tasks t
    INNER JOIN projects p ON p.id = t.project_id
    LEFT JOIN team_members m
        ON m.owner_user_id = p.user_id
        AND m.name = t.assigned_to
        AND m.invitation_status = 'accepted'
        AND m.user_id IS NOT NULL
    WHERE t.due_date IS NOT NULL
      AND (t.status IS NULL OR t.status <> 'Completed')
      AND t.due_date <= DATE_ADD(CURDATE(), INTERVAL 1 DAY)
`;

db.query(sql, (err, rows) => {
    if (err) {
        console.error(err.message);
    } else {
        console.table(rows);
    }

    db.end();
});